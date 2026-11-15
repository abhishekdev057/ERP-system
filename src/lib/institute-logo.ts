import fsp from "fs/promises";
import path from "path";
import sharp from "sharp";

/*
 * Loads an institute's saved logo (Organization.logo) as a data URI for
 * server-rendered exports, keeping transparency intact.
 *
 * Kept dependency-free on purpose: organization-assets.ts imports the PDF
 * generator, so importing it from here would create a cycle.
 */

const LOGO_MAX_PX = 360;
const cache = new Map<string, Promise<string>>();

async function readLogoBytes(logo: string): Promise<{ buffer: Buffer; mime: string } | null> {
    const dataMatch = logo.match(/^data:([^;,]+);base64,(.+)$/);
    if (dataMatch) {
        return { buffer: Buffer.from(dataMatch[2], "base64"), mime: dataMatch[1] };
    }

    if (/^https?:\/\//i.test(logo)) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15_000);
        try {
            const response = await fetch(logo, { cache: "no-store", signal: controller.signal });
            if (!response.ok) return null;
            return {
                buffer: Buffer.from(await response.arrayBuffer()),
                mime: response.headers.get("content-type") || "image/png",
            };
        } finally {
            clearTimeout(timer);
        }
    }

    const relativePath = logo.split(/[?#]/)[0].replace(/^\/+/, "");
    const publicRoot = path.resolve(process.cwd(), "public");
    const filePath = path.resolve(publicRoot, relativePath);
    if (!filePath.startsWith(`${publicRoot}${path.sep}`)) return null;
    const buffer = await fsp.readFile(filePath);
    const mime = path.extname(filePath).toLowerCase() === ".svg" ? "image/svg+xml" : "image/png";
    return { buffer, mime };
}

async function loadUncached(logo: string): Promise<string> {
    try {
        const bytes = await readLogoBytes(logo);
        if (!bytes || bytes.buffer.length === 0) return "";

        // SVG is already lossless and transparent; embed as-is.
        if (bytes.mime.includes("svg")) {
            return `data:image/svg+xml;base64,${bytes.buffer.toString("base64")}`;
        }

        // PNG keeps the alpha channel. (JPEG has none — that's what turned
        // transparent logos into black boxes in exported papers.)
        const png = await sharp(bytes.buffer)
            .rotate()
            .resize(LOGO_MAX_PX, LOGO_MAX_PX, { fit: "inside", withoutEnlargement: true })
            .png({ compressionLevel: 9 })
            .toBuffer();
        return `data:image/png;base64,${png.toString("base64")}`;
    } catch (error) {
        console.warn("[institute-logo] Could not load logo:", (error as Error).message ?? error);
        return "";
    }
}

/** Returns "" when the institute has no logo or it can't be read. */
export function loadInstituteLogoDataUri(logo: string | null | undefined): Promise<string> {
    const key = String(logo || "").trim();
    if (!key) return Promise.resolve("");
    // Cache by value; a new upload produces a new path, so stale hits are not
    // a concern. Data URIs are not cached (they're already in memory).
    if (key.startsWith("data:")) return loadUncached(key);
    let pending = cache.get(key);
    if (!pending) {
        pending = loadUncached(key);
        cache.set(key, pending);
        // Don't keep failures around forever.
        pending.then((value) => { if (!value) cache.delete(key); });
    }
    return pending;
}
