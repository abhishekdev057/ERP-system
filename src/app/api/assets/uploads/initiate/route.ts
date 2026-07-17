import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  ACTIVE_UPLOAD_STATUSES,
  ASSET_UPLOAD_CHUNK_BYTES,
  MAX_ASSET_UPLOAD_BYTES,
  extensionFromUploadName,
  hashUploadFingerprint,
  sanitizeUploadFileName,
  serializeStoredUpload,
} from "@/lib/resumable-uploads";
import { createStorageObjectKey, getObjectStorage } from "@/lib/storage";
import { getStorageBucket } from "@/lib/storage/config";
import type { StorageObjectRef } from "@/lib/storage/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("documents-media");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "An organization is required for file uploads." }, { status: 400 });
    }

    const body = await request.json();
    const fileName = sanitizeUploadFileName(body.fileName);
    const requestedMimeType = String(body.mimeType || "application/octet-stream").trim().toLowerCase().slice(0, 160);
    const mimeType = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(requestedMimeType)
      ? requestedMimeType
      : "application/octet-stream";
    const sizeBytes = Number(body.sizeBytes);
    const fingerprint = hashUploadFingerprint(body.fingerprint || `${fileName}:${sizeBytes}`);
    const classLevel = String(body.classLevel || "").replace(/[\r\n]/g, " ").trim().slice(0, 120) || null;
    const subject = String(body.subject || "").replace(/[\r\n]/g, " ").trim().slice(0, 160) || null;

    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_ASSET_UPLOAD_BYTES) {
      return NextResponse.json({
        error: "Each file must be between 1 byte and 10 GB.",
        maxSizeBytes: MAX_ASSET_UPLOAD_BYTES,
      }, { status: 400 });
    }

    const existing = await prisma.storedAsset.findFirst({
      where: {
        organizationId: auth.organizationId,
        userId: auth.userId,
        fingerprint,
        sizeBytes: BigInt(sizeBytes),
        status: { in: ACTIVE_UPLOAD_STATUSES },
      },
      orderBy: { updatedAt: "desc" },
    });
    if (existing) {
      const resumed = existing.classLevel === classLevel && existing.subject === subject
        ? existing
        : await prisma.storedAsset.update({ where: { id: existing.id }, data: { classLevel, subject } });
      return NextResponse.json({ upload: serializeStoredUpload(resumed), resumed: true });
    }

    const storage = getObjectStorage();
    const storageKey = createStorageObjectKey({
      organizationId: auth.organizationId,
      userId: auth.userId,
      scope: "asset-uploads",
      contentType: mimeType,
      originalName: fileName,
    });
    const metadata = {
      "nexora-user-id": auth.userId,
      "nexora-organization-id": auth.organizationId,
      "nexora-scope": "asset-uploads",
      "nexora-file-name": encodeURIComponent(fileName).slice(0, 120),
    };

    let object: StorageObjectRef = {
      provider: "local",
      bucket: getStorageBucket("private"),
      key: storageKey,
      contentType: mimeType,
      visibility: "private",
      createdAt: new Date().toISOString(),
    };
    let storageUploadId: string | null = null;

    if (storage.provider === "s3") {
      if (!storage.createMultipartUpload) {
        throw new Error("The configured object store does not support multipart uploads.");
      }
      const multipart = await storage.createMultipartUpload({
        key: storageKey,
        contentType: mimeType,
        visibility: "private",
        metadata,
      });
      object = multipart.object;
      storageUploadId = multipart.uploadId;
    }

    try {
      const upload = await prisma.storedAsset.create({
        data: {
          organizationId: auth.organizationId,
          userId: auth.userId,
          fileName,
          mimeType,
          extension: extensionFromUploadName(fileName),
          classLevel,
          subject,
          sizeBytes: BigInt(sizeBytes),
          fingerprint,
          storageProvider: object.provider,
          storageBucket: object.bucket,
          storageKey: object.key,
          storageUploadId,
          chunkSize: ASSET_UPLOAD_CHUNK_BYTES,
          totalParts: Math.ceil(sizeBytes / ASSET_UPLOAD_CHUNK_BYTES),
          uploadedParts: [],
        },
      });
      return NextResponse.json({
        upload: serializeStoredUpload(upload),
        resumed: false,
        maxSizeBytes: MAX_ASSET_UPLOAD_BYTES,
      }, { status: 201 });
    } catch (error) {
      if (storageUploadId && storage.abortMultipartUpload) {
        await storage.abortMultipartUpload({ object, uploadId: storageUploadId }).catch(() => undefined);
      }
      throw error;
    }
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[asset-upload] Failed to initiate upload:", error);
    return NextResponse.json({ error: "Could not start this upload." }, { status: 500 });
  }
}
