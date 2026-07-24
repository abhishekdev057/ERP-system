import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { listAcademicOptions } from "@/lib/academic-records";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { normalizeOmrFormat } from "@/lib/omr-format";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function clean(value: unknown, limit = 240) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function normalizeAnswer(value: unknown) {
  const normalized = clean(value, 12)
    .toUpperCase()
    .replace(/[^A-Z0-9,]/g, "");
  return normalized || null;
}

function normalizeAnswerKey(value: unknown) {
  const entries = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,;|]+/)
      : [];
  return entries
    .map(normalizeAnswer)
    .filter((entry): entry is string => Boolean(entry));
}

export async function GET() {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId)
      return NextResponse.json({ tests: [], classes: [] });

    const [classes, tests, students] = await Promise.all([
      listAcademicOptions(auth.organizationId),
      prisma.omrTest.findMany({
        where: { organizationId: auth.organizationId },
        include: {
          academicClass: { select: { id: true, name: true } },
          academicBatch: { select: { id: true, name: true } },
          submissions: {
            orderBy: { createdAt: "desc" },
            take: 12,
            select: {
              id: true,
              sourceFileName: true,
              status: true,
              pageCount: true,
              sizeBytes: true,
              errorMessage: true,
              createdAt: true,
            },
          },
          results: {
            orderBy: [{ submissionId: "desc" }, { sourcePageNumber: "asc" }],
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
          },
          _count: { select: { submissions: true, results: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 80,
      }),
      prisma.student.findMany({
        where: {
          organizationId: auth.organizationId,
        },
        select: {
          id: true,
          name: true,
          studentCode: true,
          academicClassId: true,
          academicBatchId: true,
        },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ tests, classes, students });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/operations/omr/tests error:", error);
    return NextResponse.json(
      { error: "Failed to load OMR workspace." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId)
      return NextResponse.json(
        { error: "No organization assigned." },
        { status: 400 },
      );
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const name = clean(body.name, 160);
    const subject = clean(body.subject, 120) || null;
    const academicClassId = clean(body.academicClassId, 80) || null;
    const academicBatchId = clean(body.academicBatchId, 80) || null;
    const templateId = clean(body.templateId, 80) || null;
    const answerKey = normalizeAnswerKey(body.answerKey);
    const totalQuestions = Number(body.totalQuestions || answerKey.length || 0);
    const marksPerCorrect = Number(body.marksPerCorrect ?? 1);
    const negativeMarks = Number(body.negativeMarks ?? 0);
    const testDate = body.testDate ? new Date(String(body.testDate)) : null;

    if (!name)
      return NextResponse.json(
        { error: "Test name is required." },
        { status: 400 },
      );
    if (
      !Number.isInteger(totalQuestions) ||
      totalQuestions < 0 ||
      totalQuestions > 500
    ) {
      return NextResponse.json(
        { error: "Question count must be between 0 and 500." },
        { status: 400 },
      );
    }
    if (answerKey.length && answerKey.length !== totalQuestions) {
      return NextResponse.json(
        { error: `Answer key must contain exactly ${totalQuestions} answers.` },
        { status: 400 },
      );
    }
    if (
      !Number.isFinite(marksPerCorrect) ||
      marksPerCorrect <= 0 ||
      marksPerCorrect > 100
    ) {
      return NextResponse.json(
        { error: "Marks per correct answer are invalid." },
        { status: 400 },
      );
    }
    if (
      !Number.isFinite(negativeMarks) ||
      negativeMarks < 0 ||
      negativeMarks > 100
    ) {
      return NextResponse.json(
        { error: "Negative marks are invalid." },
        { status: 400 },
      );
    }

    let resolvedClassId = academicClassId;
    if (academicBatchId) {
      const batch = await prisma.academicBatch.findFirst({
        where: { id: academicBatchId, organizationId: auth.organizationId },
        select: { id: true, classId: true },
      });
      if (!batch)
        return NextResponse.json(
          { error: "Selected batch was not found." },
          { status: 404 },
        );
      if (academicClassId && academicClassId !== batch.classId) {
        return NextResponse.json(
          { error: "Selected batch does not belong to the selected class." },
          { status: 400 },
        );
      }
      resolvedClassId = batch.classId;
    } else if (academicClassId) {
      const academicClass = await prisma.academicClass.findFirst({
        where: { id: academicClassId, organizationId: auth.organizationId },
        select: { id: true },
      });
      if (!academicClass)
        return NextResponse.json(
          { error: "Selected class was not found." },
          { status: 404 },
        );
    }

    let resolvedTemplateId: string | null = null;
    if (templateId) {
      const template = await prisma.omrTemplate.findFirst({
        where: { id: templateId, organizationId: auth.organizationId },
        select: { id: true },
      });
      if (!template) {
        return NextResponse.json({ error: "Selected OMR template was not found." }, { status: 404 });
      }
      resolvedTemplateId = template.id;
    }

    const test = await prisma.omrTest.create({
      data: {
        organizationId: auth.organizationId,
        academicClassId: resolvedClassId,
        academicBatchId,
        templateId: resolvedTemplateId,
        name,
        subject,
        testDate:
          testDate && !Number.isNaN(testDate.getTime()) ? testDate : null,
        totalQuestions,
        answerKey,
        formatDefinition: normalizeOmrFormat(body.formatDefinition),
        marksPerCorrect,
        negativeMarks,
        status: "READY",
        createdById: auth.userId,
      },
      include: {
        academicClass: { select: { id: true, name: true } },
        academicBatch: { select: { id: true, name: true } },
        submissions: true,
        results: true,
        _count: { select: { submissions: true, results: true } },
      },
    });
    void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({ test }, { status: 201 });
  } catch (error: any) {
    if (error instanceof Response) return error;
    console.error("POST /api/operations/omr/tests error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create OMR test." },
      { status: 500 },
    );
  }
}
