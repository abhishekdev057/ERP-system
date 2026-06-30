import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import {
    listOrganizationAssets,
    type OrganizationAssetKind,
    type OrganizationAssetSource,
} from "@/lib/organization-assets";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const auth = await requireSession();
        const search = String(request.nextUrl.searchParams.get("search") || "").trim().toLowerCase();
        const source = String(request.nextUrl.searchParams.get("source") || "all").trim();
        const kind = String(request.nextUrl.searchParams.get("kind") || "all").trim();
        const extension = String(request.nextUrl.searchParams.get("extension") || "all").trim().toLowerCase();
        const shareableOnly = request.nextUrl.searchParams.get("shareable") === "true";

        const allAssets = await listOrganizationAssets(auth);
        const assets = allAssets.filter((asset) => {
            if (source !== "all" && asset.source !== (source as OrganizationAssetSource)) return false;
            if (kind !== "all" && asset.kind !== (kind as OrganizationAssetKind)) return false;
            if (extension !== "all" && asset.extension !== extension) return false;
            if (shareableOnly && !asset.shareable) return false;
            if (search) {
                const haystack = `${asset.name} ${asset.description || ""} ${asset.source} ${asset.extension}`.toLowerCase();
                if (!haystack.includes(search)) return false;
            }
            return true;
        });

        const counts = allAssets.reduce(
            (accumulator, asset) => {
                accumulator.total += 1;
                accumulator.bySource[asset.source] = (accumulator.bySource[asset.source] || 0) + 1;
                accumulator.byExtension[asset.extension] = (accumulator.byExtension[asset.extension] || 0) + 1;
                return accumulator;
            },
            {
                total: 0,
                bySource: {} as Record<string, number>,
                byExtension: {} as Record<string, number>,
            }
        );

        return NextResponse.json({ assets, counts });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[assets] Failed to list organization assets:", error);
        return NextResponse.json({ error: "Failed to load organization assets." }, { status: 500 });
    }
}
