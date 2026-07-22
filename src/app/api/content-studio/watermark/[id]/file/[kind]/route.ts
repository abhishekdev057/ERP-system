import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { getObjectStorage } from "@/lib/storage";
import { localPrivateFileResponse } from "@/lib/storage/local-file-response";
import {
  watermarkFileRef,
  watermarkJobFile,
  type WatermarkFileKind,
} from "@/lib/watermark-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FILE_KINDS = new Set<WatermarkFileKind>(["source", "watermark", "output"]);

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string; kind: string } },
) {
  try {
    const auth = await enforceToolAccess("watermark");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "No organization assigned." }, { status: 400 });
    }
    if (!FILE_KINDS.has(params.kind as WatermarkFileKind)) {
      return NextResponse.json({ error: "Unknown Watermark Studio file." }, { status: 404 });
    }
    const job = await prisma.watermarkJob.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
    });
    if (!job) return NextResponse.json({ error: "Watermark job was not found." }, { status: 404 });

    const kind = params.kind as WatermarkFileKind;
    const file = watermarkJobFile(job, kind);
    const download = request.nextUrl.searchParams.get("download") === "1";
    const disposition = download ? "attachment" : "inline";
    if (file.provider === "s3") {
      const url = await getObjectStorage().createPresignedDownload(
        watermarkFileRef(job, kind),
        900,
        { disposition, fileName: file.fileName, contentType: file.mimeType },
      );
      if (!url) throw new Error("A temporary Watermark Studio URL could not be created.");
      return NextResponse.redirect(url);
    }
    return localPrivateFileResponse({
      request,
      storageKey: file.key,
      fileName: file.fileName,
      contentType: file.mimeType,
      disposition,
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Watermark file read error:", error);
    return NextResponse.json({ error: "Could not open this Watermark Studio file." }, { status: 500 });
  }
}
