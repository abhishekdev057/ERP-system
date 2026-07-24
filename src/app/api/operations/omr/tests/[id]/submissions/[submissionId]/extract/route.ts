import { GoogleGenerativeAI } from "@google/generative-ai";
import { Prisma } from "@prisma/client";
import { PDFDocument } from "pdf-lib";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import {
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { normalizeOmrFormat, omrFormatPrompt } from "@/lib/omr-format";
import { readOmrSubmissionPdf } from "@/lib/omr-storage";
import { prisma } from "@/lib/prisma";
import { alignToTemplate } from "@/lib/omr-align";
import { decodeGreyscale, readAnswerGrid, readDigitGrid } from "@/lib/omr-bubbles";
import { renderSourceToImage } from "@/lib/omr-render";
import { readTextFields } from "@/lib/omr-textfields";
import { normalizeOmrTemplate, type NormalizedOmrTemplate } from "@/lib/omr-template";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

type ExtractedAnswer = {
  question?: number;
  value?: string | null;
  status?: string;
  rawMark?: string | null;
};

type ExtractedPage = {
  sourcePageNumber?: number;
  pageType?: string;
  fields?: Record<string, unknown>;
  rawText?: string;
  answers?: ExtractedAnswer[];
  confidence?: number | null;
  notes?: string | null;
};

function clean(value: unknown, limit = 1600) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function cleanMultiline(value: unknown, limit = 12000) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, limit);
}

function identity(value: unknown) {
  return clean(value, 160).toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function fieldValue(fields: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const raw = fields[key];
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const value = clean((raw as Record<string, unknown>).value, 160);
      if (value) return value;
    }
    const value = clean(raw, 160);
    if (value) return value;
  }
  return "";
}

function normalizeAnswers(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((answer, index) => {
      const record: Record<string, unknown> = answer && typeof answer === "object" && !Array.isArray(answer)
        ? (answer as Record<string, unknown>)
        : { value: answer };
      const question = Number(record.question || index + 1);
      if (!Number.isInteger(question) || question < 1 || question > 1000) return null;
      const rawValue = clean(record.value, 20).toUpperCase();
      return {
        question,
        value: rawValue || null,
        status: clean(record.status, 30).toLowerCase() || (rawValue ? "single" : "blank"),
        rawMark: clean(record.rawMark, 120) || null,
      };
    })
    .filter((answer): answer is NonNullable<typeof answer> => Boolean(answer))
    .sort((a, b) => a.question - b.question);
}

function scoreAnswers(
  answers: ReturnType<typeof normalizeAnswers>,
  answerKey: string[],
  marksPerCorrect: number,
  negativeMarks: number,
) {
  if (!answerKey.length) {
    return { correctCount: 0, incorrectCount: 0, blankCount: answers.filter((a) => !a.value).length, score: 0, maxScore: 0 };
  }
  const answerMap = new Map(answers.map((answer) => [answer.question, answer]));
  let correctCount = 0;
  let incorrectCount = 0;
  let blankCount = 0;
  answerKey.forEach((key, index) => {
    const answer = answerMap.get(index + 1);
    if (!answer?.value || answer.status !== "single") blankCount += 1;
    else if (answer.value === key.toUpperCase()) correctCount += 1;
    else incorrectCount += 1;
  });
  return {
    correctCount,
    incorrectCount,
    blankCount,
    score: Math.round((correctCount * marksPerCorrect - incorrectCount * negativeMarks) * 100) / 100,
    maxScore: Math.round(answerKey.length * marksPerCorrect * 100) / 100,
  };
}

async function extractSelectedPages(
  pdfBytes: Uint8Array,
  sourcePages: number[],
  formatPrompt: string,
  expectedQuestions: number,
) {
  const source = await PDFDocument.load(pdfBytes);
  const selected = await PDFDocument.create();
  const copied = await selected.copyPages(source, sourcePages.map((page) => page - 1));
  copied.forEach((page) => selected.addPage(page));
  const selectedBytes = await selected.save();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured for OMR extraction.");

  const prompt = `
You are a forensic OMR and document-page reader. Inspect every supplied PDF page independently.
The supplied PDF pages map, in order, to original source page numbers: ${sourcePages.join(", ")}.

OMR FORMAT
${formatPrompt}

Return strict JSON only:
{
  "pages": [
    {
      "sourcePageNumber": 1,
      "pageType": "omr | instruction | blank | other",
      "fields": { "rollNumber": {"value":"exact visible value or null","raw":"exact visible text/marks or null","confidence":0.0} },
      "rawText": "all legible printed and handwritten text in natural reading order",
      "answers": [{"question":1,"value":"A or null","status":"single | blank | multiple | erased | unreadable","rawMark":"literal mark description or null"}],
      "confidence": 0.0,
      "notes": "exact uncertainty or null"
    }
  ]
}

Rules:
- Return exactly one pages[] entry for every supplied page, even when it is not an OMR sheet.
- sourcePageNumber must use the original page mapping above, not the temporary PDF position.
- Preserve exact visible identity values and text; never invent or autocorrect them.
- Include every configured identity field in fields, using null when absent.
- For OMR pages, return every visible question mark. ${expectedQuestions > 0 ? `The configured test has ${expectedQuestions} questions; include questions 1-${expectedQuestions}, using blank/unreadable as needed.` : "Infer visible question numbers; do not invent questions that are not present."}
- Multiple, erased, and unreadable bubbles must never be converted into a guessed single answer.
- confidence values are 0 to 1.
`;
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown;
  for (const modelName of Array.from(new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]))) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      });
      const result = await model.generateContent([
        prompt,
        { inlineData: { mimeType: "application/pdf", data: Buffer.from(selectedBytes).toString("base64") } },
      ]);
      const parsed = parseGeminiJson<{ pages?: ExtractedPage[] }>((await result.response).text());
      if (Array.isArray(parsed.pages)) return parsed.pages;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("OMR page extraction failed.");
}

/**
 * Template-based extraction: rasterize -> align -> read every region
 * (roll number, test ID, answer grid, text fields) independently and
 * concurrently, then assemble the same ExtractedPage shape the legacy
 * whole-page-AI path produces so everything downstream (scoring, student
 * matching, OmrResult upsert) works unchanged. Bubble grids are read via
 * deterministic pixel math (never AI) -- only corner detection and the
 * small handwritten text-field crops use a Gemini call.
 */
async function extractSelectedPagesWithTemplate(
  sourceBytes: Buffer,
  mimeType: string,
  sourcePages: number[],
  template: NormalizedOmrTemplate,
): Promise<ExtractedPage[]> {
  const pages = await Promise.all(
    sourcePages.map(async (sourcePageNumber): Promise<ExtractedPage> => {
      try {
        const rendered = await renderSourceToImage({
          bytes: sourceBytes,
          mimeType,
          pageNumber: sourcePageNumber,
          targetLongEdge: Math.max(template.geometry.canvasWidth, template.geometry.canvasHeight),
        });
        const { aligned, alignmentConfidence } = await alignToTemplate(rendered, template.geometry);
        const raw = await decodeGreyscale(aligned);

        const [rollNumber, testId, answerGrid, textFields] = await Promise.all([
          Promise.resolve(readDigitGrid(raw, template.rollNumberRegion)),
          template.testIdRegion
            ? Promise.resolve(readDigitGrid(raw, template.testIdRegion))
            : Promise.resolve(null),
          Promise.resolve(readAnswerGrid(raw, template.answersRegion)),
          readTextFields(aligned, template.textFields),
        ]);

        const fields: Record<string, unknown> = {
          rollNumber: { value: rollNumber.value, confidence: rollNumber.confidence },
        };
        if (testId) fields.testId = { value: testId.value, confidence: testId.confidence };
        Object.entries(textFields).forEach(([key, readout]) => {
          fields[key] = { value: readout.value, confidence: readout.confidence };
        });

        const answers = answerGrid.flatAnswers.map((answer) => ({
          question: answer.question,
          value: answer.value,
          status: answer.status,
          rawMark: null,
        }));

        const textFieldConfidences = Object.values(textFields).map((entry) => entry.confidence);
        const overallConfidence = [
          alignmentConfidence,
          rollNumber.confidence,
          answerGrid.confidence,
          ...(textFieldConfidences.length ? textFieldConfidences : []),
        ].reduce((sum, value, _index, array) => sum + value / array.length, 0);

        const flaggedAnswers = answerGrid.flatAnswers.filter(
          (answer) => answer.status === "multiple" || answer.status === "ambiguous",
        );
        const notesParts = [
          alignmentConfidence < 0.5 ? "Low-confidence sheet alignment; verify manually." : "",
          rollNumber.confidence < 1 ? "One or more roll number bubbles were blank or unclear." : "",
          flaggedAnswers.length
            ? `${flaggedAnswers.length} answer(s) need review (multiple/ambiguous marks): ${flaggedAnswers
                .slice(0, 10)
                .map((answer) => answer.question)
                .join(", ")}${flaggedAnswers.length > 10 ? "…" : ""}.`
            : "",
        ].filter(Boolean);

        return {
          sourcePageNumber,
          pageType: "omr",
          fields,
          rawText: `Roll number ${rollNumber.value} (confidence ${rollNumber.confidence.toFixed(2)}); answer grid confidence ${answerGrid.confidence.toFixed(2)}; alignment confidence ${alignmentConfidence.toFixed(2)}.`,
          answers,
          confidence: Math.round(overallConfidence * 100) / 100,
          notes: notesParts.join(" ") || null,
        };
      } catch (error) {
        return {
          sourcePageNumber,
          pageType: "other",
          fields: {},
          rawText: "",
          answers: [],
          confidence: 0,
          notes: error instanceof Error ? error.message : "Template-based extraction failed for this page.",
        };
      }
    }),
  );
  return pages;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; submissionId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const submission = await prisma.omrSubmission.findFirst({
      where: { id: params.submissionId, testId: params.id, organizationId: auth.organizationId },
      include: { test: { include: { template: true } } },
    });
    if (!submission) return NextResponse.json({ error: "OMR PDF submission was not found." }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    const requested: number[] = Array.isArray(body?.pages)
      ? body.pages.map((page: unknown) => Number(page))
      : [];
    const allPages = Array.from({ length: submission.pageCount || 0 }, (_, index) => index + 1);
    const pages: number[] = Array.from(new Set<number>(requested.length ? requested : allPages))
      .filter((page) => Number.isInteger(page) && page >= 1 && page <= (submission.pageCount || 0))
      .sort((a, b) => a - b);
    if (!pages.length) return NextResponse.json({ error: "Select at least one valid PDF page." }, { status: 400 });
    if (pages.length > 80) return NextResponse.json({ error: "Extract at most 80 pages per batch." }, { status: 400 });

    await prisma.$transaction([
      prisma.omrSubmission.update({ where: { id: submission.id }, data: { status: "PROCESSING", errorMessage: null } }),
      prisma.omrTest.update({ where: { id: submission.test.id }, data: { status: "EVALUATING" } }),
    ]);

    const pdf = await readOmrSubmissionPdf(submission);
    const normalizedTemplate = submission.test.template
      ? normalizeOmrTemplate(submission.test.template)
      : null;
    const extracted = normalizedTemplate
      ? await extractSelectedPagesWithTemplate(pdf, submission.mimeType, pages, normalizedTemplate)
      : await extractSelectedPages(
          pdf,
          pages,
          omrFormatPrompt(normalizeOmrFormat(submission.test.formatDefinition)),
          submission.test.totalQuestions,
        );
    const extractedByPage = new Map(extracted.map((page, index) => [
      Number(page.sourcePageNumber) || pages[index],
      page,
    ]));
    const answerKey = Array.isArray(submission.test.answerKey)
      ? submission.test.answerKey.map((answer) => clean(answer, 20).toUpperCase()).filter(Boolean)
      : [];

    const studentWhere = submission.test.academicBatchId
      ? { organizationId: auth.organizationId, academicBatchId: submission.test.academicBatchId }
      : submission.test.academicClassId
        ? { organizationId: auth.organizationId, academicClassId: submission.test.academicClassId }
        : { organizationId: auth.organizationId };
    const students = await prisma.student.findMany({
      where: studentWhere,
      select: { id: true, name: true, studentCode: true },
    });
    const byCode = new Map(students.filter((student) => student.studentCode).map((student) => [identity(student.studentCode), student]));
    const byName = new Map<string, typeof students>();
    students.forEach((student) => {
      const key = identity(student.name);
      byName.set(key, [...(byName.get(key) || []), student]);
    });

    const savedResults = [];
    let maxQuestion = 0;
    for (const sourcePageNumber of pages) {
      const page = extractedByPage.get(sourcePageNumber) || {
        sourcePageNumber,
        pageType: "other",
        fields: {},
        rawText: "",
        answers: [],
        confidence: 0,
        notes: "The model did not return this requested page.",
      };
      const fields: Record<string, unknown> = page.fields && typeof page.fields === "object" && !Array.isArray(page.fields)
        ? page.fields as Record<string, unknown>
        : {};
      const rollNumber = fieldValue(fields, ["studentCode", "rollNumber", "rollNo", "registrationNumber"]);
      const studentName = fieldValue(fields, ["studentName", "name", "candidateName"]);
      const codeMatch = rollNumber ? byCode.get(identity(rollNumber)) : null;
      const nameMatches = studentName ? byName.get(identity(studentName)) || [] : [];
      let matchedStudent = codeMatch || (nameMatches.length === 1 ? nameMatches[0] : null);
      if (matchedStudent) {
        const duplicate = await prisma.omrResult.findFirst({
          where: {
            testId: submission.test.id,
            studentId: matchedStudent.id,
            NOT: { AND: [{ submissionId: submission.id }, { sourcePageNumber }] },
          },
          select: { id: true },
        });
        if (duplicate) matchedStudent = null;
      }
      const answers = normalizeAnswers(page.answers);
      maxQuestion = Math.max(maxQuestion, ...answers.map((answer) => answer.question));
      const pageType = clean(page.pageType, 40).toLowerCase() || "other";
      const scored = scoreAnswers(
        answers,
        pageType === "omr" ? answerKey : [],
        submission.test.marksPerCorrect,
        submission.test.negativeMarks,
      );
      const confidence = Number.isFinite(Number(page.confidence))
        ? Math.max(0, Math.min(1, Number(page.confidence)))
        : null;
      const lowConfidence = confidence !== null && confidence < 0.6;
      const result = await prisma.omrResult.upsert({
        where: { submissionId_sourcePageNumber: { submissionId: submission.id, sourcePageNumber } },
        update: {
          studentId: matchedStudent?.id || null,
          extractedStudentCode: rollNumber || null,
          extractedStudentName: studentName || null,
          pageType,
          rawText: cleanMultiline(page.rawText) || null,
          extractedFields: fields as Prisma.InputJsonValue,
          answers: answers as Prisma.InputJsonValue,
          ...scored,
          confidence,
          status: lowConfidence ? "REVIEW" : matchedStudent ? "MATCHED" : "EXTRACTED",
          reviewReason: lowConfidence ? clean(page.notes, 800) || "Low extraction confidence." : null,
        },
        create: {
          organizationId: auth.organizationId,
          testId: submission.test.id,
          submissionId: submission.id,
          sourcePageNumber,
          studentId: matchedStudent?.id || null,
          extractedStudentCode: rollNumber || null,
          extractedStudentName: studentName || null,
          pageType,
          rawText: cleanMultiline(page.rawText) || null,
          extractedFields: fields as Prisma.InputJsonValue,
          answers: answers as Prisma.InputJsonValue,
          ...scored,
          confidence,
          status: lowConfidence ? "REVIEW" : matchedStudent ? "MATCHED" : "EXTRACTED",
          reviewReason: lowConfidence ? clean(page.notes, 800) || "Low extraction confidence." : null,
        },
        include: { student: { select: { id: true, name: true, studentCode: true, photoUrl: true } } },
      });
      savedResults.push(result);
    }

    const previous = Array.isArray(submission.extractedSheets) ? submission.extractedSheets : [];
    const merged = new Map<number, unknown>();
    previous.forEach((page: any) => merged.set(Number(page?.sourcePageNumber), page));
    extracted.forEach((page, index) => merged.set(Number(page.sourcePageNumber) || pages[index], page));
    const remainingReview = await prisma.omrResult.count({ where: { testId: submission.test.id, status: "REVIEW" } });
    const extractedCount = await prisma.omrResult.count({ where: { submissionId: submission.id } });
    await prisma.$transaction([
      prisma.omrSubmission.update({
        where: { id: submission.id },
        data: {
          status: extractedCount >= (submission.pageCount || 0) ? (remainingReview ? "REVIEW" : "COMPLETED") : "PARTIAL",
          extractedSheets: Array.from(merged.values()) as Prisma.InputJsonValue,
          errorMessage: null,
        },
      }),
      prisma.omrTest.update({
        where: { id: submission.test.id },
        data: {
          status: remainingReview ? "REVIEW" : "EXTRACTED",
          ...(submission.test.totalQuestions === 0 && maxQuestion > 0 ? { totalQuestions: maxQuestion } : {}),
        },
      }),
    ]);
    void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({ success: true, pages, results: savedResults, extractedCount });
  } catch (error: any) {
    if (error instanceof Response) return error;
    await prisma.omrSubmission.update({
      where: { id: params.submissionId },
      data: { status: "FAILED", errorMessage: clean(error?.message, 1600) || "OMR extraction failed." },
    }).catch(() => undefined);
    console.error("OMR selective extraction error:", error);
    return NextResponse.json({ error: error?.message || "OMR extraction failed." }, { status: 500 });
  }
}
