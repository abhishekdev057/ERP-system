import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { detectOmrLayout } from "@/lib/omr-layout-detect";
import { detectSheetCorners } from "@/lib/omr-align";
import { DEFAULT_TEMPLATE_CORNERS } from "@/lib/omr-template";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function clean(value: unknown, limit = 120) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function buildFallbackDraft() {
  return {
    corners: DEFAULT_TEMPLATE_CORNERS,
    rollNumberRegion: {
      roi: { x1: 0.05, y1: 0.1, x2: 0.4, y2: 0.4 },
      digits: 10,
      rowValues: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
    },
    testIdRegion: null,
    textFields: [{ key: "name", label: "Student name", roi: { x1: 0.45, y1: 0.1, x2: 0.95, y2: 0.15 } }],
    answersRegion: {
      roi: { x1: 0.05, y1: 0.45, x2: 0.95, y2: 0.95 },
      totalQuestions: 100,
      columns: 4,
      options: ["A", "B", "C", "D"],
      blockSize: 5,
    },
  };
}

export async function GET() {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const templates = await prisma.omrTemplate.findMany({
      where: { organizationId: auth.organizationId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        status: true,
        sampleImageUrl: true,
        canvasWidth: true,
        canvasHeight: true,
        updatedAt: true,
      },
    });
    return NextResponse.json({ templates });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/operations/omr/templates error:", error);
    return NextResponse.json({ error: "Could not load OMR templates." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });

    const formData = await request.formData();
    const name = clean(formData.get("name"), 100) || "New OMR template";
    const file = formData.get("file");
    if (!(file instanceof File) || !IMAGE_MIME_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Upload a JPG, PNG, or WEBP sample sheet." }, { status: 400 });
    }
    if (file.size < 1 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Sample sheet must be smaller than 25MB." }, { status: 413 });
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const normalized = await sharp(rawBuffer).rotate().png().toBuffer();
    const meta = await sharp(normalized).metadata();
    const canvasWidth = meta.width || 0;
    const canvasHeight = meta.height || 0;
    if (!canvasWidth || !canvasHeight) {
      return NextResponse.json({ error: "Could not read the uploaded image." }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "omr-templates");
    await mkdir(uploadDir, { recursive: true });
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}.png`;
    await writeFile(path.join(uploadDir, fileName), normalized);
    const sampleImageUrl = `/uploads/omr-templates/${fileName}`;

    const draft = (await detectOmrLayout(normalized)) || buildFallbackDraft();

    // The template's `corners` are the reference every future submission
    // gets warped onto -- they must be the exact measured position of the
    // registration marks in THIS sample image, not an AI guess or a
    // generic default, or every later submission (aligned precisely via
    // the same local detector) will be systematically misaligned against
    // an inaccurate target. Always prefer a fresh local detection here.
    const sampleCorners = await detectSheetCorners(normalized);
    if (sampleCorners.corners) {
      draft.corners = sampleCorners.corners;
    } else {
      console.error(
        `[omr-templates] Could not locally detect corner markers on the calibration sample; falling back to AI-drafted/default corners: ${sampleCorners.error}`,
      );
    }

    const template = await prisma.omrTemplate.create({
      data: {
        organizationId: auth.organizationId,
        name,
        status: "DRAFT",
        sampleImageUrl,
        canvasWidth,
        canvasHeight,
        corners: draft.corners,
        rollNumberRegion: draft.rollNumberRegion,
        testIdRegion: draft.testIdRegion ?? Prisma.JsonNull,
        textFields: draft.textFields,
        answersRegion: draft.answersRegion,
        createdById: auth.userId,
      },
    });
    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("POST /api/operations/omr/templates error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create OMR template." },
      { status: 500 },
    );
  }
}
