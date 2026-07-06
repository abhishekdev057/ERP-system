import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import {
    createStorageObjectKey,
    getObjectStorage,
    requirePublicObjectUrl,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_SIZE = 500 * 1024 * 1024; // 500MB, enough for an APK/IPA/installer

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await requireAdmin();

        const existing = await prisma.appRequest.findUnique({ where: { id: params.id } });
        if (!existing) {
            return NextResponse.json({ error: "Request not found" }, { status: 404 });
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;
        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }
        if (file.size > MAX_SIZE) {
            return NextResponse.json({ error: "File too large. Maximum 500MB." }, { status: 413 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const object = await getObjectStorage().putObject({
            key: createStorageObjectKey({
                organizationId: existing.organizationId,
                userId: auth.userId,
                scope: "app-builds",
                contentType: file.type || "application/octet-stream",
                originalName: file.name,
            }),
            body: buffer,
            contentType: file.type || "application/octet-stream",
            visibility: "public",
            metadata: {
                "nexora-app-request-id": existing.id,
                "nexora-tool-id": existing.toolId,
            },
        });
        const downloadUrl = requirePublicObjectUrl(object);

        const updated = await prisma.appRequest.update({
            where: { id: existing.id },
            data: {
                downloadUrl,
                status: existing.status === "REQUESTED" || existing.status === "IN_PROGRESS" ? "DELIVERED" : existing.status,
                deliveredAt: new Date(),
            },
        });

        return NextResponse.json({ request: updated });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/admin/app-requests/:id/upload] POST failed:", error);
        return NextResponse.json({ error: "Failed to upload build" }, { status: 500 });
    }
}
