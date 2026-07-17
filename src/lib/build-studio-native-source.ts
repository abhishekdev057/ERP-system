import { readFile } from "node:fs/promises";
import path from "node:path";

export type NativeProjectSource = {
    path: string;
    name: string;
    language: "typescript" | "javascript" | "css" | "json" | "text";
    content: string;
};

const ALLOWED_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json"]);
const MAX_FILE_BYTES = 300_000;
const MAX_TOTAL_BYTES = 900_000;

function languageFor(filePath: string): NativeProjectSource["language"] {
    const extension = path.extname(filePath).toLowerCase();
    if (extension === ".ts" || extension === ".tsx") return "typescript";
    if (extension === ".js" || extension === ".jsx") return "javascript";
    if (extension === ".css") return "css";
    if (extension === ".json") return "json";
    return "text";
}

function resolveAssignedSource(relativePath: string) {
    const normalized = String(relativePath || "").replaceAll("\\", "/").replace(/^\/+/, "");
    if (!normalized.startsWith("src/") || normalized.includes("../") || !ALLOWED_EXTENSIONS.has(path.extname(normalized).toLowerCase())) {
        throw new Error(`Native source path is not allowed: ${normalized || "empty path"}.`);
    }
    const workspace = path.resolve(process.cwd());
    const absolute = path.resolve(workspace, normalized);
    if (!absolute.startsWith(`${workspace}${path.sep}src${path.sep}`)) throw new Error("Native source is outside the application source tree.");
    return { normalized, absolute };
}

export async function readAssignedNativeSources(paths: string[]) {
    let totalBytes = 0;
    const sources: NativeProjectSource[] = [];
    for (const assignedPath of paths.slice(0, 30)) {
        const { normalized, absolute } = resolveAssignedSource(assignedPath);
        const content = await readFile(absolute, "utf8");
        const bytes = Buffer.byteLength(content);
        if (bytes > MAX_FILE_BYTES) throw new Error(`${normalized} is too large for the browser code viewer.`);
        totalBytes += bytes;
        if (totalBytes > MAX_TOTAL_BYTES) throw new Error("This native project is too large for one code-view response.");
        sources.push({ path: normalized, name: path.basename(normalized), language: languageFor(normalized), content });
    }
    return sources;
}
