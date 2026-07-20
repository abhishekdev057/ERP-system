import "server-only";

import { createHash } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, open, rm, stat, statfs } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import type { StoredAsset, VideoCompressionJob } from "@prisma/client";
import type { AuthedSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  ASSET_UPLOAD_CHUNK_BYTES,
  extensionFromUploadName,
  localStoredObjectPath,
  sanitizeUploadFileName,
  storageRefFromAsset,
} from "@/lib/resumable-uploads";
import { createStorageObjectKey, getObjectStorage } from "@/lib/storage";
import { getStorageBucket } from "@/lib/storage/config";
import type { MultipartUploadPart, StorageObjectRef } from "@/lib/storage/types";

export const VIDEO_COMPRESSION_PRESETS = ["balanced", "small", "smallest"] as const;
export type VideoCompressionPreset = (typeof VIDEO_COMPRESSION_PRESETS)[number];

const PRESET_CONFIG: Record<VideoCompressionPreset, {
  crf: number;
  width: number;
  height: number;
  audioBitrate: string;
  label: string;
  description: string;
}> = {
  balanced: {
    crf: 25,
    width: 1920,
    height: 1080,
    audioBitrate: "128k",
    label: "Balanced 1080p",
    description: "Good classroom quality with a meaningful size reduction.",
  },
  small: {
    crf: 29,
    width: 1280,
    height: 720,
    audioBitrate: "96k",
    label: "Smaller 720p",
    description: "Best default for sharing, mobile viewing, and external uploads.",
  },
  smallest: {
    crf: 33,
    width: 960,
    height: 540,
    audioBitrate: "64k",
    label: "Smallest 540p",
    description: "Maximum saving when compact size matters more than fine detail.",
  },
};

const FFMPEG_PATH = String(process.env.FFMPEG_PATH || "ffmpeg").trim() || "ffmpeg";
const FFPROBE_PATH = String(process.env.FFPROBE_PATH || (
  FFMPEG_PATH.includes(path.sep) ? path.join(path.dirname(FFMPEG_PATH), "ffprobe") : "ffprobe"
)).trim() || "ffprobe";
const STALE_JOB_MS = 5 * 60 * 1000;
const runningJobs = new Set<string>();
const runningProcesses = new Map<string, ChildProcess>();
let schedulerPromise: Promise<void> | null = null;
let capabilityPromise: Promise<{ available: boolean; message: string | null }> | null = null;

class CompressionCancelledError extends Error {}

function isPreset(value: unknown): value is VideoCompressionPreset {
  return VIDEO_COMPRESSION_PRESETS.includes(String(value || "") as VideoCompressionPreset);
}

function isVideoAsset(asset: Pick<StoredAsset, "mimeType" | "extension">) {
  return asset.mimeType.toLowerCase().startsWith("video/")
    || ["mp4", "mov", "m4v", "webm", "mkv", "avi"].includes(asset.extension.toLowerCase());
}

function outputFileName(sourceName: string, preset: VideoCompressionPreset) {
  const parsed = path.parse(sanitizeUploadFileName(sourceName));
  const base = parsed.name.replace(/\s+-\s+compressed(?:\s+\w+)?$/i, "").trim() || "video";
  return sanitizeUploadFileName(`${base} - compressed ${preset}.mp4`);
}

function serializeBigInt(value: bigint | null | undefined) {
  return value === null || value === undefined ? null : Number(value);
}

export function serializeVideoCompressionJob(job: VideoCompressionJob) {
  const sourceBytes = Number(job.sourceBytes);
  const outputBytes = serializeBigInt(job.outputBytes);
  const savedBytes = outputBytes === null ? null : Math.max(0, sourceBytes - outputBytes);
  return {
    id: job.id,
    sourceAssetId: job.sourceAssetId,
    outputAssetId: job.outputAssetId,
    preset: job.preset,
    status: job.status,
    progress: job.progress,
    sourceBytes,
    outputBytes,
    savedBytes,
    savedPercent: savedBytes === null || sourceBytes < 1 ? null : Math.round((savedBytes / sourceBytes) * 100),
    error: job.errorMessage,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    completedAt: job.completedAt?.toISOString() || null,
    downloadUrl: job.status === "COMPLETE" && job.outputAssetId
      ? `/api/assets/uploads/${job.outputAssetId}/download`
      : null,
  };
}

function executableCheck(executable: string, args: string[]) {
  return new Promise<boolean>((resolve) => {
    const child = spawn(executable, args, { stdio: "ignore" });
    child.once("error", () => resolve(false));
    child.once("exit", (code) => resolve(code === 0));
  });
}

export function getVideoCompressionCapability() {
  if (!capabilityPromise) {
    capabilityPromise = Promise.all([
      executableCheck(FFMPEG_PATH, ["-version"]),
      executableCheck(FFPROBE_PATH, ["-version"]),
    ]).then(([ffmpeg, ffprobe]) => ({
      available: ffmpeg && ffprobe,
      message: ffmpeg && ffprobe
        ? null
        : "FFmpeg is not installed on this server. Run the Nexora Ubuntu bootstrap or configure FFMPEG_PATH and FFPROBE_PATH.",
    }));
  }
  return capabilityPromise;
}

export function compressionPresetOptions() {
  return VIDEO_COMPRESSION_PRESETS.map((id) => ({ id, ...PRESET_CONFIG[id] }));
}

async function assertNotCancelled(jobId: string) {
  const current = await prisma.videoCompressionJob.findUnique({ where: { id: jobId }, select: { status: true } });
  if (!current || ["CANCEL_REQUESTED", "CANCELLED"].includes(current.status)) {
    throw new CompressionCancelledError("Video compression was cancelled.");
  }
}

async function updateProgress(jobId: string, progress: number) {
  await prisma.videoCompressionJob.updateMany({
    where: { id: jobId, status: "PROCESSING" },
    data: { progress: Math.max(0, Math.min(99, Math.round(progress))) },
  });
}

async function ensureTemporaryCapacity(source: StoredAsset) {
  const filesystem = await statfs(os.tmpdir());
  const available = Number(filesystem.bavail) * Number(filesystem.bsize);
  const sourceBytes = Number(source.sizeBytes);
  const required = source.storageProvider === "s3"
    ? Math.ceil(sourceBytes * 2.1) + 512 * 1024 * 1024
    : Math.ceil(sourceBytes * 1.1) + 512 * 1024 * 1024;
  if (available < required) {
    throw new Error(`Not enough temporary server storage. Compression needs about ${Math.ceil(required / 1024 / 1024)} MB free.`);
  }
}

async function downloadSourceToTemporaryFile(jobId: string, source: StoredAsset, targetPath: string) {
  if (source.storageProvider !== "s3") return localStoredObjectPath(source.storageKey);
  const url = await getObjectStorage().createPresignedDownload(storageRefFromAsset(source), 3600);
  if (!url) throw new Error("Could not create a private source download for compression.");
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60 * 60 * 1000) });
  if (!response.ok || !response.body) throw new Error(`Could not read the source video (${response.status}).`);

  const output = await open(targetPath, "w");
  let downloaded = 0;
  let lastUpdate = 0;
  try {
    for await (const chunk of Readable.fromWeb(response.body as never)) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
      await output.write(bytes);
      downloaded += bytes.length;
      const now = Date.now();
      if (now - lastUpdate > 1000) {
        lastUpdate = now;
        await updateProgress(jobId, 2 + (downloaded / Number(source.sizeBytes)) * 6);
        await assertNotCancelled(jobId);
      }
    }
    await output.sync();
  } finally {
    await output.close();
  }
  const downloadedFile = await stat(targetPath);
  if (downloadedFile.size !== Number(source.sizeBytes)) throw new Error("Downloaded source size did not match the stored video.");
  return targetPath;
}

function readProcessOutput(executable: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(executable, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout = `${stdout}${chunk}`.slice(-128_000); });
    child.stderr.on("data", (chunk) => { stderr = `${stderr}${chunk}`.slice(-16_000); });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve(stdout) : reject(new Error(stderr.trim() || `${executable} exited with code ${code}.`)));
  });
}

async function videoDurationSeconds(inputPath: string) {
  const raw = await readProcessOutput(FFPROBE_PATH, [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    inputPath,
  ]);
  const duration = Number(raw.trim());
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("Could not read the source video duration.");
  return duration;
}

async function transcodeVideo(jobId: string, inputPath: string, outputPath: string, preset: VideoCompressionPreset) {
  const config = PRESET_CONFIG[preset];
  const duration = await videoDurationSeconds(inputPath);
  await assertNotCancelled(jobId);
  await updateProgress(jobId, 10);

  const scale = `scale=w=min(iw\\,${config.width}):h=min(ih\\,${config.height}):force_original_aspect_ratio=decrease:force_divisible_by=2`;
  const args = [
    "-hide_banner", "-y", "-i", inputPath,
    "-map", "0:v:0", "-map", "0:a?", "-sn", "-map_metadata", "-1",
    "-vf", scale,
    "-c:v", "libx264", "-preset", "medium", "-crf", String(config.crf), "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", config.audioBitrate,
    "-movflags", "+faststart",
    "-progress", "pipe:1", "-nostats",
    outputPath,
  ];

  await new Promise<void>((resolve, reject) => {
    const child = spawn(FFMPEG_PATH, args, { stdio: ["ignore", "pipe", "pipe"] });
    runningProcesses.set(jobId, child);
    let stdoutBuffer = "";
    let stderr = "";
    let lastProgressUpdate = 0;

    child.stdout.on("data", (chunk) => {
      stdoutBuffer += String(chunk);
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || "";
      for (const line of lines) {
        const match = line.match(/^out_time_(?:us|ms)=(\d+)$/);
        if (!match) continue;
        const elapsedSeconds = Number(match[1]) / 1_000_000;
        const progress = 10 + Math.min(1, elapsedSeconds / duration) * 80;
        if (Date.now() - lastProgressUpdate > 900) {
          lastProgressUpdate = Date.now();
          void updateProgress(jobId, progress);
        }
      }
    });
    child.stderr.on("data", (chunk) => { stderr = `${stderr}${chunk}`.slice(-16_000); });
    child.once("error", reject);
    child.once("exit", async (code) => {
      runningProcesses.delete(jobId);
      const current = await prisma.videoCompressionJob.findUnique({ where: { id: jobId }, select: { status: true } }).catch(() => null);
      if (current?.status === "CANCEL_REQUESTED") return reject(new CompressionCancelledError("Video compression was cancelled."));
      if (code === 0) return resolve();
      reject(new Error(stderr.trim().slice(-3000) || `FFmpeg exited with code ${code}.`));
    });
  });
}

async function persistCompressedOutput(
  jobId: string,
  source: StoredAsset,
  outputPath: string,
  outputName: string,
): Promise<{ object: StorageObjectRef; parts: MultipartUploadPart[] }> {
  const storage = getObjectStorage();
  const storageKey = createStorageObjectKey({
    organizationId: source.organizationId,
    userId: source.userId,
    scope: "video-compressions",
    contentType: "video/mp4",
    originalName: outputName,
  });
  const outputStat = await stat(outputPath);

  if (storage.provider === "local") {
    const destination = localStoredObjectPath(storageKey);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(outputPath, destination);
    const parts = Array.from({ length: Math.ceil(outputStat.size / ASSET_UPLOAD_CHUNK_BYTES) }, (_, index) => ({
      partNumber: index + 1,
      etag: "local",
      sizeBytes: Math.min(ASSET_UPLOAD_CHUNK_BYTES, outputStat.size - index * ASSET_UPLOAD_CHUNK_BYTES),
    }));
    return {
      object: {
        provider: "local",
        bucket: getStorageBucket("private"),
        key: storageKey,
        contentType: "video/mp4",
        visibility: "private",
        sizeBytes: outputStat.size,
        createdAt: new Date().toISOString(),
      },
      parts,
    };
  }

  if (!storage.createMultipartUpload || !storage.uploadMultipartPart || !storage.completeMultipartUpload) {
    throw new Error("The configured object store does not support compressed video uploads.");
  }
  const multipart = await storage.createMultipartUpload({
    key: storageKey,
    contentType: "video/mp4",
    visibility: "private",
    metadata: {
      "nexora-organization-id": source.organizationId || "",
      "nexora-source-asset-id": source.id,
      "nexora-scope": "video-compressions",
    },
  });
  const parts: MultipartUploadPart[] = [];
  try {
    let partNumber = 1;
    let uploaded = 0;
    for await (const chunk of createReadStream(outputPath, { highWaterMark: ASSET_UPLOAD_CHUNK_BYTES })) {
      await assertNotCancelled(jobId);
      const part = await storage.uploadMultipartPart({
        object: multipart.object,
        uploadId: multipart.uploadId,
        partNumber,
        body: chunk as Buffer,
      });
      parts.push(part);
      uploaded += part.sizeBytes;
      await updateProgress(jobId, 92 + (uploaded / outputStat.size) * 7);
      partNumber += 1;
    }
    const object = await storage.completeMultipartUpload({ object: multipart.object, uploadId: multipart.uploadId, parts });
    return { object: { ...object, sizeBytes: outputStat.size }, parts };
  } catch (error) {
    if (storage.abortMultipartUpload) {
      await storage.abortMultipartUpload({ object: multipart.object, uploadId: multipart.uploadId }).catch(() => undefined);
    }
    throw error;
  }
}

async function executeVideoCompression(jobId: string) {
  if (runningJobs.size > 0 || runningJobs.has(jobId)) return;
  runningJobs.add(jobId);
  const claimed = await prisma.videoCompressionJob.updateMany({
    where: { id: jobId, status: "QUEUED" },
    data: { status: "PROCESSING", progress: 1, errorMessage: null, startedAt: new Date(), completedAt: null },
  }).catch((error) => {
    runningJobs.delete(jobId);
    throw error;
  });
  if (!claimed.count) {
    runningJobs.delete(jobId);
    return;
  }

  const temporaryDirectory = path.join(os.tmpdir(), "nexora-video-compression", jobId);
  let storedOutput: StorageObjectRef | null = null;
  try {
    const capability = await getVideoCompressionCapability();
    if (!capability.available) throw new Error(capability.message || "FFmpeg is unavailable.");
    const job = await prisma.videoCompressionJob.findUnique({ where: { id: jobId } });
    if (!job || !isPreset(job.preset)) throw new Error("Compression job configuration is invalid.");
    const source = await prisma.storedAsset.findFirst({
      where: { id: job.sourceAssetId, organizationId: job.organizationId, status: "COMPLETE" },
    });
    if (!source || !isVideoAsset(source)) throw new Error("The source video is no longer available.");

    await ensureTemporaryCapacity(source);
    await mkdir(temporaryDirectory, { recursive: true });
    const inputPath = await downloadSourceToTemporaryFile(jobId, source, path.join(temporaryDirectory, `source.${source.extension || "video"}`));
    const outputPath = path.join(temporaryDirectory, "compressed.mp4");
    await transcodeVideo(jobId, inputPath, outputPath, job.preset);
    await assertNotCancelled(jobId);

    const outputStat = await stat(outputPath);
    if (outputStat.size < 1) throw new Error("FFmpeg produced an empty video.");
    if (outputStat.size >= Number(source.sizeBytes)) {
      throw new Error("This video is already optimized at the selected quality. Try a smaller preset; no larger copy was saved.");
    }
    await updateProgress(jobId, 92);
    const outputName = outputFileName(source.fileName, job.preset);
    const persisted = await persistCompressedOutput(jobId, source, outputPath, outputName);
    storedOutput = persisted.object;
    await assertNotCancelled(jobId);

    const completedAt = new Date();
    await prisma.$transaction(async (transaction) => {
      const outputAsset = await transaction.storedAsset.create({
        data: {
          organizationId: source.organizationId,
          userId: source.userId,
          fileName: outputName,
          mimeType: "video/mp4",
          extension: extensionFromUploadName(outputName),
          classLevel: source.classLevel,
          subject: source.subject,
          sizeBytes: BigInt(outputStat.size),
          fingerprint: createHash("sha256").update(`${source.fingerprint}:${job.preset}:${job.id}:${outputStat.size}`).digest("hex"),
          storageProvider: persisted.object.provider,
          storageBucket: persisted.object.bucket,
          storageKey: persisted.object.key,
          storageUploadId: null,
          chunkSize: ASSET_UPLOAD_CHUNK_BYTES,
          totalParts: persisted.parts.length,
          uploadedParts: persisted.parts,
          status: "COMPLETE",
          completedAt,
        },
      });
      await transaction.videoCompressionJob.update({
        where: { id: job.id },
        data: {
          outputAssetId: outputAsset.id,
          outputBytes: BigInt(outputStat.size),
          status: "COMPLETE",
          progress: 100,
          errorMessage: null,
          completedAt,
        },
      });
    });
    storedOutput = null;
  } catch (error) {
    if (storedOutput) await getObjectStorage().deleteObject(storedOutput).catch(() => undefined);
    const cancelled = error instanceof CompressionCancelledError;
    await prisma.videoCompressionJob.updateMany({
      where: { id: jobId, status: { in: ["PROCESSING", "CANCEL_REQUESTED"] } },
      data: {
        status: cancelled ? "CANCELLED" : "FAILED",
        errorMessage: cancelled ? "Compression cancelled. The original video is unchanged." : (error as Error).message.slice(0, 4000),
        completedAt: new Date(),
      },
    }).catch(() => undefined);
  } finally {
    runningProcesses.delete(jobId);
    runningJobs.delete(jobId);
    await rm(temporaryDirectory, { recursive: true, force: true }).catch(() => undefined);
    void scheduleVideoCompressionJobs();
  }
}

export async function recoverAndScheduleVideoCompressionJobs(organizationId?: string) {
  await prisma.videoCompressionJob.updateMany({
    where: {
      ...(organizationId ? { organizationId } : {}),
      status: "PROCESSING",
      updatedAt: { lt: new Date(Date.now() - STALE_JOB_MS) },
    },
    data: { status: "QUEUED", progress: 0, errorMessage: "Resuming after a server restart." },
  });
  await scheduleVideoCompressionJobs();
}

export function scheduleVideoCompressionJobs() {
  if (schedulerPromise) return schedulerPromise;
  schedulerPromise = (async () => {
    if (runningJobs.size > 0) return;
    const next = await prisma.videoCompressionJob.findFirst({
      where: { status: "QUEUED" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (next) void executeVideoCompression(next.id);
  })().finally(() => { schedulerPromise = null; });
  return schedulerPromise;
}

export async function createVideoCompressionJob(auth: AuthedSession, sourceAssetId: string, presetValue: unknown) {
  if (!auth.organizationId) throw new Error("An organization is required for video compression.");
  if (!isPreset(presetValue)) throw new Error("Choose a valid compression quality.");
  const source = await prisma.storedAsset.findFirst({
    where: { id: sourceAssetId, organizationId: auth.organizationId, status: "COMPLETE" },
  });
  if (!source) throw new Error("Source file not found.");
  if (!isVideoAsset(source)) throw new Error("Only uploaded video files can be compressed.");

  const active = await prisma.videoCompressionJob.findFirst({
    where: { organizationId: auth.organizationId, sourceAssetId, status: { in: ["QUEUED", "PROCESSING", "CANCEL_REQUESTED"] } },
    orderBy: { createdAt: "desc" },
  });
  if (active) return { job: active, created: false };

  const job = await prisma.videoCompressionJob.create({
    data: {
      organizationId: auth.organizationId,
      createdById: auth.userId,
      sourceAssetId,
      preset: presetValue,
      sourceBytes: source.sizeBytes,
    },
  });
  await scheduleVideoCompressionJobs();
  return { job, created: true };
}

export async function cancelVideoCompressionJob(auth: AuthedSession, jobId: string) {
  if (!auth.organizationId) throw new Error("An organization is required.");
  const job = await prisma.videoCompressionJob.findFirst({ where: { id: jobId, organizationId: auth.organizationId } });
  if (!job) throw new Error("Compression job not found.");
  if (!["QUEUED", "PROCESSING", "CANCEL_REQUESTED"].includes(job.status)) return job;

  if (job.status === "QUEUED") {
    return prisma.videoCompressionJob.update({
      where: { id: job.id },
      data: { status: "CANCELLED", errorMessage: "Compression cancelled. The original video is unchanged.", completedAt: new Date() },
    });
  }
  const updated = await prisma.videoCompressionJob.update({ where: { id: job.id }, data: { status: "CANCEL_REQUESTED" } });
  runningProcesses.get(job.id)?.kill("SIGTERM");
  return updated;
}
