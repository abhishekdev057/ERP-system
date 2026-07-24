import "server-only";

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { storageConfig } from "@/lib/storage/config";
import { normalizeObjectKey } from "@/lib/storage/keys";

type LocalFileResponseInput = {
  request: Request;
  storageKey: string;
  fileName: string;
  contentType: string;
  disposition?: "attachment" | "inline";
};

export function requestedRange(value: string | null, size: number) {
  const match = value?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  let end = match[2] && match[1] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= size) {
    return { invalid: true as const, start: 0, end: 0 };
  }
  end = Math.min(end, size - 1);
  return { invalid: false as const, start, end };
}

function privateStoragePath(storageKey: string) {
  return path.join(storageConfig.local.privateRoot, ...normalizeObjectKey(storageKey).split("/"));
}

function accelRedirect(storageKey: string) {
  const prefix = String(process.env.LOCAL_PRIVATE_STORAGE_ACCEL_PREFIX || "")
    .trim()
    .replace(/\/+$/, "");
  return prefix ? `${prefix}/${normalizeObjectKey(storageKey)}` : null;
}

export async function localPrivateFileResponse({
  request,
  storageKey,
  fileName,
  contentType,
  disposition = "attachment",
}: LocalFileResponseInput) {
  const filePath = privateStoragePath(storageKey);
  const fileStat = await stat(filePath);
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    "Content-Type": contentType || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });

  const internalUrl = accelRedirect(storageKey);
  if (internalUrl) {
    headers.set("X-Accel-Redirect", internalUrl);
    headers.set("X-Accel-Buffering", "no");
    return new NextResponse(null, { headers });
  }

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
  headers.set("Content-Length", String(end - start + 1));
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);

  return new NextResponse(
    Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream,
    { status: range ? 206 : 200, headers },
  );
}
