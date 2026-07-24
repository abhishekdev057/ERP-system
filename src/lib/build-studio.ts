import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const BUILD_DATA_SOURCES = ["organization", "students", "operations", "assets", "members", "books", "media"] as const;
export type BuildDataSource = (typeof BUILD_DATA_SOURCES)[number];
export type BuildSourceFile = {
    path: string;
    language: "html" | "css" | "javascript" | "json" | "markdown" | "text";
    content: string;
};

const SOURCE_LIMITS = {
    files: 40,
    fileBytes: 250_000,
    totalBytes: 750_000,
};

const SOURCE_LANGUAGES = new Set<BuildSourceFile["language"]>(["html", "css", "javascript", "json", "markdown", "text"]);
const SOURCE_EXTENSIONS = new Set(["html", "css", "js", "mjs", "json", "md", "txt"]);

function languageFromPath(path: string): BuildSourceFile["language"] {
    const extension = path.split(".").pop()?.toLowerCase();
    if (extension === "html") return "html";
    if (extension === "css") return "css";
    if (extension === "js" || extension === "mjs") return "javascript";
    if (extension === "json") return "json";
    if (extension === "md") return "markdown";
    return "text";
}

function normalizeSourcePath(value: unknown) {
    const path = String(value || "").trim().replaceAll("\\", "/").replace(/^\.\/+/, "");
    if (!path || path.startsWith("/") || path.includes("\0") || path.split("/").some((part) => !part || part === "." || part === "..")) {
        throw new Error("Build files must use safe relative paths.");
    }
    const extension = path.split(".").pop()?.toLowerCase() || "";
    if (!SOURCE_EXTENSIONS.has(extension)) throw new Error(`File type .${extension || "unknown"} is not allowed in Build Studio.`);
    return path.slice(0, 180);
}

export function normalizeBuildSourceFiles(value: unknown): BuildSourceFile[] {
    if (!Array.isArray(value)) throw new Error("Build source files are invalid.");
    if (!value.length || value.length > SOURCE_LIMITS.files) throw new Error(`A build must contain 1 to ${SOURCE_LIMITS.files} files.`);
    const seen = new Set<string>();
    let totalBytes = 0;
    const files = value.map((entry) => {
        if (!entry || typeof entry !== "object") throw new Error("Build source files are invalid.");
        const record = entry as Record<string, unknown>;
        const path = normalizeSourcePath(record.path);
        if (seen.has(path)) throw new Error(`Duplicate build file: ${path}`);
        seen.add(path);
        const content = String(record.content ?? "");
        const bytes = new TextEncoder().encode(content).byteLength;
        if (bytes > SOURCE_LIMITS.fileBytes) throw new Error(`${path} is too large.`);
        totalBytes += bytes;
        const requestedLanguage = String(record.language || "") as BuildSourceFile["language"];
        return {
            path,
            language: SOURCE_LANGUAGES.has(requestedLanguage) ? requestedLanguage : languageFromPath(path),
            content,
        };
    });
    if (totalBytes > SOURCE_LIMITS.totalBytes) throw new Error("The build source is too large.");
    if (!files.some((file) => file.language === "html")) throw new Error("A build must contain an HTML entry file.");
    return files;
}

export function sourceFilesFromLegacy(project: { html: string; css: string; javascript: string; name?: string; description?: string | null }): BuildSourceFile[] {
    return [
        { path: "index.html", language: "html", content: project.html },
        { path: "src/styles.css", language: "css", content: project.css },
        { path: "src/app.js", language: "javascript", content: project.javascript },
        {
            path: "README.md",
            language: "markdown",
            content: `# ${project.name || "Nexora build"}\n\n${project.description || "A sandboxed Nexora Build Studio app."}\n\nThe preview is rendered from index.html, src/styles.css, and src/app.js. Linked institute data is available only through window.Nexora.getData().`,
        },
    ];
}

export function getBuildSourceFiles(project: { sourceFiles?: unknown; html: string; css: string; javascript: string; name?: string; description?: string | null }) {
    try {
        return project.sourceFiles ? normalizeBuildSourceFiles(project.sourceFiles) : sourceFilesFromLegacy(project);
    } catch {
        return sourceFilesFromLegacy(project);
    }
}

export function compileBuildSourceFiles(filesValue: unknown) {
    const files = normalizeBuildSourceFiles(filesValue);
    const htmlFiles = files.filter((file) => file.language === "html");
    const entry = htmlFiles.find((file) => file.path === "index.html") || htmlFiles[0];
    return {
        files,
        html: entry.content,
        css: files.filter((file) => file.language === "css").map((file) => `/* ${file.path} */\n${file.content}`).join("\n\n"),
        javascript: files.filter((file) => file.language === "javascript").map((file) => `// ${file.path}\n${file.content}`).join("\n\n"),
    };
}

export function normalizeDataSources(value: unknown): BuildDataSource[] {
    if (!Array.isArray(value)) return [];
    return Array.from(new Set(value.filter((item): item is BuildDataSource =>
        typeof item === "string" && BUILD_DATA_SOURCES.includes(item as BuildDataSource)
    )));
}

export function createStarterProject(name: string, description = "") {
    const safeName = name.trim() || "Untitled app";
    const safeDescription = description.trim() || "A focused workspace built with Nexora.";
    const starter = {
        html: `<main class="app-shell">
  <nav><span class="brand-mark">N</span><strong>${escapeHtml(safeName)}</strong><button id="refresh">Refresh</button></nav>
  <section class="hero">
    <p class="eyebrow">Nexora custom workspace</p>
    <h1>${escapeHtml(safeName)}</h1>
    <p>${escapeHtml(safeDescription)}</p>
    <div class="actions"><button class="primary" id="primary-action">Get started</button><span id="status">Workspace ready</span></div>
  </section>
  <section class="cards" id="cards">
    <article><span>01</span><h2>Connected data</h2><p>Choose institute resources from the Data panel.</p></article>
    <article><span>02</span><h2>Live changes</h2><p>Edit code or ask AI, then watch this preview update.</p></article>
    <article><span>03</span><h2>Publish safely</h2><p>Browser code runs inside a protected sandbox.</p></article>
  </section>
</main>`,
        css: `:root{font-family:Inter,system-ui,sans-serif;color:#172033;background:#f7f1e5}*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 85% 10%,#f4d992 0,transparent 28%),#f7f1e5}.app-shell{max-width:1080px;margin:auto;padding:24px}nav{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #d8cbb7}nav strong{flex:1}.brand-mark{display:grid;width:34px;height:34px;place-items:center;border-radius:10px;background:#172033;color:white;font-weight:900}button{border:0;border-radius:10px;padding:10px 16px;font-weight:750;cursor:pointer}nav button{background:white;border:1px solid #d8cbb7}.hero{padding:72px 0 42px;max-width:760px}.eyebrow{text-transform:uppercase;letter-spacing:.18em;font-size:11px;font-weight:800;color:#b27618}.hero h1{font-family:Georgia,serif;font-size:clamp(42px,8vw,78px);line-height:.96;letter-spacing:-.045em;margin:12px 0 20px}.hero>p:not(.eyebrow){font-size:18px;line-height:1.7;color:#596273}.actions{display:flex;align-items:center;gap:16px;margin-top:28px}.primary{background:#172033;color:white}.actions span{font-size:13px;color:#687284}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.cards article{background:rgba(255,255,255,.78);border:1px solid #ded3c2;border-radius:18px;padding:22px;box-shadow:0 18px 50px -38px #172033}.cards span{color:#b27618;font-size:12px;font-weight:900}.cards h2{font-family:Georgia,serif;font-size:20px;margin:16px 0 8px}.cards p{font-size:13px;line-height:1.6;color:#687284;margin:0}@media(max-width:700px){.app-shell{padding:16px}.hero{padding-top:50px}.cards{grid-template-columns:1fr}}`,
        javascript: `const status = document.querySelector('#status');
document.querySelector('#primary-action')?.addEventListener('click', () => {
  status.textContent = 'First workflow started';
});
document.querySelector('#refresh')?.addEventListener('click', () => {
  status.textContent = 'Synced just now';
});`,
    };
    return { ...starter, sourceFiles: sourceFilesFromLegacy({ ...starter, name: safeName, description: safeDescription }) };
}

function escapeHtml(value: string) {
    return value.replace(/[&<>'"]/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;",
    }[character] || character));
}

export function buildPreviewDocument(project: { sourceFiles?: unknown; html: string; css: string; javascript: string }) {
    const compiled = project.sourceFiles ? compileBuildSourceFiles(project.sourceFiles) : project;
    const safeScript = compiled.javascript.replace(/<\/script/gi, "<\\/script");
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; media-src blob: data:; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'"><style>${compiled.css}</style></head><body>${compiled.html}<script>window.Nexora={getData:(resource)=>new Promise((resolve)=>{const id=Math.random().toString(36).slice(2);const listener=(event)=>{if(event.data?.type==='nexora:data:response'&&event.data.id===id){window.removeEventListener('message',listener);resolve(event.data.payload)}};window.addEventListener('message',listener);window.parent.postMessage({type:'nexora:data:request',id,resource},'*')})};${safeScript}\n<\/script></body></html>`;
}

export async function createRevision(projectId: string, userId: string, input: {
    html: string;
    css: string;
    javascript: string;
    sourceFiles?: unknown;
    label?: string | null;
    prompt?: string | null;
}) {
    return prisma.$transaction(async (tx) => {
        const aggregate = await tx.buildRevision.aggregate({
            where: { projectId },
            _max: { version: true },
        });
        return tx.buildRevision.create({
            data: {
                projectId,
                createdById: userId,
                version: (aggregate._max.version || 0) + 1,
                label: input.label?.slice(0, 120) || null,
                prompt: input.prompt?.slice(0, 8000) || null,
                html: input.html,
                css: input.css,
                javascript: input.javascript,
                sourceFiles: input.sourceFiles ? normalizeBuildSourceFiles(input.sourceFiles) as unknown as Prisma.InputJsonValue : undefined,
            },
        });
    });
}

export async function loadOrganizationResource(organizationId: string, resource: BuildDataSource): Promise<Prisma.InputJsonValue> {
    if (resource === "organization") {
        const organization = await prisma.organization.findUnique({
            where: { id: organizationId },
            select: {
                id: true, name: true, tagline: true, description: true, logo: true,
                website: true, contactEmail: true, contactPhone: true, location: true,
                boards: true, classLevels: true, subjects: true, languages: true,
            },
        });
        return (organization || {}) as Prisma.InputJsonValue;
    }
    if (resource === "students") {
        return await prisma.student.findMany({
            where: { organizationId },
            take: 250,
            orderBy: { updatedAt: "desc" },
            select: { id: true, studentCode: true, name: true, guardianName: true, classLevel: true, courseEnrolled: true, status: true, tags: true, updatedAt: true },
        }) as Prisma.InputJsonValue;
    }
    if (resource === "operations") {
        return await prisma.operationsRecord.findMany({
            where: { organizationId },
            take: 300,
            orderBy: { updatedAt: "desc" },
            select: { id: true, moduleId: true, title: true, secondary: true, owner: true, status: true, meta: true, metadata: true, updatedAt: true },
        }) as Prisma.InputJsonValue;
    }
    if (resource === "members") {
        return await prisma.user.findMany({
            where: { organizationId, role: { not: "SYSTEM_ADMIN" } },
            take: 250,
            orderBy: { name: "asc" },
            select: { id: true, name: true, email: true, image: true, role: true, designation: true, staffRole: true },
        }) as Prisma.InputJsonValue;
    }
    if (resource === "books") {
        return await prisma.book.findMany({
            where: { organizationId },
            take: 250,
            orderBy: { updatedAt: "desc" },
            select: { id: true, title: true, description: true, category: true, classLevel: true, pageCount: true, uploadedAt: true },
        }) as Prisma.InputJsonValue;
    }
    if (resource === "media") {
        return await prisma.generatedMedia.findMany({
            where: { organizationId, status: "generated" },
            take: 250,
            orderBy: { createdAt: "desc" },
            select: { id: true, prompt: true, type: true, assetUrl: true, aspectRatio: true, createdAt: true },
        }) as Prisma.InputJsonValue;
    }
    return (await prisma.storedAsset.findMany({
        where: { organizationId, status: "COMPLETE" },
        take: 250,
        orderBy: { updatedAt: "desc" },
        select: { id: true, fileName: true, mimeType: true, extension: true, classLevel: true, subject: true, sizeBytes: true, updatedAt: true, completedAt: true },
    })).map((asset) => ({ ...asset, sizeBytes: asset.sizeBytes.toString() })) as Prisma.InputJsonValue;
}
