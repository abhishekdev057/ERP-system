import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { prisma } from "@/lib/prisma";
import { scoreAnswers, type ScorableAnswer } from "@/lib/omr-scoring";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set([
  "READY",
  "EVALUATING",
  "REVIEW",
  "EVALUATED",
  "EXTRACTED",
  "PUBLISHED",
]);

function clean(value: unknown, limit = 240) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function normalizeAnswer(value: unknown) {
  return clean(value, 12).toUpperCase().replace(/[^A-Z0-9,]/g, "");
}

function normalizeAnswerKey(value: unknown) {
  const entries = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,;|]+/)
      : [];
  return entries.map(normalizeAnswer).filter((entry): entry is string => Boolean(entry));
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    const test = await prisma.omrTest.findFirst({
      where: {
        id: params.id,
        organizationId: auth.organizationId || undefined,
      },
    });
    if (!test)
      return NextResponse.json(
        { error: "OMR test was not found." },
        { status: 404 },
      );

    const body = await request.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (typeof body?.status === "string") {
      const status = body.status.trim().toUpperCase();
      if (!VALID_STATUSES.has(status)) {
        return NextResponse.json({ error: "Unsupported OMR test status." }, { status: 400 });
      }
      data.status = status;
    }

    // The answer key -- and therefore scoring -- is independent of OMR
    // reading/extraction. It may be supplied before, during, or well
    // after sheets have already been extracted; whenever it changes here,
    // every already-extracted result for this test is re-scored against
    // the new key instead of requiring re-extraction.
    let rescore = false;
    let nextAnswerKey = Array.isArray(test.answerKey)
      ? (test.answerKey as unknown[]).map((entry) => clean(entry, 20).toUpperCase())
      : [];
    if (body?.answerKey !== undefined) {
      nextAnswerKey = normalizeAnswerKey(body.answerKey);
      data.answerKey = nextAnswerKey;
      rescore = true;
    }

    let nextTotalQuestions = test.totalQuestions;
    if (body?.totalQuestions !== undefined) {
      const totalQuestions = Number(body.totalQuestions);
      if (!Number.isInteger(totalQuestions) || totalQuestions < 0 || totalQuestions > 500) {
        return NextResponse.json({ error: "Question count must be between 0 and 500." }, { status: 400 });
      }
      nextTotalQuestions = totalQuestions;
      data.totalQuestions = totalQuestions;
    }
    if (nextAnswerKey.length && nextAnswerKey.length !== nextTotalQuestions) {
      return NextResponse.json(
        { error: `Answer key must contain exactly ${nextTotalQuestions || nextAnswerKey.length} answers.` },
        { status: 400 },
      );
    }

    let nextMarksPerCorrect = test.marksPerCorrect;
    if (body?.marksPerCorrect !== undefined) {
      const marksPerCorrect = Number(body.marksPerCorrect);
      if (!Number.isFinite(marksPerCorrect) || marksPerCorrect <= 0 || marksPerCorrect > 100) {
        return NextResponse.json({ error: "Marks per correct answer are invalid." }, { status: 400 });
      }
      nextMarksPerCorrect = marksPerCorrect;
      data.marksPerCorrect = marksPerCorrect;
      rescore = true;
    }

    let nextNegativeMarks = test.negativeMarks;
    if (body?.negativeMarks !== undefined) {
      const negativeMarks = Number(body.negativeMarks);
      if (!Number.isFinite(negativeMarks) || negativeMarks < 0 || negativeMarks > 100) {
        return NextResponse.json({ error: "Negative marks are invalid." }, { status: 400 });
      }
      nextNegativeMarks = negativeMarks;
      data.negativeMarks = negativeMarks;
      rescore = true;
    }

    const updated = await prisma.omrTest.update({
      where: { id: test.id },
      data,
    });

    if (rescore) {
      const results = await prisma.omrResult.findMany({
        where: { testId: test.id },
        select: { id: true, answers: true, pageType: true },
      });
      await Promise.all(
        results
          .filter((result) => result.pageType === "omr" || !result.pageType)
          .map((result) => {
            const answers: ScorableAnswer[] = Array.isArray(result.answers)
              ? (result.answers as unknown[])
                  .map((entry) => {
                    if (!entry || typeof entry !== "object") return null;
                    const record = entry as Record<string, unknown>;
                    const question = Number(record.question);
                    if (!Number.isInteger(question)) return null;
                    return {
                      question,
                      value: typeof record.value === "string" ? record.value : null,
                      status: typeof record.status === "string" ? record.status : "blank",
                    };
                  })
                  .filter((entry): entry is ScorableAnswer => Boolean(entry))
              : [];
            const scored = scoreAnswers(answers, nextAnswerKey, nextMarksPerCorrect, nextNegativeMarks);
            return prisma.omrResult.update({ where: { id: result.id }, data: scored });
          }),
      );
    }

    void scheduleKnowledgeIndexRefresh(test.organizationId);
    return NextResponse.json({ test: updated, rescored: rescore });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(`PATCH /api/operations/omr/tests/${params.id} error:`, error);
    return NextResponse.json(
      { error: "Failed to update OMR test." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    const test = await prisma.omrTest.findFirst({
      where: {
        id: params.id,
        organizationId: auth.organizationId || undefined,
      },
      select: { id: true, organizationId: true },
    });
    if (!test)
      return NextResponse.json(
        { error: "OMR test was not found." },
        { status: 404 },
      );
    await prisma.omrTest.delete({ where: { id: test.id } });
    void scheduleKnowledgeIndexRefresh(test.organizationId);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(
      `DELETE /api/operations/omr/tests/${params.id} error:`,
      error,
    );
    return NextResponse.json(
      { error: "Failed to delete OMR test." },
      { status: 500 },
    );
  }
}
