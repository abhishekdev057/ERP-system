import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  parseStoredUploadParts,
  serializeStoredUpload,
  storageRefFromAsset,
  uploadControlWhere,
  writeLocalUploadPart,
} from "@/lib/resumable-uploads";
import { getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PUT(
  request: NextRequest,
  { params }: { params: { uploadId: string; partNumber: string } }
) {
  try {
    const auth = await enforceToolAccess("documents-media");
    const asset = await prisma.storedAsset.findFirst({
      where: uploadControlWhere(auth, params.uploadId),
    });
    if (!asset) return NextResponse.json({ error: "Upload not found." }, { status: 404 });

    const partNumber = Number(params.partNumber);
    if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > asset.totalParts) {
      return NextResponse.json({ error: "Invalid upload part." }, { status: 400 });
    }

    const currentParts = parseStoredUploadParts(asset.uploadedParts);
    const existingPart = currentParts.find((part) => part.partNumber === partNumber);
    if (existingPart) {
      return NextResponse.json({ upload: serializeStoredUpload(asset), accepted: true, duplicate: true });
    }
    if (asset.status !== "UPLOADING") {
      return NextResponse.json({ error: "This upload is not accepting parts." }, { status: 409 });
    }

    const sizeBytes = Number(asset.sizeBytes);
    const offset = (partNumber - 1) * asset.chunkSize;
    const expectedBytes = Math.min(asset.chunkSize, sizeBytes - offset);
    const contentLength = Number(request.headers.get("content-length") || expectedBytes);
    if (contentLength !== expectedBytes || contentLength > asset.chunkSize) {
      return NextResponse.json({ error: `Part ${partNumber} has an invalid size.` }, { status: 400 });
    }

    const body = Buffer.from(await request.arrayBuffer());
    if (body.byteLength !== expectedBytes) {
      return NextResponse.json({ error: `Part ${partNumber} is incomplete.` }, { status: 400 });
    }

    let uploadedPart;
    if (asset.storageProvider === "s3") {
      const storage = getObjectStorage();
      if (!asset.storageUploadId || !storage.uploadMultipartPart) {
        throw new Error("S3 multipart state is unavailable.");
      }
      uploadedPart = await storage.uploadMultipartPart({
        object: storageRefFromAsset(asset),
        uploadId: asset.storageUploadId,
        partNumber,
        body,
      });
    } else {
      await writeLocalUploadPart(asset.id, partNumber, body);
      uploadedPart = {
        partNumber,
        sizeBytes: body.byteLength,
        etag: `local-${createHash("sha256").update(body).digest("hex")}`,
      };
    }

    const nextParts = [...currentParts.filter((part) => part.partNumber !== partNumber), uploadedPart]
      .sort((left, right) => left.partNumber - right.partNumber);
    const updated = await prisma.storedAsset.update({
      where: { id: asset.id },
      data: {
        uploadedParts: nextParts as unknown as Prisma.InputJsonValue,
        errorMessage: null,
      },
    });
    return NextResponse.json({ upload: serializeStoredUpload(updated), accepted: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[asset-upload] Failed to accept upload part:", error);
    return NextResponse.json({ error: "This upload part could not be saved." }, { status: 500 });
  }
}
