import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import {
    readOrganizationAssetContent,
    resolveOrganizationAssetLocalFile,
} from "@/lib/organization-assets";
import { requestedRange } from "@/lib/storage/local-file-response";

export const dynamic = "force-dynamic";

export async function GET(
    request: Request,
    { params }: { params: { assetKey: string } }
) {
    try {
        const auth = await requireSession();

        // Fast path: stream local-file-backed assets (org logo, student
        // photos, member avatars, books, generated media) directly from
        // disk with Range support instead of buffering the whole file in
        // memory. This matters most for large generated videos, which
        // otherwise crawl to a near-standstill under the buffer-everything
        // approach below.
        const localFile = await resolveOrganizationAssetLocalFile(params.assetKey, auth);
        if (localFile) {
            const fileStat = await stat(localFile.filePath).catch(() => null);
            if (fileStat) {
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
                const headers = new Headers({
                    "Accept-Ranges": "bytes",
                    "Cache-Control": "private, no-store",
                    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(localFile.fileName)}`,
                    "Content-Type": localFile.mimeType,
                    "Content-Length": String(end - start + 1),
                });
                if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);

                return new NextResponse(
                    Readable.toWeb(
                        createReadStream(localFile.filePath, { start, end })
                    ) as ReadableStream,
                    { status: range ? 206 : 200, headers }
                );
            }
        }

        const asset = await readOrganizationAssetContent(params.assetKey, auth);
        if (!asset) {
            return NextResponse.json({ error: "Asset not found." }, { status: 404 });
        }

        const headers = new Headers({
            "Content-Type": asset.mimeType,
            "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(asset.fileName)}`,
            "Content-Length": String(asset.buffer.byteLength),
            "Cache-Control": "private, no-store",
        });
        return new NextResponse(new Uint8Array(asset.buffer), { status: 200, headers });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[assets] Failed to materialize asset:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to load asset." },
            { status: 500 }
        );
    }
}
