import "server-only";

import { readFile } from "node:fs/promises";
import type { WatermarkJob } from "@prisma/client";
import { localStoredObjectPath } from "@/lib/resumable-uploads";
import { getObjectStorage, type StorageObjectRef } from "@/lib/storage";

export type WatermarkFileKind = "source" | "watermark" | "output";

export function watermarkJobFile(job: WatermarkJob, kind: WatermarkFileKind) {
  if (kind === "source") {
    return {
      fileName: job.sourceFileName,
      mimeType: job.sourceMimeType,
      sizeBytes: Number(job.sourceSizeBytes),
      provider: job.sourceStorageProvider,
      bucket: job.sourceStorageBucket,
      key: job.sourceStorageKey,
    };
  }
  if (kind === "watermark") {
    return {
      fileName: job.watermarkFileName,
      mimeType: job.watermarkMimeType,
      sizeBytes: Number(job.watermarkSizeBytes),
      provider: job.watermarkStorageProvider,
      bucket: job.watermarkStorageBucket,
      key: job.watermarkStorageKey,
    };
  }
  return {
    fileName: job.outputFileName,
    mimeType: job.outputMimeType,
    sizeBytes: Number(job.outputSizeBytes),
    provider: job.outputStorageProvider,
    bucket: job.outputStorageBucket,
    key: job.outputStorageKey,
  };
}

export function watermarkFileRef(job: WatermarkJob, kind: WatermarkFileKind): StorageObjectRef {
  const file = watermarkJobFile(job, kind);
  return {
    provider: file.provider === "s3" ? "s3" : "local",
    bucket: file.bucket,
    key: file.key,
    contentType: file.mimeType,
    visibility: "private",
    sizeBytes: file.sizeBytes,
    createdAt: job.createdAt.toISOString(),
  };
}

export async function readWatermarkJobFile(job: WatermarkJob, kind: WatermarkFileKind) {
  const file = watermarkJobFile(job, kind);
  if (file.provider !== "s3") return readFile(localStoredObjectPath(file.key));
  const url = await getObjectStorage().createPresignedDownload(
    watermarkFileRef(job, kind),
    300,
    { disposition: "inline", fileName: file.fileName, contentType: file.mimeType },
  );
  if (!url) throw new Error("A temporary Watermark Studio file URL could not be created.");
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Stored Watermark Studio file is unavailable (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}

export function serializeWatermarkJob(job: WatermarkJob) {
  const base = `/api/content-studio/watermark/${job.id}/file`;
  return {
    id: job.id,
    sourceFileName: job.sourceFileName,
    sourceMimeType: job.sourceMimeType,
    sourceSizeBytes: Number(job.sourceSizeBytes),
    sourcePageCount: job.sourcePageCount,
    sourceUrl: `${base}/source`,
    watermarkMode: job.watermarkMode,
    watermarkFileName: job.watermarkFileName,
    watermarkUrl: `${base}/watermark`,
    outputFileName: job.outputFileName,
    outputMimeType: job.outputMimeType,
    outputSizeBytes: Number(job.outputSizeBytes),
    outputUrl: `${base}/output`,
    downloadUrl: `${base}/output?download=1`,
    position: job.position,
    opacity: job.opacity,
    scale: job.scale,
    status: job.status,
    createdAt: job.createdAt.toISOString(),
  };
}
