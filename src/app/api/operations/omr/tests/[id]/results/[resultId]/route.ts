import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; resultId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId)
      return NextResponse.json(
        { error: "No organization assigned." },
        { status: 400 },
      );
    const result = await prisma.omrResult.findFirst({
      where: {
        id: params.resultId,
        testId: params.id,
        organizationId: auth.organizationId,
      },
      include: { test: true },
    });
    if (!result)
      return NextResponse.json(
        { error: "OMR result was not found." },
        { status: 404 },
      );
    const body = await request.json().catch(() => ({}));
    const studentId = String(body?.studentId || "").trim();
    if (!studentId)
      return NextResponse.json({ error: "Select a student." }, { status: 400 });
    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        organizationId: auth.organizationId,
        ...(result.test.academicBatchId
          ? { academicBatchId: result.test.academicBatchId }
          : result.test.academicClassId
            ? { academicClassId: result.test.academicClassId }
            : {}),
      },
      select: { id: true, name: true, studentCode: true, photoUrl: true },
    });
    if (!student) {
      return NextResponse.json(
        { error: "Student is outside this test's class or batch." },
        { status: 400 },
      );
    }

    const duplicate = await prisma.omrResult.findFirst({
      where: {
        testId: result.testId,
        studentId: student.id,
        NOT: { id: result.id },
      },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "This student already has a result for the test." },
        { status: 409 },
      );
    }
    const updated = await prisma.omrResult.update({
      where: { id: result.id },
      data: { studentId: student.id, status: "MATCHED", reviewReason: null },
      include: {
        student: {
          select: { id: true, name: true, studentCode: true, photoUrl: true },
        },
      },
    });
    const unresolved = await prisma.omrResult.count({
      where: { testId: result.testId, status: "REVIEW" },
    });
    if (!unresolved) {
      await prisma.omrTest.update({
        where: { id: result.testId },
        data: { status: "EVALUATED" },
      });
    }
    void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({ result: updated });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(`PATCH OMR result ${params.resultId} error:`, error);
    return NextResponse.json(
      { error: "Failed to map OMR result." },
      { status: 500 },
    );
  }
}
