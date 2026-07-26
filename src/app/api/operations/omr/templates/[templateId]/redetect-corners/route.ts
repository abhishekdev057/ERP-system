import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { detectSheetCorners } from "@/lib/omr-align";

export const dynamic = "force-dynamic";

/**
 * Re-runs local corner detection against a template's already-uploaded
 * calibration sample and updates its stored `corners`. Lets an admin fix
 * an existing template whose corners were set inaccurately (an old AI
 * draft, a generic default, or imprecise manual dragging) without
 * re-uploading anything or hand-adjusting the corner dots.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: { templateId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const template = await prisma.omrTemplate.findFirst({
      where: { id: params.templateId, organizationId: auth.organizationId },
      select: { id: true, sampleImageUrl: true },
    });
    if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });

    const relativePath = template.sampleImageUrl.replace(/^\/+/, "");
    const publicRoot = path.resolve(process.cwd(), "public");
    const filePath = path.resolve(publicRoot, relativePath);
    if (!filePath.startsWith(`${publicRoot}${path.sep}`)) {
      return NextResponse.json({ error: "Invalid sample image path." }, { status: 400 });
    }

    const imageBuffer = await readFile(filePath).catch(() => null);
    if (!imageBuffer) {
      return NextResponse.json({ error: "Could not read the template's sample image." }, { status: 404 });
    }

    const detection = await detectSheetCorners(imageBuffer);
    if (!detection.corners) {
      return NextResponse.json(
        { error: `Could not detect the sheet's corner markers: ${detection.error}` },
        { status: 422 },
      );
    }

    const updated = await prisma.omrTemplate.update({
      where: { id: template.id },
      data: { corners: detection.corners },
    });
    return NextResponse.json({ template: updated, confidence: detection.confidence });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error(`POST /api/operations/omr/templates/${params.templateId}/redetect-corners error:`, error);
    return NextResponse.json({ error: "Could not re-detect corners." }, { status: 500 });
  }
}
