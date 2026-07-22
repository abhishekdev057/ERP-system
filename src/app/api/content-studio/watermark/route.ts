import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { enforceToolAccess } from "@/lib/api-auth";
import { readPublicAsset } from "@/lib/organization-assets";
import { prisma } from "@/lib/prisma";
import { sanitizeUploadFileName } from "@/lib/resumable-uploads";
import {
  createStorageObjectKey,
  getObjectStorage,
  type StorageObjectRef,
} from "@/lib/storage";
import { serializeWatermarkJob } from "@/lib/watermark-storage";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const ALLOWED_TARGET_TYPES = [...ALLOWED_IMAGE_TYPES, "application/pdf"];
const MAX_TARGET_SIZE = 25 * 1024 * 1024;
const MAX_WATERMARK_SIZE = 5 * 1024 * 1024;

type WatermarkPosition = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
const VALID_POSITIONS: WatermarkPosition[] = ["center", "top-left", "top-right", "bottom-left", "bottom-right"];

function clamp(value: number, min: number, max: number) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function parsePosition(value: FormDataEntryValue | null): WatermarkPosition {
  const candidate = String(value || "");
  return (VALID_POSITIONS as string[]).includes(candidate) ? candidate as WatermarkPosition : "bottom-right";
}

function computePlacement(
  containerWidth: number,
  containerHeight: number,
  watermarkAspect: number,
  scale: number,
  position: WatermarkPosition,
) {
  const margin = Math.max(8, containerWidth * 0.035);
  const requestedWidth = Math.max(16, containerWidth * scale);
  const maxWidthForHeight = Math.max(16, (containerHeight - margin * 2) * watermarkAspect);
  const width = Math.min(requestedWidth, maxWidthForHeight);
  const height = width / watermarkAspect;
  let left: number;
  let top: number;
  switch (position) {
    case "top-left":
      left = margin;
      top = margin;
      break;
    case "top-right":
      left = containerWidth - width - margin;
      top = margin;
      break;
    case "bottom-left":
      left = margin;
      top = containerHeight - height - margin;
      break;
    case "center":
      left = (containerWidth - width) / 2;
      top = (containerHeight - height) / 2;
      break;
    default:
      left = containerWidth - width - margin;
      top = containerHeight - height - margin;
  }
  return { left, top, width, height };
}

async function normalizeWatermarkPng(bytes: Buffer) {
  return sharp(bytes).ensureAlpha().png().toBuffer();
}

async function applyOpacity(bytes: Buffer, opacity: number) {
  return sharp(bytes)
    .ensureAlpha()
    .linear([1, 1, 1, opacity], [0, 0, 0, 0])
    .png()
    .toBuffer();
}

function baseName(fileName: string) {
  return fileName.replace(/\.[^/.]+$/, "") || "file";
}

function normalizedMimeType(value: string) {
  return value === "image/jpg" ? "image/jpeg" : value;
}

export async function GET() {
  try {
    const auth = await enforceToolAccess("watermark");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    }
    const [organization, jobs] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: auth.organizationId },
        select: { logo: true },
      }),
      prisma.watermarkJob.findMany({
        where: { organizationId: auth.organizationId },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);
    return NextResponse.json({
      logoUrl: organization?.logo || null,
      jobs: jobs.map(serializeWatermarkJob),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Watermark workspace lookup error:", error);
    return NextResponse.json({ error: "Failed to load Watermark Studio." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const storedObjects: StorageObjectRef[] = [];
  try {
    const auth = await enforceToolAccess("watermark");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    }
    const formData = await request.formData();
    const file = formData.get("file");
    const customFile = formData.get("watermark");
    const watermarkFile = customFile instanceof File ? customFile : null;
    const opacity = clamp(parseFloat(String(formData.get("opacity") || "0.35")), 0.05, 1);
    const scale = clamp(parseFloat(String(formData.get("scale") || "0.22")), 0.05, 0.6);
    const position = parsePosition(formData.get("position"));

    if (!(file instanceof File) || file.size < 1) {
      return NextResponse.json({ error: "Upload a PDF or image first." }, { status: 400 });
    }
    if (!ALLOWED_TARGET_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Upload a PDF, PNG, JPG, WEBP, or GIF." }, { status: 400 });
    }
    if (file.size > MAX_TARGET_SIZE) {
      return NextResponse.json({ error: "File is larger than the 25MB limit." }, { status: 413 });
    }

    let watermarkBytes: Buffer;
    let watermarkMode = "ORG_LOGO";
    let watermarkFileName = "organization-logo.png";
    if (watermarkFile) {
      if (!ALLOWED_IMAGE_TYPES.includes(watermarkFile.type)) {
        return NextResponse.json({ error: "Watermark must be a PNG, JPG, WEBP, or GIF image." }, { status: 400 });
      }
      if (watermarkFile.size < 1 || watermarkFile.size > MAX_WATERMARK_SIZE) {
        return NextResponse.json({ error: "Watermark image must be smaller than 5MB." }, { status: 413 });
      }
      watermarkBytes = Buffer.from(await watermarkFile.arrayBuffer());
      watermarkMode = "CUSTOM";
      watermarkFileName = `${baseName(sanitizeUploadFileName(watermarkFile.name))}.png`;
    } else {
      const organization = await prisma.organization.findUnique({
        where: { id: auth.organizationId },
        select: { logo: true },
      });
      if (!organization?.logo) {
        return NextResponse.json(
          { error: "No organization logo is saved. Add one in Organization Profile or upload a custom watermark." },
          { status: 400 },
        );
      }
      watermarkBytes = await readPublicAsset(organization.logo);
    }

    const normalizedWatermark = await normalizeWatermarkPng(watermarkBytes);
    const watermarkMeta = await sharp(normalizedWatermark).metadata();
    const watermarkAspect = (watermarkMeta.width || 1) / (watermarkMeta.height || 1);
    const appliedWatermark = await applyOpacity(normalizedWatermark, opacity);
    const sourceBuffer = Buffer.from(await file.arrayBuffer());
    const sourceFileName = sanitizeUploadFileName(file.name || "upload.bin");
    const sourceMimeType = normalizedMimeType(file.type);
    const originalName = baseName(sourceFileName);
    let outputBuffer: Buffer;
    let outputFileName: string;
    let sourcePageCount: number | null = null;

    if (sourceMimeType === "application/pdf") {
      let pdfDoc: PDFDocument;
      try {
        pdfDoc = await PDFDocument.load(sourceBuffer, { ignoreEncryption: false });
      } catch {
        return NextResponse.json({ error: "This PDF is encrypted, damaged, or cannot be processed." }, { status: 400 });
      }
      const embeddedWatermark = await pdfDoc.embedPng(appliedWatermark);
      const pages = pdfDoc.getPages();
      sourcePageCount = pages.length;
      pages.forEach((page) => {
        const { width, height } = page.getSize();
        const placement = computePlacement(width, height, watermarkAspect, scale, position);
        page.drawImage(embeddedWatermark, {
          x: placement.left,
          y: height - placement.top - placement.height,
          width: placement.width,
          height: placement.height,
        });
      });
      outputBuffer = Buffer.from(await pdfDoc.save());
      outputFileName = `watermarked-${originalName}.pdf`;
    } else {
      const targetMeta = await sharp(sourceBuffer).metadata();
      const targetWidth = targetMeta.width || 1;
      const targetHeight = targetMeta.height || 1;
      const placement = computePlacement(targetWidth, targetHeight, watermarkAspect, scale, position);
      const resizedWatermark = await sharp(appliedWatermark)
        .resize(Math.max(1, Math.round(placement.width)), Math.max(1, Math.round(placement.height)))
        .toBuffer();
      outputBuffer = await sharp(sourceBuffer)
        .composite([{
          input: resizedWatermark,
          left: Math.max(0, Math.round(placement.left)),
          top: Math.max(0, Math.round(placement.top)),
        }])
        .toBuffer();
      const extension = (sourceMimeType.split("/")[1] || "png").replace("jpeg", "jpg");
      outputFileName = `watermarked-${originalName}.${extension}`;
    }

    const storage = getObjectStorage();
    const sourceObject = await storage.putObject({
        key: createStorageObjectKey({
          organizationId: auth.organizationId,
          userId: auth.userId,
          scope: "watermark-source",
          contentType: sourceMimeType,
          originalName: sourceFileName,
        }),
        body: sourceBuffer,
        contentType: sourceMimeType,
        visibility: "private",
        metadata: { purpose: "watermark-source" },
      });
    storedObjects.push(sourceObject);
    const watermarkObject = await storage.putObject({
        key: createStorageObjectKey({
          organizationId: auth.organizationId,
          userId: auth.userId,
          scope: "watermark-logo",
          contentType: "image/png",
          originalName: watermarkFileName,
        }),
        body: normalizedWatermark,
        contentType: "image/png",
        visibility: "private",
        metadata: { purpose: "watermark-logo", mode: watermarkMode },
      });
    storedObjects.push(watermarkObject);
    const outputObject = await storage.putObject({
        key: createStorageObjectKey({
          organizationId: auth.organizationId,
          userId: auth.userId,
          scope: "watermark-output",
          contentType: sourceMimeType,
          originalName: outputFileName,
        }),
        body: outputBuffer,
        contentType: sourceMimeType,
        visibility: "private",
        metadata: { purpose: "watermark-output" },
      });
    storedObjects.push(outputObject);

    const creator = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { id: true },
    });
    const job = await prisma.watermarkJob.create({
      data: {
        organization: { connect: { id: auth.organizationId } },
        ...(creator ? { createdBy: { connect: { id: creator.id } } } : {}),
        sourceFileName,
        sourceMimeType,
        sourceSizeBytes: sourceBuffer.length,
        sourcePageCount,
        sourceStorageProvider: sourceObject.provider,
        sourceStorageBucket: sourceObject.bucket,
        sourceStorageKey: sourceObject.key,
        watermarkMode,
        watermarkFileName,
        watermarkMimeType: "image/png",
        watermarkSizeBytes: normalizedWatermark.length,
        watermarkStorageProvider: watermarkObject.provider,
        watermarkStorageBucket: watermarkObject.bucket,
        watermarkStorageKey: watermarkObject.key,
        outputFileName,
        outputMimeType: sourceMimeType,
        outputSizeBytes: outputBuffer.length,
        outputStorageProvider: outputObject.provider,
        outputStorageBucket: outputObject.bucket,
        outputStorageKey: outputObject.key,
        position,
        opacity,
        scale,
        status: "COMPLETED",
      },
    });
    return NextResponse.json({ job: serializeWatermarkJob(job) }, { status: 201 });
  } catch (error) {
    if (storedObjects.length) {
      const storage = getObjectStorage();
      await Promise.allSettled(storedObjects.map((object) => storage.deleteObject(object)));
    }
    if (error instanceof Response) return error;
    console.error("Watermark processing error:", error);
    return NextResponse.json({ error: "Failed to apply and save the watermark." }, { status: 500 });
  }
}
