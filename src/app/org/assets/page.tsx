import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AssetsWorkspace, { type AssetEntry } from "./AssetsWorkspace";

function extensionFromName(value?: string | null) {
    if (!value) return "Other";
    const clean = value.split("?")[0].split("#")[0];
    const extension = clean.includes(".") ? clean.split(".").pop()?.toUpperCase() : undefined;
    return extension && extension.length <= 5 ? extension : "Other";
}

function mediaExtension(type: string, assetUrl?: string | null) {
    const fromUrl = extensionFromName(assetUrl);
    if (fromUrl !== "Other") return fromUrl;
    const normalized = type.toLowerCase();
    if (normalized.includes("video")) return "MP4";
    if (normalized.includes("audio")) return "MP3";
    if (normalized.includes("image") || normalized.includes("thumbnail")) return "PNG";
    if (normalized.includes("slide")) return "PPTX";
    return "Other";
}

function withExtension(name: string, extension: string) {
    return extensionFromName(name) === "Other" && extension !== "Other"
        ? `${name}.${extension.toLowerCase()}`
        : name;
}

export default async function OrganizationAssetsPage() {
    const session = await getServerSession(authOptions);
    const orgId = session?.user?.organizationId;
    let entries: AssetEntry[] = [];

    try {
        const [organization, documents, books, generatedMedia, uploadedFiles] = await Promise.all([
            prisma.organization.findUnique({ where: { id: orgId || "" }, select: { classLevels: true, subjects: true } }),
            prisma.pdfDocument.findMany({
                where: { organizationId: orgId },
                select: { id: true, title: true, subject: true, createdAt: true, updatedAt: true },
                orderBy: { updatedAt: "desc" },
                take: 100,
            }),
            prisma.book.findMany({
                where: { organizationId: orgId },
                select: { id: true, title: true, fileName: true, fileSize: true, classLevel: true, category: true, updatedAt: true },
                orderBy: { updatedAt: "desc" },
                take: 100,
            }),
            prisma.generatedMedia.findMany({
                where: { organizationId: orgId },
                select: { id: true, type: true, style: true, referenceName: true, assetUrl: true, updatedAt: true },
                orderBy: { updatedAt: "desc" },
                take: 100,
            }),
            prisma.storedAsset.findMany({
                where: { organizationId: orgId, status: "COMPLETE" },
                select: {
                    id: true,
                    fileName: true,
                    extension: true,
                    classLevel: true,
                    subject: true,
                    sizeBytes: true,
                    completedAt: true,
                    updatedAt: true,
                },
                orderBy: { completedAt: "desc" },
                take: 100,
            }),
        ]);

        entries = [
            ...uploadedFiles.map((file): AssetEntry => ({
                id: `direct-upload-${file.id}`,
                assetId: file.id,
                name: file.fileName,
                source: "Uploads",
                type: file.extension.toUpperCase(),
                workspace: "Documents & media",
                updatedAt: (file.completedAt || file.updatedAt).toISOString(),
                size: Number(file.sizeBytes),
                href: `/api/assets/uploads/${file.id}/download`,
                classLevel: file.classLevel,
                subject: file.subject,
            })),
            ...documents.map((document): AssetEntry => ({
                id: `upload-${document.id}`,
                name: withExtension(document.title, "PDF"),
                source: "Uploads",
                type: "PDF",
                workspace: document.subject || "Documents",
                updatedAt: document.updatedAt.toISOString(),
                size: null,
                href: "/content-studio/extractor",
            })),
            ...generatedMedia.map((media): AssetEntry => {
                const type = mediaExtension(media.type, media.assetUrl);
                const name = media.referenceName || `${media.style || "Generated"} ${media.type}`;
                return {
                    id: `generated-${media.id}`,
                    name: withExtension(name, type),
                    source: "Generated",
                    type,
                    workspace: "Media studio",
                    updatedAt: media.updatedAt.toISOString(),
                    size: null,
                    href: "/content-studio/media",
                };
            }),
            ...books.map((book): AssetEntry => ({
                id: `book-${book.id}`,
                name: book.fileName || withExtension(book.title, "PDF"),
                source: "Books",
                type: extensionFromName(book.fileName),
                workspace: "Books",
                updatedAt: book.updatedAt.toISOString(),
                size: book.fileSize,
                href: `/books/${book.id}`,
                classLevel: book.classLevel,
                subject: book.category,
            })),
        ];
        return <AssetsWorkspace entries={entries} classLevels={organization?.classLevels || []} subjects={organization?.subjects || []} />;
    } catch (error) {
        console.warn("[org/assets] Unable to load organization files:", (error as Error).message);
    }

    return <AssetsWorkspace entries={entries} classLevels={[]} subjects={[]} />;
}
