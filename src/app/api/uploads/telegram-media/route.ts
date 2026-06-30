import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import {
    createStorageObjectKey,
    getObjectStorage,
    requirePublicObjectUrl,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = [
    "image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif",
    "video/mp4", "video/quicktime", "video/webm",
];
const MAX_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("media-studio");

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
            return NextResponse.json(
                { error: "Unsupported file type. Use JPEG, PNG, GIF, WEBP, MP4, or MOV." },
                { status: 400 }
            );
        }

        if (file.size > MAX_SIZE) {
            return NextResponse.json({ error: "File too large. Maximum 50 MB." }, { status: 413 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const object = await getObjectStorage().putObject({
            key: createStorageObjectKey({
                organizationId: auth.organizationId,
                userId: auth.userId,
                scope: "telegram-media",
                contentType: file.type,
                originalName: file.name,
            }),
            body: buffer,
            contentType: file.type,
            visibility: "public",
            metadata: {
                "nexora-user-id": auth.userId,
                "nexora-org-id": auth.organizationId || "",
                "nexora-scope": "telegram-media",
            },
        });

        const url = requirePublicObjectUrl(object);

        return NextResponse.json({ success: true, url, object });
    } catch (error) {
        if (error instanceof NextResponse) throw error;
        console.error("Telegram media upload error:", error);
        return NextResponse.json({ error: "Failed to upload file." }, { status: 500 });
    }
}
