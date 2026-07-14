import { NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  finalizeLocalUpload,
  parseStoredUploadParts,
  serializeStoredUpload,
  storageRefFromAsset,
  uploadControlWhere,
} from "@/lib/resumable-uploads";
import { getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: { uploadId: string } }
) {
  const auth = await enforceToolAccess("documents-media").catch((error) => error);
  if (auth instanceof Response) return auth;

  const asset = await prisma.storedAsset.findFirst({
    where: uploadControlWhere(auth, params.uploadId),
  });
  if (!asset) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  if (asset.status === "COMPLETE") {
    return NextResponse.json({ upload: serializeStoredUpload(asset), completed: true });
  }
  if (asset.status !== "UPLOADING" && asset.status !== "FINALIZING") {
    return NextResponse.json({ error: "This upload cannot be completed." }, { status: 409 });
  }

  const parts = parseStoredUploadParts(asset.uploadedParts);
  const sizeBytes = Number(asset.sizeBytes);
  const validParts = parts.length === asset.totalParts && parts.every((part, index) => {
    const expectedPartNumber = index + 1;
    const expectedSize = Math.min(asset.chunkSize, sizeBytes - index * asset.chunkSize);
    return part.partNumber === expectedPartNumber && part.sizeBytes === expectedSize;
  });
  if (!validParts) {
    return NextResponse.json({
      error: "Some upload parts are still missing.",
      upload: serializeStoredUpload(asset),
    }, { status: 409 });
  }

  await prisma.storedAsset.update({
    where: { id: asset.id },
    data: { status: "FINALIZING", errorMessage: null },
  });

  try {
    if (asset.storageProvider === "s3") {
      const storage = getObjectStorage();
      if (!asset.storageUploadId || !storage.completeMultipartUpload) {
        throw new Error("S3 multipart state is unavailable.");
      }
      await storage.completeMultipartUpload({
        object: storageRefFromAsset(asset),
        uploadId: asset.storageUploadId,
        parts,
      });
    } else {
      await finalizeLocalUpload(asset, parts);
    }

    const completed = await prisma.storedAsset.update({
      where: { id: asset.id },
      data: {
        status: "COMPLETE",
        completedAt: new Date(),
        errorMessage: null,
        storageUploadId: null,
      },
    });
    return NextResponse.json({ upload: serializeStoredUpload(completed), completed: true });
  } catch (error) {
    console.error("[asset-upload] Failed to complete upload:", error);
    await prisma.storedAsset.update({
      where: { id: asset.id },
      data: {
        status: "UPLOADING",
        errorMessage: error instanceof Error ? error.message.slice(0, 1000) : "Finalization failed.",
      },
    }).catch(() => undefined);
    return NextResponse.json({ error: "The upload is saved, but finalization failed. Retry to continue." }, { status: 500 });
  }
}
