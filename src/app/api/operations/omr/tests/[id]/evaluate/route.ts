import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import {
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { prisma } from "@/lib/prisma";
import { createStorageObjectKey, getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const MAX_OMR_PDF_BYTES = 20 * 1024 * 1024;

type ExtractedSheet = {
  page?: number;
  studentCode?: string | null;
  studentName?: string | null;
  answers?: Array<string | null>;
  confidence?: number | null;
  notes?: string | null;
};

function clean(value: unknown, limit = 240) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function normalizeIdentity(value: unknown) {
  return clean(value, 160)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function normalizeAnswer(value: unknown) {
  const normalized = clean(value, 12)
    .toUpperCase()
    .replace(/[^A-Z0-9,]/g, "");
  return normalized || null;
}

function scoreAnswers(
  rawAnswers: unknown,
  answerKey: string[],
  marksPerCorrect: number,
  negativeMarks: number,
) {
  const supplied = Array.isArray(rawAnswers) ? rawAnswers : [];
  const answers = answerKey.map((_, index) => normalizeAnswer(supplied[index]));
  let correctCount = 0;
  let incorrectCount = 0;
  let blankCount = 0;
  for (let index = 0; index < answerKey.length; index += 1) {
    const answer = answers[index];
    if (!answer) blankCount += 1;
    else if (answer === normalizeAnswer(answerKey[index])) correctCount += 1;
    else incorrectCount += 1;
  }
  const rawScore =
    correctCount * marksPerCorrect - incorrectCount * negativeMarks;
  return {
    answers,
    correctCount,
    incorrectCount,
    blankCount,
    score: Math.round(rawScore * 100) / 100,
    maxScore: Math.round(answerKey.length * marksPerCorrect * 100) / 100,
  };
}

async function extractSheetsFromPdf(
  buffer: Buffer,
  fileName: string,
  totalQuestions: number,
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey)
    throw new Error("GEMINI_API_KEY is not configured for OMR extraction.");
  const genAI = new GoogleGenerativeAI(apiKey);
  const prompt = `
You are a high-precision OMR answer-sheet reader for an institute.
Inspect every page of the supplied PDF. Each page may contain one student's OMR response sheet.

Return JSON only in this exact shape:
{
  "sheets": [
    {
      "page": 1,
      "studentCode": "exact printed roll/student code or null",
      "studentName": "exact printed student name or null",
      "answers": ["A", "B", null],
      "confidence": 0.0,
      "notes": "short uncertainty note or null"
    }
  ]
}

Rules:
- Return exactly ${totalQuestions} answer positions per sheet, in question-number order.
- Use null for blank, multiple, unreadable, or uncertain bubbles.
- Never guess student identity, codes, or answers.
- If a page is not an OMR response sheet, omit it.
- Preserve printed student code and name exactly.
- Confidence must be between 0 and 1.
- The uploaded filename is ${JSON.stringify(fileName)}.
`;

  let lastError: unknown = null;
  for (const modelName of Array.from(
    new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]),
  )) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      });
      const result = await model.generateContent([
        prompt,
        {
          inlineData: {
            mimeType: "application/pdf",
            data: buffer.toString("base64"),
          },
        },
      ]);
      const parsed = parseGeminiJson<{ sheets?: ExtractedSheet[] }>(
        (await result.response).text(),
      );
      return Array.isArray(parsed.sheets) ? parsed.sheets : [];
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("OMR extraction failed.");
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  let submissionId: string | null = null;
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId)
      return NextResponse.json(
        { error: "No organization assigned." },
        { status: 400 },
      );
    const test = await prisma.omrTest.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
    });
    if (!test)
      return NextResponse.json(
        { error: "OMR test was not found." },
        { status: 404 },
      );

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Upload a PDF containing scanned OMR sheets." },
        { status: 400 },
      );
    }
    if (file.size <= 0 || file.size > MAX_OMR_PDF_BYTES) {
      return NextResponse.json(
        { error: "OMR PDF must be between 1 byte and 20MB." },
        { status: 413 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storage = getObjectStorage();
    const stored = await storage.putObject({
      key: createStorageObjectKey({
        organizationId: auth.organizationId,
        userId: auth.userId,
        scope: `omr-${test.id}`,
        contentType: file.type,
        originalName: file.name,
      }),
      body: buffer,
      contentType: file.type,
      visibility: "private",
      metadata: { testId: test.id, organizationId: auth.organizationId },
    });

    const submission = await prisma.omrSubmission.create({
      data: {
        organizationId: auth.organizationId,
        testId: test.id,
        sourceFileName: clean(file.name, 240) || "omr-sheets.pdf",
        mimeType: file.type,
        storageProvider: stored.provider,
        storageBucket: stored.bucket,
        storageKey: stored.key,
        status: "PROCESSING",
      },
    });
    submissionId = submission.id;
    await prisma.omrTest.update({
      where: { id: test.id },
      data: { status: "EVALUATING" },
    });

    const extractedSheets = await extractSheetsFromPdf(
      buffer,
      file.name,
      test.totalQuestions,
    );
    if (!extractedSheets.length)
      throw new Error(
        "No readable OMR response sheets were found in this PDF.",
      );

    const studentWhere = test.academicBatchId
      ? {
          organizationId: auth.organizationId,
          academicBatchId: test.academicBatchId,
        }
      : {
          organizationId: auth.organizationId,
          academicClassId: test.academicClassId,
        };
    const students = await prisma.student.findMany({
      where: studentWhere,
      select: { id: true, name: true, studentCode: true },
    });
    const codeMap = new Map(
      students
        .filter((student) => student.studentCode)
        .map((student) => [normalizeIdentity(student.studentCode), student]),
    );
    const nameMap = new Map<string, typeof students>();
    for (const student of students) {
      const key = normalizeIdentity(student.name);
      nameMap.set(key, [...(nameMap.get(key) || []), student]);
    }
    const answerKey = Array.isArray(test.answerKey)
      ? test.answerKey.map((entry) => String(entry))
      : [];
    const results = [];
    let unresolvedCount = 0;

    for (const sheet of extractedSheets) {
      const byCode = sheet.studentCode
        ? codeMap.get(normalizeIdentity(sheet.studentCode))
        : null;
      const nameMatches = sheet.studentName
        ? nameMap.get(normalizeIdentity(sheet.studentName)) || []
        : [];
      const student =
        byCode || (nameMatches.length === 1 ? nameMatches[0] : null);
      const scored = scoreAnswers(
        sheet.answers,
        answerKey,
        test.marksPerCorrect,
        test.negativeMarks,
      );
      const confidence = Number.isFinite(Number(sheet.confidence))
        ? Math.max(0, Math.min(1, Number(sheet.confidence)))
        : null;
      const reasons = [
        !student
          ? "Student could not be matched inside the selected class/batch."
          : "",
        confidence !== null && confidence < 0.78
          ? "Low OMR reading confidence."
          : "",
        clean(sheet.notes, 400),
      ].filter(Boolean);
      const status = student && !reasons.length ? "MATCHED" : "REVIEW";
      if (status === "REVIEW") unresolvedCount += 1;
      const data = {
        organizationId: auth.organizationId,
        testId: test.id,
        submissionId: submission.id,
        studentId: student?.id || null,
        extractedStudentCode: clean(sheet.studentCode, 120) || null,
        extractedStudentName: clean(sheet.studentName, 160) || null,
        answers: scored.answers,
        correctCount: scored.correctCount,
        incorrectCount: scored.incorrectCount,
        blankCount: scored.blankCount,
        score: scored.score,
        maxScore: scored.maxScore,
        confidence,
        status,
        reviewReason: reasons.join(" ") || null,
      };
      const result = student
        ? await prisma.omrResult.upsert({
            where: {
              testId_studentId: { testId: test.id, studentId: student.id },
            },
            update: data,
            create: data,
            include: {
              student: {
                select: {
                  id: true,
                  name: true,
                  studentCode: true,
                  photoUrl: true,
                },
              },
            },
          })
        : await prisma.omrResult.create({
            data,
            include: {
              student: {
                select: {
                  id: true,
                  name: true,
                  studentCode: true,
                  photoUrl: true,
                },
              },
            },
          });
      results.push(result);
    }

    await prisma.$transaction([
      prisma.omrSubmission.update({
        where: { id: submission.id },
        data: {
          status: unresolvedCount ? "REVIEW" : "COMPLETED",
          pageCount: Math.max(
            ...extractedSheets.map((sheet) => Number(sheet.page) || 1),
          ),
          extractedSheets: extractedSheets as unknown as object,
          errorMessage: null,
        },
      }),
      prisma.omrTest.update({
        where: { id: test.id },
        data: { status: unresolvedCount ? "REVIEW" : "EVALUATED" },
      }),
    ]);
    void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({
      success: true,
      submissionId: submission.id,
      extractedSheetCount: extractedSheets.length,
      unresolvedCount,
      results,
    });
  } catch (error: any) {
    if (error instanceof Response) return error;
    if (submissionId) {
      await prisma.omrSubmission
        .update({
          where: { id: submissionId },
          data: {
            status: "FAILED",
            errorMessage:
              clean(error?.message, 1600) || "OMR evaluation failed.",
          },
        })
        .catch(() => undefined);
    }
    console.error(
      `POST /api/operations/omr/tests/${params.id}/evaluate error:`,
      error,
    );
    return NextResponse.json(
      { error: error?.message || "OMR evaluation failed." },
      { status: 500 },
    );
  }
}
