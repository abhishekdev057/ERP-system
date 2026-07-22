import { NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { readOmrSubmissionPdf } from "@/lib/omr-storage";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string; submissionId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    const submission = await prisma.omrSubmission.findFirst({
      where: {
        id: params.submissionId,
        testId: params.id,
        organizationId: auth.organizationId || undefined,
      },
    });
    if (!submission) {
      return NextResponse.json({ error: "OMR PDF was not found." }, { status: 404 });
    }
    const buffer = await readOmrSubmissionPdf(submission);
    const fileName = submission.sourceFileName.replace(/["\r\n]/g, "-");
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error: any) {
    if (error instanceof Response) return error;
    console.error("OMR PDF read error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to read the OMR PDF." },
      { status: 500 },
    );
  }
}
