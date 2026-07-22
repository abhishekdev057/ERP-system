import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { omrSubmissionStorageRef } from "@/lib/omr-storage";
import { prisma } from "@/lib/prisma";
import { getObjectStorage } from "@/lib/storage";
import { localPrivateFileResponse } from "@/lib/storage/local-file-response";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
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
    const fileName = submission.sourceFileName.replace(/["\r\n]/g, "-");
    if (submission.storageProvider === "s3") {
      const url = await getObjectStorage().createPresignedDownload(
        omrSubmissionStorageRef(submission),
        900,
        { disposition: "inline", fileName, contentType: "application/pdf" },
      );
      if (!url) throw new Error("A temporary OMR PDF URL could not be created.");
      return NextResponse.redirect(url);
    }
    return localPrivateFileResponse({
      request,
      storageKey: submission.storageKey,
      fileName,
      contentType: "application/pdf",
      disposition: "inline",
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
