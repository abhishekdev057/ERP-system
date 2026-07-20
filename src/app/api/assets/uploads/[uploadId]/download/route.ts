import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  localStoredObjectPath,
  storageRefFromAsset,
  uploadReadWhere,
} from "@/lib/resumable-uploads";
import { getObjectStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function requestedRange(value: string | null, size: number) {
  const match = value?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;
  if (!match[1] && !match[2]) return null;
  let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  let end = match[2] && match[1] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= size) {
    return { invalid: true as const, start: 0, end: 0 };
  }
  end = Math.min(end, size - 1);
  return { invalid: false as const, start, end };
}

export async function GET(request: NextRequest, { params }: { params: { uploadId: string } }) {
  try {
    const auth = await enforceToolAccess("documents-media");
    const asset = await prisma.storedAsset.findFirst({
      where: { ...uploadReadWhere(auth, params.uploadId), status: "COMPLETE" },
    });
    if (!asset) return NextResponse.json({ error: "File not found." }, { status: 404 });

    if (asset.storageProvider === "s3") {
      const downloadUrl = await getObjectStorage().createPresignedDownload(
        storageRefFromAsset(asset),
        900,
        {
          fileName: asset.fileName,
          contentType: asset.mimeType || "application/octet-stream",
          disposition: "attachment",
        },
      );
      if (!downloadUrl) throw new Error("A download URL could not be created.");
      return NextResponse.redirect(downloadUrl);
    }

    const filePath = localStoredObjectPath(asset.storageKey);
    const fileStat = await stat(filePath);
    const size = fileStat.size;
    const range = requestedRange(request.headers.get("range"), size);
    if (range?.invalid) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}` },
      });
    }

    const start = range?.start ?? 0;
    const end = range?.end ?? size - 1;
    const length = end - start + 1;
    const stream = createReadStream(filePath, { start, end });
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(asset.fileName)}`,
      "Content-Length": String(length),
      "Content-Type": asset.mimeType || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);

    return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
      status: range ? 206 : 200,
      headers,
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[asset-download] Failed to stream file:", error);
    return NextResponse.json({ error: "Could not download this file." }, { status: 500 });
  }
}
