import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { readOrganizationAssetContent } from "@/lib/organization-assets";

export const dynamic = "force-dynamic";

export async function GET(
    _request: Request,
    { params }: { params: { assetKey: string } }
) {
    try {
        const auth = await requireSession();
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
