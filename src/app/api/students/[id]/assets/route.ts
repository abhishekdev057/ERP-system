import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { enforceToolAccess } from "@/lib/api-auth";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import {
    createStorageObjectKey,
    getObjectStorage,
    requirePublicObjectUrl,
    type StorageObjectRef,
} from "@/lib/storage";
import { readOrganizationAssetContent } from "@/lib/organization-assets";

export const dynamic = "force-dynamic";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const ID_PROOF_TYPES = [...IMAGE_TYPES, "application/pdf"];
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_GALLERY_FILES = 12;

async function prepareStudentAsset(original: Buffer, mimeType: string, kind: string) {
    if (mimeType === "application/pdf" || mimeType === "image/gif") {
        return { body: original, contentType: mimeType };
    }
    const dimension = kind === "idProof" ? 3200 : 2400;
    const body = await sharp(original)
        .rotate()
        .resize({
            width: dimension,
            height: dimension,
            fit: "inside",
            withoutEnlargement: true,
        })
        .webp({ quality: kind === "idProof" ? 90 : 86, effort: 4 })
        .toBuffer();
    return { body, contentType: "image/webp" };
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    const storedObjects: StorageObjectRef[] = [];
    try {
        const auth = await enforceToolAccess("students");
        const student = await prisma.student.findUnique({
            where: { id: params.id },
            select: {
                id: true,
                organizationId: true,
                galleryImageUrls: true,
            },
        });

        if (!student || student.organizationId !== auth.organizationId) {
            return NextResponse.json({ error: "Student not found" }, { status: 404 });
        }

        const formData = await request.formData();
        const kind = String(formData.get("kind") || "gallery");
        const files = formData.getAll("files").filter((item): item is File => item instanceof File);
        const assetKey = String(formData.get("assetKey") || "").trim();

        if (!["photo", "idProof", "gallery"].includes(kind)) {
            return NextResponse.json({ error: "Unknown student upload type." }, { status: 400 });
        }

        const libraryAsset = assetKey
            ? await readOrganizationAssetContent(assetKey, {
                userId: auth.userId,
                organizationId: auth.organizationId,
                role: auth.role,
            })
            : null;
        if (assetKey && !libraryAsset) {
            return NextResponse.json({ error: "The selected institute asset is unavailable." }, { status: 404 });
        }
        const incoming = [
            ...await Promise.all(files.map(async (file) => ({
                body: Buffer.from(await file.arrayBuffer()),
                fileName: file.name,
                mimeType: file.type,
            }))),
            ...(libraryAsset ? [{ body: libraryAsset.buffer, fileName: libraryAsset.fileName, mimeType: libraryAsset.mimeType }] : []),
        ];

        const allowMultiple = kind === "gallery";
        if (!incoming.length) {
            return NextResponse.json({ error: "Choose a file or institute library asset." }, { status: 400 });
        }
        if (!allowMultiple && incoming.length > 1) {
            return NextResponse.json({ error: "Only one file is allowed for this upload type." }, { status: 400 });
        }
        if (allowMultiple && incoming.length > MAX_GALLERY_FILES) {
            return NextResponse.json(
                { error: `Upload up to ${MAX_GALLERY_FILES} gallery images at a time.` },
                { status: 400 },
            );
        }

        const allowedTypes = kind === "idProof" ? ID_PROOF_TYPES : IMAGE_TYPES;
        for (const item of incoming) {
            if (!allowedTypes.includes(item.mimeType)) {
                return NextResponse.json({ error: "Invalid file type for this upload." }, { status: 400 });
            }
            if (item.body.length > MAX_FILE_BYTES) {
                return NextResponse.json({ error: "File is too large. Keep uploads under 8MB." }, { status: 413 });
            }
        }

        const storage = getObjectStorage();
        const uploadedUrls: string[] = [];
        for (const item of incoming) {
            const prepared = await prepareStudentAsset(item.body, item.mimeType, kind);
            const object = await storage.putObject({
                key: createStorageObjectKey({
                    organizationId: auth.organizationId,
                    userId: auth.userId,
                    scope: `students/${student.id}/${kind}`,
                    contentType: prepared.contentType,
                    originalName: item.fileName,
                }),
                body: prepared.body,
                contentType: prepared.contentType,
                visibility: "public",
                metadata: {
                    "nexora-student-id": student.id,
                    "nexora-student-asset-kind": kind,
                },
            });
            storedObjects.push(object);
            uploadedUrls.push(requirePublicObjectUrl(object));
        }

        const updated = await prisma.student.update({
            where: { id: student.id },
            data:
                kind === "photo"
                    ? { photoUrl: uploadedUrls[0] }
                    : kind === "idProof"
                        ? { idProofUrl: uploadedUrls[0] }
                        : {
                            galleryImageUrls: Array.from(
                                new Set([...(student.galleryImageUrls || []), ...uploadedUrls])
                            ),
                        },
            include: {
                assignedUser: { select: { id: true, name: true, image: true, designation: true } },
            },
        });

        void scheduleKnowledgeIndexRefresh(student.organizationId).catch((error) => {
            console.error("Student asset knowledge refresh failed:", error);
        });

        return NextResponse.json({
            success: true,
            kind,
            uploadedUrls,
            student: updated,
        });
    } catch (error) {
        if (storedObjects.length) {
            const storage = getObjectStorage();
            await Promise.allSettled(storedObjects.map((object) => storage.deleteObject(object)));
        }
        if (error instanceof Response) return error;
        console.error("POST /api/students/[id]/assets error:", error);
        return NextResponse.json({ error: "Failed to upload student asset." }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await enforceToolAccess("students");
        const student = await prisma.student.findFirst({
            where: { id: params.id, organizationId: auth.organizationId || "__unavailable__" },
            select: { id: true, organizationId: true, photoUrl: true, idProofUrl: true, galleryImageUrls: true },
        });
        if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const kind = String(body.kind || "");
        const assetUrl = String(body.assetUrl || "");
        if (!["photo", "idProof", "gallery"].includes(kind)) {
            return NextResponse.json({ error: "Unknown student asset type." }, { status: 400 });
        }
        if (kind === "gallery" && (!assetUrl || !student.galleryImageUrls.includes(assetUrl))) {
            return NextResponse.json({ error: "Gallery image not found." }, { status: 404 });
        }
        const updated = await prisma.student.update({
            where: { id: student.id },
            data: kind === "photo"
                ? { photoUrl: null }
                : kind === "idProof"
                    ? { idProofUrl: null }
                    : { galleryImageUrls: student.galleryImageUrls.filter((url) => url !== assetUrl) },
            include: { assignedUser: { select: { id: true, name: true, image: true, designation: true } } },
        });
        void scheduleKnowledgeIndexRefresh(student.organizationId).catch((error) => {
            console.error("Student asset removal knowledge refresh failed:", error);
        });
        return NextResponse.json({ success: true, student: updated });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("DELETE /api/students/[id]/assets error:", error);
        return NextResponse.json({ error: "Failed to remove student asset." }, { status: 500 });
    }
}
