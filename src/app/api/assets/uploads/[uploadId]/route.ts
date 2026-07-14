import { NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  removeLocalUploadParts,
  serializeStoredUpload,
  storageRefFromAsset,
  uploadControlWhere,
} from "@/lib/resumable-uploads";
import { getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function findControlledUpload(uploadId: string) {
  const auth = await enforceToolAccess("documents-media");
  const asset = await prisma.storedAsset.findFirst({
    where: uploadControlWhere(auth, uploadId),
  });
  return { auth, asset };
}

export async function GET(_request: Request, { params }: { params: { uploadId: string } }) {
  try {
    const { asset } = await findControlledUpload(params.uploadId);
    if (!asset) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    return NextResponse.json({ upload: serializeStoredUpload(asset) });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: "Could not load upload status." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: { uploadId: string } }) {
  try {
    const { asset } = await findControlledUpload(params.uploadId);
    if (!asset) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    if (asset.status === "COMPLETE") {
      return NextResponse.json({ error: "Completed files cannot be cancelled." }, { status: 409 });
    }
    if (asset.status === "FINALIZING") {
      return NextResponse.json({ error: "This file is being finalized and cannot be cancelled." }, { status: 409 });
    }

    if (asset.storageProvider === "s3" && asset.storageUploadId) {
      const storage = getObjectStorage();
      if (storage.abortMultipartUpload) {
        await storage.abortMultipartUpload({
          object: storageRefFromAsset(asset),
          uploadId: asset.storageUploadId,
        });
      }
    } else {
      await removeLocalUploadParts(asset.id);
    }

    await prisma.storedAsset.update({
      where: { id: asset.id },
      data: { status: "CANCELLED", storageUploadId: null },
    });
    return NextResponse.json({ cancelled: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[asset-upload] Failed to cancel upload:", error);
    return NextResponse.json({ error: "Could not cancel this upload." }, { status: 500 });
  }
}
