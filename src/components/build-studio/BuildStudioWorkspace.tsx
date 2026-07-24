"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
    Activity,
    ArrowLeftRight,
    Bot,
    Braces,
    Check,
    ChevronRight,
    Cloud,
    Code2,
    Database,
    ExternalLink,
    Eye,
    FileCode2,
    FileText,
    Folder,
    Globe2,
    KeyRound,
    Loader2,
    Monitor,
    MoreHorizontal,
    Play,
    Plus,
    RefreshCw,
    Rocket,
    Save,
    Settings2,
    ShieldCheck,
    Sparkles,
    Trash2,
    WandSparkles,
    X,
    Zap,
} from "lucide-react";
import { buildPreviewDocument, getBuildSourceFiles, type BuildSourceFile } from "@/lib/build-studio";

type Project = {
    id: string; name: string; description: string | null; projectType: string; projectSubtype: string | null; status: string;
    html: string; css: string; javascript: string; lastPrompt: string | null; aiProvider: string; aiModel: string | null;
    sourceFiles?: BuildSourceFile[] | null;
    dataSources: string[]; connectionIds: string[]; externalData?: unknown; updatedAt: string; publishedAt: string | null;
    integrationRequirements: string[];
    nativeRoute: string | null; nativeSourcePaths: string[];
    _count?: { revisions: number; syncFlows: number };
};
type Connection = {
    id: string; name: string; provider: string; category: "AI" | "DATA"; status: string;
    maskedConfig: { baseUrl?: string | null; model?: string | null; hasApiKey?: boolean; apiKeyHint?: string | null; headerKeys?: string[] };
    lastTestedAt: string | null; lastError: string | null;
};
type Flow = {
    id: string; name: string; projectId: string; connectionId: string; direction: "PULL" | "PUSH";
    resource: string; endpoint: string; enabled: boolean; lastStatus: string; lastMessage: string | null; lastRunAt: string | null;
    project: { id: string; name: string }; connection: { id: string; name: string; provider: string; status: string };
};
type MainView = "builder" | "connections" | "sync";
type NativeSourceFile = { path: string; name: string; language: string; content: string };

const DATA_SOURCES = [
    { id: "organization", label: "Institute profile", detail: "Brand, contact, classes and subjects" },
    { id: "students", label: "Students", detail: "Scoped student directory and status" },
    { id: "operations", label: "Operations", detail: "Classes, tasks, attendance and more" },
    { id: "assets", label: "Documents & media", detail: "Completed organization assets" },
    { id: "members", label: "Staff & members", detail: "Staff directory, roles and designations" },
    { id: "books", label: "Books", detail: "Library catalog, categories and class levels" },
    { id: "media", label: "Generated media", detail: "AI-generated images and videos from Media Studio" },
];

function projectKindLabel(project: Project) {
    const raw = project.projectSubtype || (project.projectType === "PORTAL" ? "INSTITUTE_PORTAL" : project.projectType);
    return raw.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const PROVIDERS = [
    { id: "gemini", label: "Google Gemini", category: "AI", model: "gemini-2.5-flash", baseUrl: "" },
    { id: "openai", label: "OpenAI", category: "AI", model: "gpt-5-mini", baseUrl: "" },
    { id: "anthropic", label: "Anthropic", category: "AI", model: "claude-sonnet-4-5", baseUrl: "" },
    { id: "openai-compatible", label: "OpenAI-compatible AI", category: "AI", model: "", baseUrl: "" },
    { id: "rest", label: "REST API / app", category: "DATA", model: "", baseUrl: "" },
];

async function readJson(response: Response) {
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json?.error || "Something went wrong.");
    return json;
}

function StatusDot({ status }: { status: string }) {
    const tone = status === "CONNECTED" || status === "SUCCESS" ? "bg-emerald-500" : status === "ERROR" ? "bg-red-500" : "bg-amber-400";
    return <span className={`inline-block h-2 w-2 rounded-full ${tone}`} />;
}

export default function BuildStudioWorkspace() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [connections, setConnections] = useState<Connection[]>([]);
    const [flows, setFlows] = useState<Flow[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [view, setView] = useState<MainView>("builder");
    const [loading, setLoading] = useState(true);
    const [createOpen, setCreateOpen] = useState(false);

    const loadAll = useCallback(async () => {
        try {
            const [projectPayload, connectionPayload, flowPayload] = await Promise.all([
                fetch("/api/org/build-studio/projects").then(readJson),
                fetch("/api/org/build-studio/connections").then(readJson),
                fetch("/api/org/build-studio/flows").then(readJson),
            ]);
            setProjects(projectPayload.projects || []);
            setConnections(connectionPayload.connections || []);
            setFlows(flowPayload.flows || []);
            const requestedProject = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("project") : null;
            const requestedExists = projectPayload.projects?.some((project: Project) => project.id === requestedProject);
            setSelectedId((current) => current || (requestedExists ? requestedProject : null) || projectPayload.projects?.[0]?.id || null);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not load Build Studio.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadAll(); }, [loadAll]);
    const selectedProject = projects.find((project) => project.id === selectedId) || null;

    function upsertProject(project: Project) {
        setProjects((current) => [project, ...current.filter((item) => item.id !== project.id)]);
        setSelectedId(project.id);
    }

    if (loading) return <div className="page-container page-container-wide"><div className="h-[72vh] animate-pulse rounded-[28px] border border-parchment-line bg-white" /></div>;

    return (
        <div className="page-container page-container-wide !max-w-[1680px]">
            <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-slate-950 text-white shadow-[0_32px_90px_-52px_rgba(15,23,42,.9)]">
                <header className="flex flex-col gap-5 border-b border-white/10 px-5 py-5 md:px-7 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-center gap-4">
                        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-marigold-500 text-slate-950"><Braces className="h-5 w-5" /></span>
                        <div>
                            <div className="flex items-center gap-2"><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-marigold-300">Nexora Build Studio</p><span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-bold text-emerald-300">Live</span></div>
                            <h1 className="mt-1 text-2xl font-black tracking-[-.035em] text-white">Build your own workspace</h1>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {([
                            ["builder", "Builder", WandSparkles],
                            ["connections", "Connections", KeyRound],
                            ["sync", "Data sync", ArrowLeftRight],
                        ] as const).map(([id, label, Icon]) => (
                            <button key={id} onClick={() => setView(id)} className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition ${view === id ? "border-white bg-white text-slate-950" : "border-white/15 bg-white/[.06] text-slate-300 hover:bg-white/10"}`}>
                                <Icon className="h-4 w-4" />{label}
                            </button>
                        ))}
                        <button onClick={() => setCreateOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-marigold-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-marigold-400"><Plus className="h-4 w-4" />New app</button>
                    </div>
                </header>

                <div className="min-h-[720px] bg-[#f7f3eb] text-slate-950">
                    {view === "builder" ? (
                        <div className="grid min-h-[720px] xl:grid-cols-[250px_minmax(0,1fr)]">
                            <ProjectRail projects={projects} selectedId={selectedId} onSelect={setSelectedId} onCreate={() => setCreateOpen(true)} />
                            {selectedProject ? (
                                <Builder project={selectedProject} connections={connections.filter((item) => item.category === "AI")} onProject={upsertProject} onDeleted={(id) => { setProjects((items) => items.filter((item) => item.id !== id)); setSelectedId(projects.find((item) => item.id !== id)?.id || null); }} />
                            ) : <EmptyProjects onCreate={() => setCreateOpen(true)} />}
                        </div>
                    ) : view === "connections" ? (
                        <Connections connections={connections} onChange={setConnections} />
                    ) : (
                        <SyncCenter projects={projects} connections={connections.filter((item) => item.category === "DATA")} flows={flows} onChange={setFlows} />
                    )}
                </div>
            </section>
            {createOpen ? <CreateProject onClose={() => setCreateOpen(false)} onCreated={(project) => { upsertProject(project); setView("builder"); setCreateOpen(false); }} /> : null}
        </div>
    );
}

function ProjectRail({ projects, selectedId, onSelect, onCreate }: { projects: Project[]; selectedId: string | null; onSelect: (id: string) => void; onCreate: () => void }) {
    return <aside className="border-b border-slate-200 bg-white p-4 xl:border-b-0 xl:border-r">
        <div className="mb-3 flex items-center justify-between px-1"><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-slate-400">Your builds</p><button onClick={onCreate} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"><Plus className="h-4 w-4" /></button></div>
        <div className="flex gap-2 overflow-x-auto xl:block xl:space-y-2 xl:overflow-visible">
            {projects.map((project) => <button key={project.id} onClick={() => onSelect(project.id)} className={`min-w-[210px] rounded-2xl border p-3 text-left transition xl:min-w-0 xl:w-full ${selectedId === project.id ? "border-marigold-300 bg-marigold-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                <div className="flex items-start gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${selectedId === project.id ? "bg-marigold-500 text-slate-950" : "bg-slate-100 text-slate-500"}`}><FileCode2 className="h-4 w-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold text-slate-900">{project.name}</p><p className="mt-1 truncate text-[10px] text-slate-400">{projectKindLabel(project)} · {project.status === "PUBLISHED" ? "Published" : "Draft"} · {new Date(project.updatedAt).toLocaleDateString()}</p></div><ChevronRight className="mt-2 h-3.5 w-3.5 text-slate-300" /></div>
            </button>)}
        </div>
        <div className="mt-5 hidden rounded-2xl border border-slate-200 bg-slate-50 p-3 xl:block"><ShieldCheck className="h-4 w-4 text-emerald-600" /><p className="mt-2 text-[11px] font-bold text-slate-700">Safe preview</p><p className="mt-1 text-[10px] leading-4 text-slate-500">App code runs in an isolated browser sandbox. Credentials stay server-side.</p></div>
    </aside>;
}

function EmptyProjects({ onCreate }: { onCreate: () => void }) {
    return <div className="grid min-h-[620px] place-items-center p-6"><div className="max-w-md text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-marigold-100 text-marigold-700"><Sparkles className="h-7 w-7" /></span><h2 className="mt-5 text-2xl font-black text-slate-950">Your first idea starts here</h2><p className="mt-2 text-sm leading-6 text-slate-500">Create a website, web app, or internal tool. Then describe changes to AI and see them live.</p><button onClick={onCreate} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-xs font-extrabold text-white"><Plus className="h-4 w-4" />Create a workspace</button></div></div>;
}

function Builder({ project, connections, onProject, onDeleted }: { project: Project; connections: Connection[]; onProject: (project: Project) => void; onDeleted: (id: string) => void }) {
    const [draft, setDraft] = useState(project);
    const [panel, setPanel] = useState<"preview" | "code" | "data">(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("panel") === "code" ? "code" : "preview");
    const [prompt, setPrompt] = useState("");
    const [aiConnection, setAiConnection] = useState("");
    const [working, setWorking] = useState<"save" | "ai" | "publish" | null>(null);
    const [buildStatus, setBuildStatus] = useState<string[]>([]);
    const [previewKey, setPreviewKey] = useState(0);
    useEffect(() => setDraft(project), [project]);

    const preview = useMemo(() => buildPreviewDocument(draft), [draft]);
    useEffect(() => {
        const listener = async (event: MessageEvent) => {
            if (event.data?.type !== "nexora:data:request" || !event.source) return;
            const resource = String(event.data.resource || "");
            try {
                const json = await fetch(`/api/org/build-studio/runtime/${project.id}/data?resource=${encodeURIComponent(resource)}`).then(readJson);
                (event.source as Window).postMessage({ type: "nexora:data:response", id: event.data.id, payload: json.data }, "*");
            } catch (error) {
                (event.source as Window).postMessage({ type: "nexora:data:response", id: event.data.id, payload: { error: error instanceof Error ? error.message : "Data unavailable" } }, "*");
            }
        };
        window.addEventListener("message", listener);
        return () => window.removeEventListener("message", listener);
    }, [project.id]);

    async function save(extra?: Record<string, unknown>, success = "Version saved.") {
        setWorking("save");
        try {
            const json = await fetch(`/api/org/build-studio/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceFiles: getBuildSourceFiles(draft), dataSources: draft.dataSources, ...extra }) }).then(readJson);
            onProject(json.project); setDraft(json.project); toast.success(success);
        } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save."); } finally { setWorking(null); }
    }

    async function generate() {
        if (!prompt.trim()) return;
        setWorking("ai");
        setBuildStatus(["Requirements sent securely", "Waiting for the selected AI provider to return project files"]);
        try {
            const json = await fetch(`/api/org/build-studio/projects/${project.id}/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, connectionId: aiConnection || undefined }) }).then(readJson);
            onProject(json.project); setDraft(json.project); setPrompt(""); setPanel("preview"); setBuildStatus(Array.isArray(json.completedStages) ? json.completedStages : ["Project files validated and saved"]); toast.success(json.summary || "Build updated.");
        } catch (error) { setBuildStatus([]); toast.error(error instanceof Error ? error.message : "AI could not update the app."); } finally { setWorking(null); }
    }

    async function togglePublish() {
        setWorking("publish");
        const next = draft.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
        try {
            const json = await fetch(`/api/org/build-studio/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceFiles: getBuildSourceFiles(draft), dataSources: draft.dataSources, status: next, revisionLabel: next === "PUBLISHED" ? "Published version" : "Returned to draft" }) }).then(readJson);
            onProject(json.project); setDraft(json.project); toast.success(next === "PUBLISHED" ? "App marked published." : "App returned to draft.");
        } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update status."); } finally { setWorking(null); }
    }

    async function remove() {
        if (!window.confirm(`Delete ${project.name} and all its versions?`)) return;
        try { await fetch(`/api/org/build-studio/projects/${project.id}`, { method: "DELETE" }).then(readJson); onDeleted(project.id); toast.success("Project deleted."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete."); }
    }

    return <main className="min-w-0 bg-[#f7f3eb]">
        <div className="border-b border-slate-200 bg-white px-4 py-3 md:px-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0"><div className="flex items-center gap-2"><h2 className="truncate text-lg font-black text-slate-950">{draft.name}</h2><span className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${draft.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{draft.status}</span></div><p className="truncate text-[11px] text-slate-400">{draft.description || "Custom Nexora workspace"} · {project._count?.revisions || 1} versions</p></div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">{([["preview", Eye], ["code", Code2], ["data", Database]] as const).map(([id, Icon]) => <button key={id} onClick={() => setPanel(id)} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[10px] font-extrabold capitalize ${panel === id ? "bg-white text-slate-950 shadow-sm" : "text-slate-400"}`}><Icon className="h-3.5 w-3.5" />{id}</button>)}</div>
                    <button onClick={() => void save()} disabled={Boolean(working)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-extrabold text-slate-700 disabled:opacity-50">{working === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save</button>
                    {draft.status === "PUBLISHED" ? <a href={`/custom-apps/${draft.id}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-extrabold text-emerald-700"><ExternalLink className="h-4 w-4" />Open app</a> : null}
                    <button onClick={togglePublish} disabled={Boolean(working)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-3.5 text-[11px] font-extrabold text-white disabled:opacity-50">{working === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}{draft.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button>
                    <button onClick={remove} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
            </div>
        </div>

        <div className="grid min-h-[610px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="min-w-0 p-3 md:p-5">
                {panel === "preview" ? <div className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-[0_24px_70px_-48px_rgba(15,23,42,.7)]"><div className="flex h-11 items-center justify-between border-b border-slate-200 bg-slate-50 px-4"><div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" /></div><div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1 text-[10px] text-slate-400"><ShieldCheck className="h-3 w-3 text-emerald-500" />Sandbox preview</div><button onClick={() => setPreviewKey((key) => key + 1)} className="text-slate-400 hover:text-slate-900"><RefreshCw className="h-3.5 w-3.5" /></button></div><iframe key={previewKey} title={`${draft.name} live preview`} sandbox="allow-scripts" srcDoc={preview} className="h-[590px] w-full bg-white" /></div> : null}
                {panel === "code" ? <CodePanel project={draft} onChange={setDraft} /> : null}
                {panel === "data" ? <DataPanel project={draft} onChange={setDraft} onSave={() => void save({ revisionLabel: "Data sources updated" }, "Linked data updated.")} /> : null}
            </section>
            <aside className="border-t border-slate-200 bg-white p-4 2xl:border-l 2xl:border-t-0">
                <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-marigold-400 to-amber-600 text-white"><Bot className="h-5 w-5" /></span><div><p className="text-sm font-black text-slate-950">Build with AI</p><p className="text-[10px] text-slate-400">Describe it. Watch it change live.</p></div></div>
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3"><label className="text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-400">AI engine</label><select value={aiConnection} onChange={(event) => setAiConnection(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 outline-none"><option value="">Nexora AI · Gemini</option>{connections.map((connection) => <option key={connection.id} value={connection.id}>{connection.name} · {connection.provider}</option>)}</select></div>
                <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Example: Turn this into a student admission dashboard with a searchable lead table, status filters, and a warm premium design." className="mt-3 h-44 w-full resize-none rounded-2xl border border-slate-200 bg-white p-3.5 text-xs leading-5 text-slate-800 outline-none transition focus:border-marigold-300 focus:ring-4 focus:ring-marigold-50" />
                <button onClick={generate} disabled={working === "ai" || !prompt.trim()} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-marigold-500 px-4 py-3 text-xs font-extrabold text-slate-950 disabled:opacity-50">{working === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : <WandSparkles className="h-4 w-4" />}{working === "ai" ? "AI is building…" : "Build this change"}</button>
                {buildStatus.length ? <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"><p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-slate-400">{working === "ai" ? "Current status" : "Completed build stages"}</p><div className="mt-2 space-y-1.5">{buildStatus.map((stage, index) => <p key={`${stage}-${index}`} className="flex items-center gap-2 text-[10px] text-slate-600">{working === "ai" && index === buildStatus.length - 1 ? <Loader2 className="h-3 w-3 animate-spin text-marigold-600" /> : <Check className="h-3 w-3 text-emerald-600" />}{stage}</p>)}</div></div> : null}
                {draft.integrationRequirements?.length ? <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-amber-800">Native integration required</p><ul className="mt-2 space-y-1.5 text-[10px] leading-4 text-amber-900">{draft.integrationRequirements.map((item) => <li key={item}>• {item}</li>)}</ul><p className="mt-2 text-[9px] leading-4 text-amber-700">The preview will not fake these operations.</p></div> : null}
                <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-400">Try asking</p><div className="mt-2 space-y-2">{["Add a mobile navigation and dashboard", "Use linked student data in a table", "Polish the UI and make every button work"].map((suggestion) => <button key={suggestion} onClick={() => setPrompt(suggestion)} className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-left text-[10px] font-semibold text-slate-600 hover:border-marigold-200 hover:bg-marigold-50">{suggestion}<ChevronRight className="h-3 w-3" /></button>)}</div></div>
                <div className="mt-5 rounded-2xl bg-slate-950 p-3.5 text-white"><div className="flex items-center gap-2 text-[10px] font-extrabold"><ShieldCheck className="h-4 w-4 text-emerald-400" />Credentials never enter app code</div><p className="mt-1.5 text-[10px] leading-4 text-slate-400">AI keys and connected-app secrets remain encrypted on the server.</p></div>
            </aside>
        </div>
    </main>;
}

function CodePanel({ project, onChange }: { project: Project; onChange: (project: Project) => void }) {
    const hasNativeSource = Boolean(project.nativeRoute && project.nativeSourcePaths?.length);
    const [mode, setMode] = useState<"generated" | "native">(hasNativeSource ? "native" : "generated");
    const [files, setFiles] = useState<NativeSourceFile[]>([]);
    const [selectedPath, setSelectedPath] = useState("");
    const generatedFiles = getBuildSourceFiles(project);
    const [generatedPath, setGeneratedPath] = useState(generatedFiles[0]?.path || "");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        setMode(project.nativeRoute && project.nativeSourcePaths?.length ? "native" : "generated");
        setFiles([]); setSelectedPath(""); setGeneratedPath("index.html"); setError("");
    }, [project.id, project.nativeRoute, project.nativeSourcePaths]);

    useEffect(() => {
        if (mode !== "native" || !hasNativeSource || files.length || loading) return;
        setLoading(true); setError("");
        fetch(`/api/org/build-studio/projects/${project.id}/source`, { cache: "no-store" })
            .then(readJson)
            .then((json) => {
                const nextFiles = Array.isArray(json.files) ? json.files as NativeSourceFile[] : [];
                setFiles(nextFiles); setSelectedPath(nextFiles[0]?.path || "");
            })
            .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load native project source."))
            .finally(() => setLoading(false));
    }, [files.length, hasNativeSource, loading, mode, project.id]);

    const selectedFile = files.find((file) => file.path === selectedPath) || files[0] || null;
    const selectedGeneratedFile = generatedFiles.find((file) => file.path === generatedPath) || generatedFiles[0];
    function updateGeneratedFile(content: string) {
        const sourceFiles = generatedFiles.map((file) => file.path === selectedGeneratedFile.path ? { ...file, content } : file);
        onChange({ ...project, sourceFiles });
    }
    return <div className="overflow-hidden rounded-[22px] border border-slate-800 bg-[#101722] shadow-xl">
        <div className="flex flex-col gap-2 border-b border-white/10 bg-[#151e2c] p-2 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1">
                <button onClick={() => setMode("generated")} className={`rounded-lg px-3 py-2 text-[10px] font-extrabold ${mode === "generated" ? "bg-white text-slate-950" : "text-slate-400 hover:bg-white/5"}`}>Generated app</button>
                {hasNativeSource ? <button onClick={() => setMode("native")} className={`rounded-lg px-3 py-2 text-[10px] font-extrabold ${mode === "native" ? "bg-marigold-400 text-slate-950" : "text-slate-400 hover:bg-white/5"}`}>Native project · {project.nativeSourcePaths.length} files</button> : null}
            </div>
            {project.nativeRoute ? <a href={project.nativeRoute} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 self-start rounded-lg border border-white/10 px-3 py-2 text-[9px] font-extrabold text-emerald-300"><ExternalLink className="h-3.5 w-3.5" />Open running workspace</a> : null}
        </div>
        {mode === "generated" ? <>
            <div className="grid min-h-[590px] md:grid-cols-[230px_minmax(0,1fr)]">
                <aside className="border-b border-white/10 bg-[#0d1420] p-3 md:border-b-0 md:border-r"><p className="flex items-center gap-2 px-2 text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-500"><Folder className="h-3.5 w-3.5" />Saved project files</p><div className="mt-3 flex gap-2 overflow-x-auto md:block md:space-y-1 md:overflow-visible">{generatedFiles.map((file) => <button key={file.path} onClick={() => setGeneratedPath(file.path)} title={file.path} className={`min-w-[190px] rounded-lg px-3 py-2.5 text-left font-mono text-[9px] md:min-w-0 md:w-full ${selectedGeneratedFile?.path === file.path ? "bg-marigold-400 text-slate-950" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}><span className="flex items-center gap-2 truncate"><FileText className="h-3 w-3 shrink-0" />{file.path}</span><span className={`mt-1 block text-[8px] uppercase ${selectedGeneratedFile?.path === file.path ? "text-slate-700" : "text-slate-600"}`}>{file.language}</span></button>)}</div></aside>
                <div className="min-w-0"><div className="flex h-10 items-center justify-between border-b border-white/10 px-4"><span className="truncate font-mono text-[9px] text-slate-400">{selectedGeneratedFile?.path}</span><span className="rounded bg-emerald-400/10 px-2 py-1 text-[8px] font-bold uppercase text-emerald-300">Saved on version</span></div><textarea spellCheck={false} value={selectedGeneratedFile?.content || ""} onChange={(event) => updateGeneratedFile(event.target.value)} className="h-[550px] w-full resize-none bg-transparent p-5 font-mono text-[11px] leading-5 text-slate-200 outline-none" /></div>
            </div>
        </> : <div className="grid min-h-[590px] md:grid-cols-[230px_minmax(0,1fr)]">
            <aside className="border-b border-white/10 bg-[#0d1420] p-3 md:border-b-0 md:border-r"><p className="px-2 text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-500">Server-linked source</p><div className="mt-3 flex gap-2 overflow-x-auto md:block md:space-y-1 md:overflow-visible">{files.map((file) => <button key={file.path} onClick={() => setSelectedPath(file.path)} title={file.path} className={`min-w-[190px] rounded-lg px-3 py-2.5 text-left font-mono text-[9px] md:min-w-0 md:w-full ${selectedFile?.path === file.path ? "bg-marigold-400 text-slate-950" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}><span className="block truncate">{file.name}</span><span className={`mt-1 block truncate text-[8px] ${selectedFile?.path === file.path ? "text-slate-700" : "text-slate-600"}`}>{file.path}</span></button>)}</div></aside>
            <div className="min-w-0">{loading ? <div className="grid h-[590px] place-items-center"><div className="text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-marigold-300" /><p className="mt-2 text-[10px] text-slate-500">Loading actual project files…</p></div></div> : error ? <div className="p-6 text-xs text-red-300">{error}</div> : selectedFile ? <><div className="flex h-10 items-center justify-between border-b border-white/10 px-4"><span className="truncate font-mono text-[9px] text-slate-400">{selectedFile.path}</span><span className="rounded bg-white/5 px-2 py-1 text-[8px] font-bold uppercase text-slate-500">Read only</span></div><textarea readOnly spellCheck={false} value={selectedFile.content} className="h-[550px] w-full resize-none bg-transparent p-5 font-mono text-[11px] leading-5 text-slate-200 outline-none" /></> : <div className="grid h-[590px] place-items-center text-xs text-slate-500">No native source files linked.</div>}</div>
        </div>}
    </div>;
}

function DataPanel({ project, onChange, onSave }: { project: Project; onChange: (project: Project) => void; onSave: () => void }) {
    return <div className="rounded-[22px] border border-slate-200 bg-white p-5 md:p-7"><div className="flex flex-col gap-3 border-b border-slate-100 pb-5 md:flex-row md:items-center md:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-marigold-600">Live data bridge</p><h3 className="mt-1 text-2xl font-black text-slate-950">Choose what this app can read</h3><p className="mt-1 text-xs text-slate-500">Access stays inside this organization and is checked again on every request.</p></div><button onClick={onSave} className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-extrabold text-white"><Save className="h-4 w-4" />Save links</button></div><div className="mt-5 grid gap-3 md:grid-cols-2">{DATA_SOURCES.map((source) => { const active = project.dataSources.includes(source.id); return <button key={source.id} onClick={() => onChange({ ...project, dataSources: active ? project.dataSources.filter((id) => id !== source.id) : [...project.dataSources, source.id] })} className={`flex items-start gap-3 rounded-2xl border p-4 text-left ${active ? "border-marigold-300 bg-marigold-50" : "border-slate-200 bg-white"}`}><span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? "bg-marigold-500 text-slate-950" : "bg-slate-100 text-slate-400"}`}><Database className="h-4 w-4" /></span><span className="flex-1"><strong className="text-xs text-slate-900">{source.label}</strong><span className="mt-1 block text-[10px] leading-4 text-slate-500">{source.detail}</span></span><span className={`grid h-5 w-5 place-items-center rounded-full border ${active ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"}`}>{active ? <Check className="h-3 w-3" /> : null}</span></button>; })}</div><div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4"><p className="font-mono text-[11px] text-slate-600">const students = await window.Nexora.getData(&quot;students&quot;);</p><p className="mt-2 text-[10px] text-slate-400">AI automatically uses this bridge when you ask for linked data.</p></div></div>;
}

function CreateProject({ onClose, onCreated }: { onClose: () => void; onCreated: (project: Project) => void }) {
    const [name, setName] = useState(""); const [description, setDescription] = useState(""); const [type, setType] = useState("WEB_APP"); const [subtype, setSubtype] = useState(""); const [saving, setSaving] = useState(false);
    async function create() { if (!name.trim()) return; setSaving(true); try { const json = await fetch("/api/org/build-studio/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description, projectType: type, projectSubtype: subtype || undefined }) }).then(readJson); onCreated(json.project); toast.success("Workspace created."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create project."); } finally { setSaving(false); } }
    return <Modal title="Create a build workspace" subtitle="Choose the product shape first; portals are available as focused templates." onClose={onClose}><div className="space-y-4"><label className="block text-xs font-bold text-slate-700">App name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Admissions command desk" className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-marigold-300" /></label><label className="block text-xs font-bold text-slate-700">What should it do?<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Track admission leads, follow-ups, and counselor workload." className="mt-2 h-24 w-full resize-none rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-marigold-300" /></label><div><p className="text-xs font-bold text-slate-700">Product type</p><div className="mt-2 grid grid-cols-3 gap-2">{[["WEBSITE", "Website", Globe2], ["WEB_APP", "Web app", Monitor], ["INTERNAL_TOOL", "Internal tool", Settings2]].map(([id, label, Icon]) => <button key={id as string} onClick={() => setType(id as string)} className={`rounded-xl border p-3 text-center text-[10px] font-extrabold ${type === id ? "border-marigold-300 bg-marigold-50 text-slate-950" : "border-slate-200 text-slate-500"}`}><Icon className="mx-auto mb-2 h-4 w-4" />{label as string}</button>)}</div></div><label className="block text-xs font-bold text-slate-700">Start from a portal template <span className="font-normal text-slate-400">(optional)</span><select value={subtype} onChange={(event) => setSubtype(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm"><option value="">No portal template</option>{["Student portal", "Staff portal", "Parent portal", "Institute portal", "Admin portal", "Customer portal"].map((option) => <option key={option} value={option.toUpperCase().replaceAll(" ", "_")}>{option}</option>)}</select></label><button onClick={create} disabled={saving || !name.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Create workspace</button></div></Modal>;
}

function Connections({ connections, onChange }: { connections: Connection[]; onChange: (items: Connection[]) => void }) {
    const [open, setOpen] = useState(false); const [testing, setTesting] = useState<string | null>(null);
    async function test(id: string) { setTesting(id); try { await fetch(`/api/org/build-studio/connections/${id}/test`, { method: "POST" }).then(readJson); onChange(connections.map((item) => item.id === id ? { ...item, status: "CONNECTED", lastError: null, lastTestedAt: new Date().toISOString() } : item)); toast.success("Connection verified."); } catch (error) { onChange(connections.map((item) => item.id === id ? { ...item, status: "ERROR", lastError: error instanceof Error ? error.message : "Test failed" } : item)); toast.error(error instanceof Error ? error.message : "Connection test failed."); } finally { setTesting(null); } }
    async function remove(id: string) { if (!window.confirm("Remove this connection and its sync flows?")) return; try { await fetch(`/api/org/build-studio/connections/${id}`, { method: "DELETE" }).then(readJson); onChange(connections.filter((item) => item.id !== id)); toast.success("Connection removed."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove connection."); } }
    return <div className="p-5 md:p-8"><div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-marigold-600">Credential vault</p><h2 className="mt-2 text-3xl font-black text-slate-950">Connect AI, apps and APIs</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Bring your own AI provider or connect any HTTPS REST API. Secrets are AES-GCM encrypted and never returned to the browser.</p></div><button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white"><Plus className="h-4 w-4" />Add connection</button></div>
        <div className="mt-7 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{connections.map((connection) => <article key={connection.id} className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_18px_55px_-44px_rgba(15,23,42,.5)]"><div className="flex items-start justify-between"><span className={`grid h-11 w-11 place-items-center rounded-2xl ${connection.category === "AI" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>{connection.category === "AI" ? <Bot className="h-5 w-5" /> : <Cloud className="h-5 w-5" />}</span><span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-extrabold text-slate-600"><StatusDot status={connection.status} />{connection.status.replaceAll("_", " ")}</span></div><h3 className="mt-4 text-base font-black text-slate-950">{connection.name}</h3><p className="mt-1 text-[11px] font-bold uppercase tracking-[.12em] text-slate-400">{connection.provider}</p><div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-[10px] text-slate-500"><p className="truncate"><strong className="text-slate-700">Model:</strong> {connection.maskedConfig.model || "Not set"}</p><p className="truncate"><strong className="text-slate-700">URL:</strong> {connection.maskedConfig.baseUrl || "Provider default"}</p><p><strong className="text-slate-700">Secret:</strong> {connection.maskedConfig.apiKeyHint || (connection.maskedConfig.hasApiKey ? "Saved" : "None")}</p></div>{connection.lastError ? <p className="mt-3 line-clamp-2 text-[10px] leading-4 text-red-600">{connection.lastError}</p> : null}<div className="mt-4 flex gap-2"><button onClick={() => test(connection.id)} disabled={testing === connection.id} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-[10px] font-extrabold text-slate-700">{testing === connection.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}Test</button><button onClick={() => remove(connection.id)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button></div></article>)}{!connections.length ? <div className="col-span-full rounded-[22px] border border-dashed border-slate-300 bg-white p-10 text-center"><KeyRound className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-3 text-sm font-black text-slate-800">No connections yet</p><p className="mt-1 text-xs text-slate-400">Add an AI key or REST API to begin.</p></div> : null}</div>{open ? <CreateConnection onClose={() => setOpen(false)} onCreated={(connection) => { onChange([connection, ...connections]); setOpen(false); }} /> : null}</div>;
}

function CreateConnection({ onClose, onCreated }: { onClose: () => void; onCreated: (connection: Connection) => void }) {
    const [provider, setProvider] = useState("gemini"); const [name, setName] = useState(""); const [apiKey, setApiKey] = useState(""); const [baseUrl, setBaseUrl] = useState(""); const [model, setModel] = useState("gemini-2.5-flash"); const [saving, setSaving] = useState(false); const selected = PROVIDERS.find((item) => item.id === provider)!;
    function choose(id: string) { const item = PROVIDERS.find((entry) => entry.id === id)!; setProvider(id); setModel(item.model); setBaseUrl(item.baseUrl); if (!name || PROVIDERS.some((entry) => entry.label === name)) setName(item.label); }
    async function save() { setSaving(true); try { const json = await fetch("/api/org/build-studio/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, name, apiKey, baseUrl, model }) }).then(readJson); onCreated(json.connection); toast.success("Connection saved securely."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save connection."); } finally { setSaving(false); } }
    return <Modal title="Add a secure connection" subtitle="Nexora encrypts secrets before they reach the database." onClose={onClose}><div className="space-y-4"><label className="block text-xs font-bold text-slate-700">Provider<select value={provider} onChange={(event) => choose(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none">{PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="block text-xs font-bold text-slate-700">Connection name<input value={name} onChange={(event) => setName(event.target.value)} placeholder={selected.label} className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none" /></label><label className="block text-xs font-bold text-slate-700">{selected.category === "AI" ? "API key" : "Bearer token (optional)"}<input type="password" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Stored encrypted" className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 font-mono text-sm outline-none" /></label>{provider === "rest" || provider === "openai-compatible" ? <label className="block text-xs font-bold text-slate-700">Base URL<input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://api.example.com/v1/" className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none" /></label> : null}{selected.category === "AI" ? <label className="block text-xs font-bold text-slate-700">Model<input value={model} onChange={(event) => setModel(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none" /></label> : null}<div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-3 text-[10px] leading-4 text-emerald-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Only a masked hint is shown later. The complete secret is decrypted only for server-side provider calls.</div><button onClick={save} disabled={saving || !name.trim() || (selected.category === "AI" && !apiKey.trim()) || (provider === "rest" && !baseUrl.trim())} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Save encrypted connection</button></div></Modal>;
}

function SyncCenter({ projects, connections, flows, onChange }: { projects: Project[]; connections: Connection[]; flows: Flow[]; onChange: (flows: Flow[]) => void }) {
    const [open, setOpen] = useState(false); const [running, setRunning] = useState<string | null>(null);
    async function run(id: string) { setRunning(id); try { const json = await fetch(`/api/org/build-studio/flows/${id}/run`, { method: "POST" }).then(readJson); onChange(flows.map((flow) => flow.id === id ? { ...flow, ...json.flow } : flow)); toast.success(json.message || "Sync complete."); } catch (error) { onChange(flows.map((flow) => flow.id === id ? { ...flow, lastStatus: "ERROR", lastMessage: error instanceof Error ? error.message : "Sync failed", lastRunAt: new Date().toISOString() } : flow)); toast.error(error instanceof Error ? error.message : "Sync failed."); } finally { setRunning(null); } }
    async function remove(id: string) { if (!window.confirm("Delete this sync flow?")) return; try { await fetch(`/api/org/build-studio/flows/${id}`, { method: "DELETE" }).then(readJson); onChange(flows.filter((flow) => flow.id !== id)); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove flow."); } }
    return <div className="p-5 md:p-8"><div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-marigold-600">Integration command center</p><h2 className="mt-2 text-3xl font-black text-slate-950">Move data between Nexora and your apps</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Pull external JSON into a custom app, or push an approved Nexora resource to a connected HTTPS API. Every run is explicit, scoped, and logged.</p></div><button onClick={() => setOpen(true)} disabled={!projects.length || !connections.length} className="inline-flex items-center gap-2 self-start rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white disabled:opacity-40"><Plus className="h-4 w-4" />New sync flow</button></div>
        <div className="mt-7 grid gap-4 lg:grid-cols-2">{flows.map((flow) => <article key={flow.id} className="rounded-[22px] border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><StatusDot status={flow.lastStatus} /><h3 className="text-base font-black text-slate-950">{flow.name}</h3></div><p className="mt-1 text-[10px] uppercase tracking-[.13em] text-slate-400">{flow.direction} · {flow.lastStatus.replaceAll("_", " ")}</p></div><button onClick={() => remove(flow.id)} className="text-slate-300 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div><div className="mt-5 flex items-center gap-3"><div className="min-w-0 flex-1 rounded-xl bg-slate-50 p-3"><p className="text-[9px] font-extrabold uppercase tracking-[.13em] text-slate-400">{flow.direction === "PULL" ? "From" : "From Nexora"}</p><p className="mt-1 truncate text-xs font-bold text-slate-800">{flow.direction === "PULL" ? flow.connection.name : flow.resource}</p></div><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-marigold-100 text-marigold-700"><ArrowLeftRight className="h-4 w-4" /></span><div className="min-w-0 flex-1 rounded-xl bg-slate-50 p-3"><p className="text-[9px] font-extrabold uppercase tracking-[.13em] text-slate-400">{flow.direction === "PULL" ? "Into" : "To"}</p><p className="mt-1 truncate text-xs font-bold text-slate-800">{flow.direction === "PULL" ? flow.project.name : flow.connection.name}</p></div></div><p className="mt-3 truncate rounded-lg bg-slate-50 px-3 py-2 font-mono text-[9px] text-slate-500">{flow.endpoint || "/"}</p>{flow.lastMessage ? <p className={`mt-3 text-[10px] leading-4 ${flow.lastStatus === "ERROR" ? "text-red-600" : "text-slate-500"}`}>{flow.lastMessage}</p> : null}<button onClick={() => run(flow.id)} disabled={running === flow.id} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-[10px] font-extrabold text-slate-700 hover:border-marigold-300 hover:bg-marigold-50">{running === flow.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}Run sync now</button></article>)}{!flows.length ? <div className="col-span-full rounded-[22px] border border-dashed border-slate-300 bg-white p-10 text-center"><ArrowLeftRight className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-3 text-sm font-black text-slate-800">No sync flows yet</p><p className="mt-1 text-xs text-slate-400">Connect a REST API, then create a scoped pull or push flow.</p></div> : null}</div>{open ? <CreateFlow projects={projects} connections={connections} onClose={() => setOpen(false)} onCreated={(flow) => { onChange([flow, ...flows]); setOpen(false); }} /> : null}</div>;
}

function CreateFlow({ projects, connections, onClose, onCreated }: { projects: Project[]; connections: Connection[]; onClose: () => void; onCreated: (flow: Flow) => void }) {
    const [name, setName] = useState(""); const [projectId, setProjectId] = useState(projects[0]?.id || ""); const [connectionId, setConnectionId] = useState(connections[0]?.id || ""); const [direction, setDirection] = useState<"PULL" | "PUSH">("PULL"); const [resource, setResource] = useState("organization"); const [endpoint, setEndpoint] = useState(""); const [saving, setSaving] = useState(false);
    async function save() { setSaving(true); try { const json = await fetch("/api/org/build-studio/flows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, projectId, connectionId, direction, resource, endpoint }) }).then(readJson); onCreated(json.flow); toast.success("Sync flow created."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create flow."); } finally { setSaving(false); } }
    return <Modal title="Create a data sync" subtitle="Choose one direction and keep the data boundary explicit." onClose={onClose}><div className="space-y-4"><label className="block text-xs font-bold text-slate-700">Flow name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Pull website enquiries" className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none" /></label><div className="grid grid-cols-2 gap-2">{(["PULL", "PUSH"] as const).map((item) => <button key={item} onClick={() => setDirection(item)} className={`rounded-xl border p-3 text-xs font-extrabold ${direction === item ? "border-marigold-300 bg-marigold-50" : "border-slate-200 text-slate-500"}`}>{item === "PULL" ? "External → app" : "Nexora → external"}</button>)}</div><label className="block text-xs font-bold text-slate-700">Custom app<select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm">{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label className="block text-xs font-bold text-slate-700">Connected API<select value={connectionId} onChange={(event) => setConnectionId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm">{connections.map((connection) => <option key={connection.id} value={connection.id}>{connection.name}</option>)}</select></label>{direction === "PUSH" ? <label className="block text-xs font-bold text-slate-700">Nexora resource<select value={resource} onChange={(event) => setResource(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm">{DATA_SOURCES.map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}</select></label> : null}<label className="block text-xs font-bold text-slate-700">API endpoint<input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder="leads or /webhooks/nexora" className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-3 font-mono text-sm outline-none" /></label><button onClick={save} disabled={saving || !name.trim() || !projectId || !connectionId} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}Create sync flow</button></div></Modal>;
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
    return <div className="fixed inset-0 z-[300] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-white/20 bg-white shadow-[0_40px_120px_-35px_rgba(15,23,42,.8)]"><header className="flex items-start justify-between border-b border-slate-100 p-5"><div><h2 className="text-xl font-black text-slate-950">{title}</h2><p className="mt-1 text-xs text-slate-500">{subtitle}</p></div><button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button></header><div className="p-5">{children}</div></div></div>;
}
