import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { uploadYouTubeVideo, YouTubeError } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("youtube");
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const privacy = String(body.privacyStatus || "private");
        const result = await uploadYouTubeVideo({
            userId: auth.userId,
            organizationId: auth.organizationId,
            role: auth.role,
            assetKey: String(body.assetKey || "").trim(),
            title: String(body.title || "").trim(),
            description: String(body.description || "").trim(),
            privacyStatus: privacy === "public" || privacy === "unlisted" ? privacy : "private",
        });
        return NextResponse.json({ result });
    } catch (error) {
        if (error instanceof Response) return error;
        const youtubeError = error as YouTubeError;
        console.error("Failed to upload YouTube video:", error);
        return NextResponse.json(
            {
                error: youtubeError?.message || "Failed to upload YouTube video.",
                code: youtubeError?.code || "youtube_upload_failed",
            },
            { status: youtubeError?.status || 500 }
        );
    }
}
