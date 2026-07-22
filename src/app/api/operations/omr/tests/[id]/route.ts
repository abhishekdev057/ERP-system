import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set([
  "READY",
  "EVALUATING",
  "REVIEW",
  "EVALUATED",
  "EXTRACTED",
  "PUBLISHED",
]);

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
      select: { id: true, organizationId: true },
    });
    if (!test)
      return NextResponse.json(
        { error: "OMR test was not found." },
        { status: 404 },
      );
    const body = await request.json().catch(() => ({}));
    const status = String(body?.status || "")
      .trim()
      .toUpperCase();
    if (!VALID_STATUSES.has(status)) {
      return NextResponse.json(
        { error: "Unsupported OMR test status." },
        { status: 400 },
      );
    }
    const updated = await prisma.omrTest.update({
      where: { id: test.id },
      data: { status },
    });
    void scheduleKnowledgeIndexRefresh(test.organizationId);
    return NextResponse.json({ test: updated });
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
