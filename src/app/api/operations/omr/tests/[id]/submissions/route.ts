import { PDFDocument } from "pdf-lib";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { createStorageObjectKey, getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_PDF_BYTES = 50 * 1024 * 1024;
const MAX_PAGES = 500;

function clean(value: unknown, limit = 240) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await enforceToolAccess("omr-evaluation");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    }
    const test = await prisma.omrTest.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
      select: { id: true },
    });
    if (!test) return NextResponse.json({ error: "OMR workflow was not found." }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.type !== "application/pdf") {
      return NextResponse.json({ error: "Upload a valid PDF file." }, { status: 400 });
    }
    if (file.size < 1 || file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "OMR PDF must be smaller than 50MB." }, { status: 413 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let pageCount = 0;
    try {
      const pdf = await PDFDocument.load(buffer, { ignoreEncryption: false });
      pageCount = pdf.getPageCount();
    } catch {
      return NextResponse.json(
        { error: "This PDF is encrypted, damaged, or cannot be parsed." },
        { status: 400 },
      );
    }
    if (!pageCount || pageCount > MAX_PAGES) {
      return NextResponse.json(
        { error: `PDF must contain between 1 and ${MAX_PAGES} pages.` },
        { status: 400 },
      );
    }

    const stored = await getObjectStorage().putObject({
      key: createStorageObjectKey({
        organizationId: auth.organizationId,
        userId: auth.userId,
        scope: `omr-${test.id}`,
        contentType: "application/pdf",
        originalName: file.name,
      }),
      body: buffer,
      contentType: "application/pdf",
      visibility: "private",
      metadata: { testId: test.id, organizationId: auth.organizationId },
    });
    const submission = await prisma.omrSubmission.create({
      data: {
        organizationId: auth.organizationId,
        testId: test.id,
        sourceFileName: clean(file.name) || "omr-sheets.pdf",
        mimeType: "application/pdf",
        storageProvider: stored.provider,
        storageBucket: stored.bucket,
        storageKey: stored.key,
        pageCount,
        sizeBytes: file.size,
        status: "UPLOADED",
        extractedSheets: [],
      },
    });
    return NextResponse.json({ submission }, { status: 201 });
  } catch (error: any) {
    if (error instanceof Response) return error;
    console.error("OMR PDF upload error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to upload OMR PDF." },
      { status: 500 },
    );
  }
}
