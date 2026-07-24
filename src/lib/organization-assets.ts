import { readFile } from "fs/promises";
import path from "path";
import { generatePdf } from "@/lib/pdf-generator";
import { validateAndNormalizePdfInput } from "@/lib/pdf-validation";
import { prisma } from "@/lib/prisma";
import {
    localStoredObjectPath,
    storageRefFromAsset,
} from "@/lib/resumable-uploads";
import { getPdfDocumentById } from "@/lib/services/pdf-document-service";
import { getObjectStorage } from "@/lib/storage";
import { fetchWithTimeout } from "@/lib/build-studio-network";

export type OrganizationAssetSource = "institute" | "students" | "staff" | "uploads" | "generated" | "books";
export type OrganizationAssetKind = "document" | "image" | "video" | "audio" | "other";

export type OrganizationAsset = {
    id: string;
    assetKey: string;
    sourceId: string;
    source: OrganizationAssetSource;
    kind: OrganizationAssetKind;
    name: string;
    description?: string;
    extension: string;
    mimeType: string;
    size?: number;
    previewUrl?: string;
    assetUrl?: string;
    downloadUrl?: string;
    shareable: boolean;
    createdAt: string;
    updatedAt: string;
    metadata?: Record<string, unknown>;
};

export type OrganizationAssetAuth = {
    userId: string;
    organizationId: string | null;
    role: string;
};

export type OrganizationAssetContent = {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
};

function sanitizeFileName(value: string, fallback: string) {
    return String(value || fallback)
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, " ")
        .trim() || fallback;
}

function extensionFromValue(value: string | null | undefined, fallback = "") {
    const clean = String(value || "").split(/[?#]/)[0];
    return path.extname(clean).replace(/^\./, "").toLowerCase() || fallback;
}

function mimeTypeFromExtension(extension: string) {
    const ext = extension.toLowerCase();
    if (ext === "pdf") return "application/pdf";
    if (ext === "png") return "image/png";
    if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
    if (ext === "webp") return "image/webp";
    if (ext === "gif") return "image/gif";
    if (ext === "svg") return "image/svg+xml";
    if (ext === "mp4") return "video/mp4";
    if (ext === "mov") return "video/quicktime";
    if (ext === "webm") return "video/webm";
    if (ext === "mp3") return "audio/mpeg";
    if (ext === "wav") return "audio/wav";
    if (ext === "docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (ext === "pptx") return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    if (ext === "xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    return "application/octet-stream";
}

function kindFromMime(mimeType: string): OrganizationAssetKind {
    if (mimeType.startsWith("image/")) return "image";
    if (mimeType.startsWith("video/")) return "video";
    if (mimeType.startsWith("audio/")) return "audio";
    if (mimeType === "application/pdf" || mimeType.includes("document") || mimeType.includes("presentation") || mimeType.includes("spreadsheet")) {
        return "document";
    }
    return "other";
}

function scopedWhere(auth: OrganizationAssetAuth, includeGlobal = false) {
    if (auth.organizationId) {
        return includeGlobal
            ? { OR: [{ organizationId: auth.organizationId }, { organizationId: null }] }
            : { organizationId: auth.organizationId };
    }
    return { organizationId: null, userId: auth.userId };
}

export async function listOrganizationAssets(auth: OrganizationAssetAuth): Promise<OrganizationAsset[]> {
    const [organization, students, staff, documents, books, generated, uploaded] = await Promise.all([
        auth.organizationId
            ? prisma.organization.findUnique({ where: { id: auth.organizationId }, select: { id: true, name: true, logo: true, updatedAt: true, createdAt: true } })
            : null,
        auth.organizationId
            ? prisma.student.findMany({
                where: { organizationId: auth.organizationId, OR: [{ photoUrl: { not: null } }, { galleryImageUrls: { isEmpty: false } }] },
                orderBy: { updatedAt: "desc" },
                take: 160,
                select: { id: true, name: true, studentCode: true, photoUrl: true, galleryImageUrls: true, createdAt: true, updatedAt: true },
            })
            : [],
        auth.organizationId
            ? prisma.user.findMany({
                where: { organizationId: auth.organizationId, image: { not: null } },
                orderBy: { updatedAt: "desc" },
                take: 120,
                select: { id: true, name: true, designation: true, image: true, createdAt: true, updatedAt: true },
            })
            : [],
        prisma.pdfDocument.findMany({
            where: scopedWhere(auth),
            orderBy: { updatedAt: "desc" },
            take: 120,
            select: {
                id: true,
                title: true,
                subject: true,
                date: true,
                createdAt: true,
                updatedAt: true,
            },
        }),
        prisma.book.findMany({
            where: auth.organizationId
                ? { OR: [{ organizationId: auth.organizationId }, { organizationId: null }] }
                : { organizationId: null },
            orderBy: { updatedAt: "desc" },
            take: 120,
            select: {
                id: true,
                title: true,
                description: true,
                fileName: true,
                fileSize: true,
                filePath: true,
                category: true,
                classLevel: true,
                uploadedAt: true,
                updatedAt: true,
            },
        }),
        prisma.generatedMedia.findMany({
            where: scopedWhere(auth),
            orderBy: { updatedAt: "desc" },
            take: 120,
            select: {
                id: true,
                type: true,
                mode: true,
                status: true,
                prompt: true,
                assetUrl: true,
                aspectRatio: true,
                durationSec: true,
                createdAt: true,
                updatedAt: true,
            },
        }),
        prisma.storedAsset.findMany({
            where: { ...scopedWhere(auth), status: "COMPLETE" },
            orderBy: { completedAt: "desc" },
            take: 120,
        }),
    ]);

    const instituteAssets: OrganizationAsset[] = organization?.logo ? [{
        id: `organization:${organization.id}`,
        assetKey: `organization:${organization.id}`,
        sourceId: organization.id,
        source: "institute",
        kind: "image",
        name: `${organization.name} logo`,
        description: "Official institute logo",
        extension: extensionFromValue(organization.logo, "png"),
        mimeType: mimeTypeFromExtension(extensionFromValue(organization.logo, "png")),
        previewUrl: organization.logo,
        assetUrl: organization.logo,
        downloadUrl: `/api/assets/${encodeURIComponent(`organization:${organization.id}`)}/content`,
        shareable: true,
        createdAt: organization.createdAt.toISOString(),
        updatedAt: organization.updatedAt.toISOString(),
    }] : [];

    const studentAssets: OrganizationAsset[] = students.flatMap((student) => {
        const urls = [student.photoUrl, ...student.galleryImageUrls].filter((url): url is string => Boolean(url));
        return urls.map((url, index) => {
            const extension = extensionFromValue(url, "webp");
            const source = index === 0 && student.photoUrl ? "student-photo" : "student-gallery";
            const sourceId = source === "student-photo" ? student.id : `${student.id}~${index - (student.photoUrl ? 1 : 0)}`;
            return {
                id: `${source}:${sourceId}`,
                assetKey: `${source}:${sourceId}`,
                sourceId,
                source: "students" as const,
                kind: "image" as const,
                name: `${student.name}${source === "student-photo" ? " profile photo" : ` gallery ${index + 1}`}`,
                description: student.studentCode || "Institute student",
                extension,
                mimeType: mimeTypeFromExtension(extension),
                previewUrl: url,
                assetUrl: url,
                downloadUrl: `/api/assets/${encodeURIComponent(`${source}:${sourceId}`)}/content`,
                shareable: true,
                createdAt: student.createdAt.toISOString(),
                updatedAt: student.updatedAt.toISOString(),
                metadata: { studentId: student.id, studentCode: student.studentCode, identityAsset: true },
            };
        });
    });

    const staffAssets: OrganizationAsset[] = staff.flatMap((member) => {
        if (!member.image) return [];
        const extension = extensionFromValue(member.image, "webp");
        return [{
            id: `member:${member.id}`,
            assetKey: `member:${member.id}`,
            sourceId: member.id,
            source: "staff" as const,
            kind: "image" as const,
            name: `${member.name || "Staff member"} profile photo`,
            description: member.designation || "Institute staff",
            extension,
            mimeType: mimeTypeFromExtension(extension),
            previewUrl: member.image,
            assetUrl: member.image,
            downloadUrl: `/api/assets/${encodeURIComponent(`member:${member.id}`)}/content`,
            shareable: true,
            createdAt: member.createdAt.toISOString(),
            updatedAt: member.updatedAt.toISOString(),
            metadata: { memberId: member.id, identityAsset: true },
        }];
    });

    const uploadedAssets: OrganizationAsset[] = uploaded.map((item) => ({
        id: `upload:${item.id}`,
        assetKey: `upload:${item.id}`,
        sourceId: item.id,
        source: "uploads",
        kind: kindFromMime(item.mimeType),
        name: item.fileName,
        extension: item.extension,
        mimeType: item.mimeType,
        size: Number(item.sizeBytes),
        downloadUrl: `/api/assets/uploads/${item.id}/download`,
        shareable: Number(item.sizeBytes) <= 250 * 1024 * 1024,
        createdAt: item.createdAt.toISOString(),
        updatedAt: (item.completedAt || item.updatedAt).toISOString(),
        metadata: {
            uploadMethod: "resumable",
            storageProvider: item.storageProvider,
            classLevel: item.classLevel,
            subject: item.subject,
        },
    }));

    const documentAssets: OrganizationAsset[] = documents.map((document) => ({
        id: `document:${document.id}`,
        assetKey: `document:${document.id}`,
        sourceId: document.id,
        source: "uploads",
        kind: "document",
        name: `${sanitizeFileName(document.title, "Nexora document")}.pdf`,
        description: [document.subject, document.date].filter(Boolean).join(" · ") || undefined,
        extension: "pdf",
        mimeType: "application/pdf",
        downloadUrl: `/api/assets/${encodeURIComponent(`document:${document.id}`)}/content`,
        shareable: true,
        createdAt: document.createdAt.toISOString(),
        updatedAt: document.updatedAt.toISOString(),
        metadata: { subject: document.subject, date: document.date, generatedPdf: true },
    }));

    const bookAssets: OrganizationAsset[] = books.map((book) => {
        const extension = extensionFromValue(book.fileName, "pdf");
        const mimeType = mimeTypeFromExtension(extension);
        return {
            id: `book:${book.id}`,
            assetKey: `book:${book.id}`,
            sourceId: book.id,
            source: "books",
            kind: kindFromMime(mimeType),
            name: sanitizeFileName(book.fileName || book.title, `${book.title}.pdf`),
            description: book.description || undefined,
            extension,
            mimeType,
            size: book.fileSize,
            previewUrl: book.filePath,
            assetUrl: book.filePath,
            downloadUrl: `/api/assets/${encodeURIComponent(`book:${book.id}`)}/content`,
            shareable: Boolean(book.filePath),
            createdAt: book.uploadedAt.toISOString(),
            updatedAt: book.updatedAt.toISOString(),
            metadata: { category: book.category, classLevel: book.classLevel },
        };
    });

    const generatedAssets: OrganizationAsset[] = generated.map((item) => {
        const fallbackExtension = item.type === "video" ? "mp4" : item.type === "image" ? "png" : "";
        const extension = extensionFromValue(item.assetUrl, fallbackExtension);
        const mimeType = mimeTypeFromExtension(extension);
        const nameBase = sanitizeFileName(item.prompt, `Generated ${item.type}`).slice(0, 80);
        return {
            id: `media:${item.id}`,
            assetKey: `media:${item.id}`,
            sourceId: item.id,
            source: "generated",
            kind: kindFromMime(mimeType),
            name: extension ? `${nameBase}.${extension}` : nameBase,
            description: item.prompt,
            extension: extension || "asset",
            mimeType,
            previewUrl: item.assetUrl || undefined,
            assetUrl: item.assetUrl || undefined,
            downloadUrl: item.assetUrl
                ? `/api/assets/${encodeURIComponent(`media:${item.id}`)}/content`
                : undefined,
            shareable: Boolean(item.assetUrl),
            createdAt: item.createdAt.toISOString(),
            updatedAt: item.updatedAt.toISOString(),
            metadata: {
                mode: item.mode,
                status: item.status,
                aspectRatio: item.aspectRatio,
                durationSec: item.durationSec,
            },
        };
    });

    return [...instituteAssets, ...studentAssets, ...staffAssets, ...uploadedAssets, ...documentAssets, ...bookAssets, ...generatedAssets].sort(
        (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
    );
}

export async function readPublicAsset(assetUrl: string): Promise<Buffer> {
    const normalized = String(assetUrl || "").trim();
    if (!normalized) throw new Error("Asset file is unavailable.");

    if (/^https?:\/\//i.test(normalized)) {
        const response = await fetchWithTimeout(normalized, { cache: "no-store" }, 20_000);
        if (!response.ok) throw new Error(`Asset download failed with ${response.status}.`);
        return Buffer.from(await response.arrayBuffer());
    }

    const relativePath = normalized.split(/[?#]/)[0].replace(/^\/+/, "");
    const publicRoot = path.resolve(process.cwd(), "public");
    const filePath = path.resolve(publicRoot, relativePath);
    if (!filePath.startsWith(`${publicRoot}${path.sep}`)) {
        throw new Error("Asset path is outside public storage.");
    }
    return readFile(filePath);
}

function localPublicAssetPath(assetUrl: string): string | null {
    const normalized = String(assetUrl || "").trim();
    if (!normalized || /^https?:\/\//i.test(normalized)) return null;

    const relativePath = normalized.split(/[?#]/)[0].replace(/^\/+/, "");
    const publicRoot = path.resolve(process.cwd(), "public");
    const filePath = path.resolve(publicRoot, relativePath);
    if (!filePath.startsWith(`${publicRoot}${path.sep}`)) return null;
    return filePath;
}

export type OrganizationAssetLocalFile = {
    filePath: string;
    fileName: string;
    mimeType: string;
};

/**
 * Resolves an asset key directly to a local file path (for organization
 * logo / student / member / book / generated-media sources backed by local
 * public storage) so the caller can stream it from disk with Range support
 * instead of buffering the whole file in memory — critical for large
 * generated videos, which would otherwise be read fully into a Buffer
 * before a single byte reaches the client. Returns null for sources that
 * are dynamically generated (`document`), size-guarded uploads (`upload`),
 * or remote (http/https) asset URLs, which the caller should fall back to
 * `readOrganizationAssetContent` for.
 */
export async function resolveOrganizationAssetLocalFile(
    assetKey: string,
    auth: OrganizationAssetAuth
): Promise<OrganizationAssetLocalFile | null> {
    const [source, sourceId] = decodeURIComponent(String(assetKey || "")).split(":", 2);
    if (!source || !sourceId) return null;

    if (source === "organization") {
        const organization = await prisma.organization.findFirst({
            where: { id: auth.organizationId === sourceId ? sourceId : "__unavailable__" },
            select: { name: true, logo: true },
        });
        if (!organization?.logo) return null;
        const filePath = localPublicAssetPath(organization.logo);
        if (!filePath) return null;
        const extension = extensionFromValue(organization.logo, "png");
        return {
            filePath,
            fileName: `${sanitizeFileName(organization.name, "Institute")}-logo.${extension}`,
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "student-photo" || source === "student-gallery") {
        const [studentId, rawIndex] = sourceId.split("~", 2);
        const student = await prisma.student.findFirst({
            where: { id: studentId, organizationId: auth.organizationId || "__unavailable__" },
            select: { name: true, photoUrl: true, galleryImageUrls: true },
        });
        if (!student) return null;
        const url = source === "student-photo" ? student.photoUrl : student.galleryImageUrls[Number(rawIndex)];
        if (!url) return null;
        const filePath = localPublicAssetPath(url);
        if (!filePath) return null;
        const extension = extensionFromValue(url, "webp");
        return {
            filePath,
            fileName: `${sanitizeFileName(student.name, "Student")}.${extension}`,
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "member") {
        const member = await prisma.user.findFirst({
            where: { id: sourceId, organizationId: auth.organizationId || "__unavailable__" },
            select: { name: true, image: true },
        });
        if (!member?.image) return null;
        const filePath = localPublicAssetPath(member.image);
        if (!filePath) return null;
        const extension = extensionFromValue(member.image, "webp");
        return {
            filePath,
            fileName: `${sanitizeFileName(member.name || "Staff", "Staff")}.${extension}`,
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "book") {
        const book = await prisma.book.findFirst({
            where: {
                id: sourceId,
                ...(auth.organizationId
                    ? { OR: [{ organizationId: auth.organizationId }, { organizationId: null }] }
                    : { organizationId: null }),
            },
            select: { fileName: true, filePath: true },
        });
        if (!book?.filePath) return null;
        const filePath = localPublicAssetPath(book.filePath);
        if (!filePath) return null;
        const extension = extensionFromValue(book.fileName, "pdf");
        return {
            filePath,
            fileName: sanitizeFileName(book.fileName, `Nexora book.${extension}`),
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "media") {
        const media = await prisma.generatedMedia.findFirst({
            where: { id: sourceId, ...scopedWhere(auth) },
            select: { assetUrl: true, prompt: true, type: true },
        });
        if (!media?.assetUrl) return null;
        const filePath = localPublicAssetPath(media.assetUrl);
        if (!filePath) return null;
        const extension = extensionFromValue(
            media.assetUrl,
            media.type === "video" ? "mp4" : "png"
        );
        return {
            filePath,
            fileName: `${sanitizeFileName(media.prompt, `Generated ${media.type}`).slice(0, 80)}.${extension}`,
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    return null;
}

export async function readOrganizationAssetContent(
    assetKey: string,
    auth: OrganizationAssetAuth
): Promise<OrganizationAssetContent | null> {
    const [source, sourceId] = decodeURIComponent(String(assetKey || "")).split(":", 2);
    if (!source || !sourceId) return null;

    if (source === "organization") {
        const organization = await prisma.organization.findFirst({
            where: { id: auth.organizationId === sourceId ? sourceId : "__unavailable__" },
            select: { name: true, logo: true },
        });
        if (!organization?.logo) return null;
        const extension = extensionFromValue(organization.logo, "png");
        return { buffer: await readPublicAsset(organization.logo), fileName: `${sanitizeFileName(organization.name, "Institute")}-logo.${extension}`, mimeType: mimeTypeFromExtension(extension) };
    }

    if (source === "student-photo" || source === "student-gallery") {
        const [studentId, rawIndex] = sourceId.split("~", 2);
        const student = await prisma.student.findFirst({
            where: { id: studentId, organizationId: auth.organizationId || "__unavailable__" },
            select: { name: true, photoUrl: true, galleryImageUrls: true },
        });
        if (!student) return null;
        const url = source === "student-photo" ? student.photoUrl : student.galleryImageUrls[Number(rawIndex)];
        if (!url) return null;
        const extension = extensionFromValue(url, "webp");
        return { buffer: await readPublicAsset(url), fileName: `${sanitizeFileName(student.name, "Student")}.${extension}`, mimeType: mimeTypeFromExtension(extension) };
    }

    if (source === "member") {
        const member = await prisma.user.findFirst({
            where: { id: sourceId, organizationId: auth.organizationId || "__unavailable__" },
            select: { name: true, image: true },
        });
        if (!member?.image) return null;
        const extension = extensionFromValue(member.image, "webp");
        return { buffer: await readPublicAsset(member.image), fileName: `${sanitizeFileName(member.name || "Staff", "Staff")}.${extension}`, mimeType: mimeTypeFromExtension(extension) };
    }

    if (source === "document") {
        const document = await getPdfDocumentById(
            sourceId,
            auth.organizationId,
            auth.userId,
            auth.role
        );
        if (!document) return null;
        const validation = validateAndNormalizePdfInput(document.jsonData);
        if (!validation.ok) throw new Error("Stored document cannot be rendered as a PDF.");
        const buffer = await generatePdf(validation.value);
        return {
            buffer: Buffer.from(buffer),
            fileName: `${sanitizeFileName(document.title, "Nexora document")}.pdf`,
            mimeType: "application/pdf",
        };
    }

    if (source === "book") {
        const book = await prisma.book.findFirst({
            where: {
                id: sourceId,
                ...(auth.organizationId
                    ? { OR: [{ organizationId: auth.organizationId }, { organizationId: null }] }
                    : { organizationId: null }),
            },
            select: { fileName: true, filePath: true },
        });
        if (!book?.filePath) return null;
        const extension = extensionFromValue(book.fileName, "pdf");
        return {
            buffer: await readPublicAsset(book.filePath),
            fileName: sanitizeFileName(book.fileName, `Nexora book.${extension}`),
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "media") {
        const media = await prisma.generatedMedia.findFirst({
            where: { id: sourceId, ...scopedWhere(auth) },
            select: { assetUrl: true, prompt: true, type: true },
        });
        if (!media?.assetUrl) return null;
        const extension = extensionFromValue(
            media.assetUrl,
            media.type === "video" ? "mp4" : "png"
        );
        return {
            buffer: await readPublicAsset(media.assetUrl),
            fileName: `${sanitizeFileName(media.prompt, `Generated ${media.type}`).slice(0, 80)}.${extension}`,
            mimeType: mimeTypeFromExtension(extension),
        };
    }

    if (source === "upload") {
        const uploaded = await prisma.storedAsset.findFirst({
            where: { id: sourceId, status: "COMPLETE", ...scopedWhere(auth) },
        });
        if (!uploaded) return null;
        if (uploaded.sizeBytes > BigInt(250 * 1024 * 1024)) {
            throw new Error("This file is too large to send through a connected channel directly.");
        }

        let buffer: Buffer;
        if (uploaded.storageProvider === "s3") {
            const downloadUrl = await getObjectStorage().createPresignedDownload(
                storageRefFromAsset(uploaded),
                900
            );
            if (!downloadUrl) throw new Error("Uploaded file is unavailable in object storage.");
            const response = await fetch(downloadUrl, { cache: "no-store" });
            if (!response.ok) throw new Error(`Uploaded file download failed with ${response.status}.`);
            buffer = Buffer.from(await response.arrayBuffer());
        } else {
            buffer = await readFile(localStoredObjectPath(uploaded.storageKey));
        }

        return {
            buffer,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
        };
    }

    return null;
}
