import { randomUUID } from "crypto";
import { createReadStream } from "fs";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { Readable } from "stream";

const PREVIEW_TTL_MS = 3 * 60 * 60 * 1000;
const PREVIEW_DIR = path.join(os.tmpdir(), "nexora-slide-previews");

type SlidePreviewMetadata = {
    filename: string;
    createdAt: string;
    questionCount: number;
};

function sanitizeFileName(value: string): string {
    const safe = value.replace(/[\\/:*?"<>|]+/g, "-").trim();
    return safe || "nexora-slides";
}

function assertValidPreviewId(id: string): string {
    if (!/^[a-zA-Z0-9_.-]+\.pdf$/.test(id)) {
        throw new Error("Invalid preview id.");
    }
    return id;
}

async function ensurePreviewDir() {
    await mkdir(PREVIEW_DIR, { recursive: true });
}

export function buildSlidePreviewFilename(title: string, date: string): string {
    return `${sanitizeFileName(date)}-${sanitizeFileName(title)}.pdf`;
}

export async function cleanupOldSlidePreviews() {
    await ensurePreviewDir();
    const now = Date.now();
    const entries = await readdir(PREVIEW_DIR).catch(() => []);

    await Promise.all(
        entries.map(async (entry) => {
            const filePath = path.join(PREVIEW_DIR, entry);
            const stats = await stat(filePath).catch(() => null);
            if (!stats || now - stats.mtimeMs < PREVIEW_TTL_MS) return;
            await rm(filePath, { force: true }).catch(() => undefined);
        })
    );
}

export async function writeSlidePreviewPdf(
    pdfBuffer: Buffer,
    metadata: SlidePreviewMetadata
) {
    await ensurePreviewDir();

    const id = `slides-${Date.now()}-${randomUUID()}.pdf`;
    const pdfPath = path.join(PREVIEW_DIR, id);
    const metadataPath = `${pdfPath}.json`;

    await Promise.all([
        writeFile(pdfPath, pdfBuffer),
        writeFile(metadataPath, JSON.stringify(metadata), "utf8"),
    ]);

    void cleanupOldSlidePreviews().catch(() => undefined);

    return {
        id,
        previewUrl: `/api/content-studio/slides-preview/${id}`,
        downloadUrl: `/api/content-studio/slides-preview/${id}?download=1`,
    };
}

export async function readSlidePreviewMetadata(id: string): Promise<SlidePreviewMetadata | null> {
    const safeId = assertValidPreviewId(id);
    const metadataPath = path.join(PREVIEW_DIR, `${safeId}.json`);
    try {
        const raw = await readFile(metadataPath, "utf8");
        const parsed = JSON.parse(raw) as SlidePreviewMetadata;
        return parsed;
    } catch {
        return null;
    }
}

export async function getSlidePreviewPdfStream(id: string) {
    const safeId = assertValidPreviewId(id);
    const pdfPath = path.join(PREVIEW_DIR, safeId);
    const stats = await stat(pdfPath);
    const stream = Readable.toWeb(createReadStream(pdfPath)) as unknown as ReadableStream<Uint8Array>;

    return {
        stream,
        byteLength: stats.size,
    };
}
