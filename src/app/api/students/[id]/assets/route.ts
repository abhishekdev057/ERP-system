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

export const dynamic = "force-dynamic";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const ID_PROOF_TYPES = [...IMAGE_TYPES, "application/pdf"];
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_GALLERY_FILES = 12;

async function prepareStudentAsset(file: File, kind: string) {
    const original = Buffer.from(await file.arrayBuffer());
    if (file.type === "application/pdf" || file.type === "image/gif") {
        return { body: original, contentType: file.type };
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

        if (!["photo", "idProof", "gallery"].includes(kind)) {
            return NextResponse.json({ error: "Unknown student upload type." }, { status: 400 });
        }

        if (!files.length) {
            return NextResponse.json({ error: "At least one file is required." }, { status: 400 });
        }

        const allowMultiple = kind === "gallery";
        if (!allowMultiple && files.length > 1) {
            return NextResponse.json({ error: "Only one file is allowed for this upload type." }, { status: 400 });
        }
        if (allowMultiple && files.length > MAX_GALLERY_FILES) {
            return NextResponse.json(
                { error: `Upload up to ${MAX_GALLERY_FILES} gallery images at a time.` },
                { status: 400 },
            );
        }

        const allowedTypes = kind === "idProof" ? ID_PROOF_TYPES : IMAGE_TYPES;
        for (const file of files) {
            if (!allowedTypes.includes(file.type)) {
                return NextResponse.json({ error: "Invalid file type for this upload." }, { status: 400 });
            }
            if (file.size > MAX_FILE_BYTES) {
                return NextResponse.json({ error: "File is too large. Keep uploads under 8MB." }, { status: 413 });
            }
        }

        const storage = getObjectStorage();
        const uploadedUrls: string[] = [];
        for (const file of files) {
            const prepared = await prepareStudentAsset(file, kind);
            const object = await storage.putObject({
                key: createStorageObjectKey({
                    organizationId: auth.organizationId,
                    userId: auth.userId,
                    scope: `students/${student.id}/${kind}`,
                    contentType: prepared.contentType,
                    originalName: file.name,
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
