import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import {
    getSlidePreviewPdfStream,
    readSlidePreviewMetadata,
} from "@/lib/slides-preview-store";

export const dynamic = "force-dynamic";

function contentDisposition(filename: string, download: boolean) {
    const disposition = download ? "attachment" : "inline";
    return `${disposition}; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        await enforceToolAccess("pdf-to-pdf");

        const metadata = await readSlidePreviewMetadata(params.id);
        const { stream, byteLength } = await getSlidePreviewPdfStream(params.id);
        const download = request.nextUrl.searchParams.get("download") === "1";
        const filename = metadata?.filename || "nexora-slides.pdf";

        const headers = new Headers();
        headers.set("Content-Type", "application/pdf");
        headers.set("Content-Disposition", contentDisposition(filename, download));
        headers.set("Cache-Control", "no-store");
        headers.set("Content-Length", String(byteLength));

        return new NextResponse(stream, { status: 200, headers });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[slides-preview] Failed to load preview:", error);
        return NextResponse.json({ error: "Preview not found." }, { status: 404 });
    }
}
