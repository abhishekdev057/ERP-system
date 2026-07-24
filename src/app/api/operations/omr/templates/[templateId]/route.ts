import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  normalizeAnswerGridRegion,
  normalizeDigitGridRegion,
  normalizeTemplateCorners,
  normalizeTextFields,
} from "@/lib/omr-template";

function clean(value: unknown, limit = 120) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { templateId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const template = await prisma.omrTemplate.findFirst({
      where: { id: params.templateId, organizationId: auth.organizationId },
    });
    if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });
    return NextResponse.json({ template });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/operations/omr/templates/[templateId] error:", error);
    return NextResponse.json({ error: "Could not load the template." }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { templateId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const existing = await prisma.omrTemplate.findFirst({
      where: { id: params.templateId, organizationId: auth.organizationId },
    });
    if (!existing) return NextResponse.json({ error: "Template not found." }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string") {
      const name = clean(body.name, 100);
      if (!name) return NextResponse.json({ error: "Template name is required." }, { status: 400 });
      data.name = name;
    }

    if (body.corners !== undefined) {
      const corners = normalizeTemplateCorners(body.corners);
      if (!corners) return NextResponse.json({ error: "Invalid corner points." }, { status: 400 });
      data.corners = corners;
    }

    if (body.rollNumberRegion !== undefined) {
      const region = normalizeDigitGridRegion(body.rollNumberRegion);
      if (!region) return NextResponse.json({ error: "Invalid roll number region." }, { status: 400 });
      data.rollNumberRegion = region;
    }

    if (body.testIdRegion !== undefined) {
      if (body.testIdRegion === null) {
        data.testIdRegion = Prisma.JsonNull;
      } else {
        const region = normalizeDigitGridRegion(body.testIdRegion);
        if (!region) return NextResponse.json({ error: "Invalid test ID region." }, { status: 400 });
        data.testIdRegion = region;
      }
    }

    if (body.answersRegion !== undefined) {
      const region = normalizeAnswerGridRegion(body.answersRegion);
      if (!region) return NextResponse.json({ error: "Invalid answers region." }, { status: 400 });
      data.answersRegion = region;
    }

    if (body.textFields !== undefined) {
      data.textFields = normalizeTextFields(body.textFields);
    }

    if (body.status === "READY" || body.status === "DRAFT") {
      data.status = body.status;
    }

    const template = await prisma.omrTemplate.update({
      where: { id: existing.id },
      data,
    });
    return NextResponse.json({ template });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("PATCH /api/operations/omr/templates/[templateId] error:", error);
    return NextResponse.json({ error: "Could not update the template." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { templateId: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    const existing = await prisma.omrTemplate.findFirst({
      where: { id: params.templateId, organizationId: auth.organizationId },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: "Template not found." }, { status: 404 });
    await prisma.omrTemplate.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("DELETE /api/operations/omr/templates/[templateId] error:", error);
    return NextResponse.json({ error: "Could not delete the template." }, { status: 500 });
  }
}
