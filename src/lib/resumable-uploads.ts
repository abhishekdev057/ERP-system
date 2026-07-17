import "server-only";

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StoredAsset } from "@prisma/client";
import type { AuthedSession } from "@/lib/api-auth";
import { storageConfig } from "@/lib/storage/config";
import { normalizeObjectKey } from "@/lib/storage/keys";
import type { MultipartUploadPart, StorageObjectRef } from "@/lib/storage/types";

export const MAX_ASSET_UPLOAD_BYTES = 10 * 1024 * 1024 * 1024;
export const ASSET_UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;
export const ACTIVE_UPLOAD_STATUSES = ["UPLOADING", "FINALIZING"];

export type StoredUploadPart = MultipartUploadPart;

export function sanitizeUploadFileName(value: unknown) {
  const normalized = String(value || "upload.bin")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
  return normalized || "upload.bin";
}

export function extensionFromUploadName(fileName: string) {
  const extension = path.extname(fileName).replace(/^\./, "").toLowerCase();
  return /^[a-z0-9]{1,16}$/.test(extension) ? extension : "bin";
}

export function hashUploadFingerprint(value: unknown) {
  return createHash("sha256").update(String(value || "")).digest("hex");
}

export function parseStoredUploadParts(value: unknown): StoredUploadPart[] {
  if (!Array.isArray(value)) return [];
  const byPartNumber = new Map<number, StoredUploadPart>();
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") continue;
    const partNumber = Number((candidate as Record<string, unknown>).partNumber);
    const sizeBytes = Number((candidate as Record<string, unknown>).sizeBytes);
    const etag = String((candidate as Record<string, unknown>).etag || "local");
    if (!Number.isInteger(partNumber) || partNumber < 1 || !Number.isFinite(sizeBytes) || sizeBytes < 0) continue;
    byPartNumber.set(partNumber, { partNumber, sizeBytes, etag });
  }
  return Array.from(byPartNumber.values()).sort((left, right) => left.partNumber - right.partNumber);
}

export function uploadedBytesFor(parts: StoredUploadPart[]) {
  return parts.reduce((total, part) => total + part.sizeBytes, 0);
}

export function serializeStoredUpload(asset: StoredAsset) {
  const parts = parseStoredUploadParts(asset.uploadedParts);
  const sizeBytes = Number(asset.sizeBytes);
  const uploadedBytes = asset.status === "COMPLETE" ? sizeBytes : uploadedBytesFor(parts);
  return {
    uploadId: asset.id,
    fileName: asset.fileName,
    mimeType: asset.mimeType,
    extension: asset.extension,
    classLevel: asset.classLevel,
    subject: asset.subject,
    sizeBytes,
    chunkSize: asset.chunkSize,
    totalParts: asset.totalParts,
    uploadedParts: parts.map((part) => part.partNumber),
    uploadedBytes,
    progress: sizeBytes > 0 ? Math.min(100, (uploadedBytes / sizeBytes) * 100) : 0,
    status: asset.status,
    error: asset.errorMessage,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
    completedAt: asset.completedAt?.toISOString() || null,
    downloadUrl: asset.status === "COMPLETE"
      ? `/api/assets/uploads/${asset.id}/download`
      : null,
  };
}

export function uploadControlWhere(auth: AuthedSession, uploadId: string) {
  if (auth.organizationId) {
    return {
      id: uploadId,
      organizationId: auth.organizationId,
      ...(auth.role === "ORG_ADMIN" ? {} : { userId: auth.userId }),
    };
  }
  return { id: uploadId, userId: auth.userId, organizationId: null };
}

export function uploadReadWhere(auth: AuthedSession, uploadId: string) {
  return auth.organizationId
    ? { id: uploadId, organizationId: auth.organizationId }
    : { id: uploadId, userId: auth.userId, organizationId: null };
}

export function storageRefFromAsset(asset: StoredAsset): StorageObjectRef {
  return {
    provider: asset.storageProvider === "s3" ? "s3" : "local",
    bucket: asset.storageBucket,
    key: asset.storageKey,
    contentType: asset.mimeType,
    visibility: "private",
    sizeBytes: Number(asset.sizeBytes),
    createdAt: asset.createdAt.toISOString(),
  };
}

function localPartDirectory(uploadId: string) {
  return path.join(storageConfig.local.privateRoot, ".resumable", uploadId);
}

function localPartPath(uploadId: string, partNumber: number) {
  return path.join(localPartDirectory(uploadId), `part-${String(partNumber).padStart(5, "0")}`);
}

export function localStoredObjectPath(storageKey: string) {
  return path.join(storageConfig.local.privateRoot, ...normalizeObjectKey(storageKey).split("/"));
}

export async function writeLocalUploadPart(uploadId: string, partNumber: number, body: Buffer) {
  const directory = localPartDirectory(uploadId);
  await mkdir(directory, { recursive: true });
  await writeFile(localPartPath(uploadId, partNumber), body);
}

export async function removeLocalUploadParts(uploadId: string) {
  await rm(localPartDirectory(uploadId), { recursive: true, force: true });
}

export async function finalizeLocalUpload(asset: StoredAsset, parts: StoredUploadPart[]) {
  const finalPath = localStoredObjectPath(asset.storageKey);
  const temporaryPath = `${finalPath}.assembling-${asset.id}`;
  await mkdir(path.dirname(finalPath), { recursive: true });
  await rm(temporaryPath, { force: true });
  const output = await open(temporaryPath, "w");

  try {
    for (const part of parts) {
      const partPath = localPartPath(asset.id, part.partNumber);
      const partStat = await stat(partPath);
      if (partStat.size !== part.sizeBytes) {
        throw new Error(`Upload part ${part.partNumber} is incomplete.`);
      }
      for await (const chunk of createReadStream(partPath)) {
        await output.write(chunk as Buffer);
      }
    }
    await output.sync();
  } catch (error) {
    await output.close();
    await rm(temporaryPath, { force: true });
    throw error;
  }

  await output.close();
  const assembled = await stat(temporaryPath);
  if (assembled.size !== Number(asset.sizeBytes)) {
    await rm(temporaryPath, { force: true });
    throw new Error("Assembled upload size does not match the selected file.");
  }
  await rename(temporaryPath, finalPath);
  await removeLocalUploadParts(asset.id);
}
