import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  readWatermarkJobFile,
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
    const bytes = await readWatermarkJobFile(job, kind);
    const download = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        "Content-Length": String(bytes.length),
        "Content-Type": file.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Watermark file read error:", error);
    return NextResponse.json({ error: "Could not open this Watermark Studio file." }, { status: 500 });
  }
}
