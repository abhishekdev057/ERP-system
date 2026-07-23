import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { enforceToolAccess } from "@/lib/api-auth";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { createStorageObjectKey, getObjectStorage, requirePublicObjectUrl } from "@/lib/storage";
import { readOrganizationAssetContent } from "@/lib/organization-assets";

export const dynamic = "force-dynamic";

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function invalidateMembersCache(organizationId: string) {
    (globalThis as typeof globalThis & { __membersApiCache?: Map<string, unknown> }).__membersApiCache?.delete(organizationId);
}

async function getScopedMember(id: string, organizationId: string) {
    return prisma.user.findFirst({ where: { id, organizationId }, select: { id: true, organizationId: true } });
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await enforceToolAccess("members");
        if (!auth.organizationId) return NextResponse.json({ error: "Organization access required." }, { status: 403 });
        const member = await getScopedMember(params.id, auth.organizationId);
        if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });
        const formData = await request.formData();
        const file = formData.get("file");
        const assetKey = String(formData.get("assetKey") || "").trim();
        const libraryAsset = assetKey
            ? await readOrganizationAssetContent(assetKey, { userId: auth.userId, organizationId: auth.organizationId, role: auth.role })
            : null;
        if (assetKey && !libraryAsset) return NextResponse.json({ error: "The selected institute asset is unavailable." }, { status: 404 });
        if (!(file instanceof File) && !libraryAsset) return NextResponse.json({ error: "Choose a staff photo." }, { status: 400 });
        const mimeType = file instanceof File ? file.type : libraryAsset!.mimeType;
        const originalName = file instanceof File ? file.name : libraryAsset!.fileName;
        const input = file instanceof File ? Buffer.from(await file.arrayBuffer()) : libraryAsset!.buffer;
        if (!ALLOWED_IMAGE_TYPES.has(mimeType)) return NextResponse.json({ error: "Use a PNG, JPEG, WebP, or GIF image." }, { status: 400 });
        if (input.length > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Keep the staff photo under 8MB." }, { status: 413 });

        const body = await sharp(input)
            .rotate()
            .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 86, effort: 4 })
            .toBuffer();
        const object = await getObjectStorage().putObject({
            key: createStorageObjectKey({
                organizationId: auth.organizationId,
                userId: auth.userId,
                scope: `members/${member.id}/photo`,
                contentType: "image/webp",
                originalName,
            }),
            body,
            contentType: "image/webp",
            visibility: "public",
            metadata: { "nexora-member-id": member.id, "nexora-member-asset-kind": "photo" },
        });
        const image = requirePublicObjectUrl(object);
        const updated = await prisma.user.update({
            where: { id: member.id },
            data: { image },
            select: { id: true, name: true, email: true, image: true, role: true, designation: true, staffRole: true, bio: true, location: true, salaryMonthly: true, dateOfJoining: true, allowedTools: true, onboardingDone: true, createdAt: true, updatedAt: true },
        });
        invalidateMembersCache(auth.organizationId);
        void scheduleKnowledgeIndexRefresh(auth.organizationId).catch((error) => console.error("Member photo knowledge refresh failed:", error));
        return NextResponse.json({ member: updated });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("POST /api/members/[id]/assets error:", error);
        return NextResponse.json({ error: "Failed to upload staff photo." }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await enforceToolAccess("members");
        if (!auth.organizationId) return NextResponse.json({ error: "Organization access required." }, { status: 403 });
        const member = await getScopedMember(params.id, auth.organizationId);
        if (!member) return NextResponse.json({ error: "Member not found." }, { status: 404 });
        const updated = await prisma.user.update({
            where: { id: member.id },
            data: { image: null },
            select: { id: true, name: true, email: true, image: true, role: true, designation: true, staffRole: true, bio: true, location: true, salaryMonthly: true, dateOfJoining: true, allowedTools: true, onboardingDone: true, createdAt: true, updatedAt: true },
        });
        invalidateMembersCache(auth.organizationId);
        void scheduleKnowledgeIndexRefresh(auth.organizationId).catch((error) => console.error("Member photo knowledge refresh failed:", error));
        return NextResponse.json({ member: updated });
    } catch (error) {
        if (error instanceof Response) return error;
        return NextResponse.json({ error: "Failed to remove staff photo." }, { status: 500 });
    }
}
