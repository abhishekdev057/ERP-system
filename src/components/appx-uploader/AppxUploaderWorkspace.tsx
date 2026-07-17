"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import toast from "react-hot-toast";
import {
    AlertTriangle, CheckCircle2, ChevronRight, CircleDashed, CloudUpload, Database,
    FileVideo2, KeyRound, Loader2, LockKeyhole, Play, RefreshCw, Save, Settings2, Tags, UploadCloud,
} from "lucide-react";

type Video = {
    assetKey: string; name: string; description?: string; source: string; size?: number;
    previewUrl?: string; inferredSubject: string | null; queued: boolean; updatedAt: string;
};
type Job = {
    id: string; assetKey: string; fileName: string; title: string; subject: string | null;
    status: string; progress: number; attempts: number; remoteId: string | null; remoteUrl: string | null;
    lastError: string | null; updatedAt: string;
};
type Mapping = { id: string; subject: string; remoteCourseId: string; remoteSectionId: string | null };
type Dashboard = {
    organization: { name: string; subjects: string[] };
    videos: Video[]; jobs: Job[]; mappings: Mapping[];
    connection: null | { id: string; status: string; maskedConfig: Record<string, unknown>; lastTestedAt: string | null; lastError: string | null };
};
type Tab = "sources" | "classification" | "queue" | "connection";

async function jsonRequest(body?: Record<string, unknown>) {
    const response = await fetch("/api/appx-uploader", body ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    } : { cache: "no-store" });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json.error || "APPX Uploader request failed.");
    return json;
}

function prettyBytes(value?: number) {
    if (!value) return "Size unavailable";
    const units = ["B", "KB", "MB", "GB"];
    let size = value; let unit = 0;
    while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
    return `${size.toFixed(unit > 1 ? 1 : 0)} ${units[unit]}`;
}

function statusTone(status: string) {
    if (status === "COMPLETE" || status === "CONNECTED") return "bg-emerald-100 text-emerald-700";
    if (status === "FAILED" || status === "ERROR" || status === "EXPIRED") return "bg-red-100 text-red-700";
    if (status === "WAITING_FOR_SESSION") return "bg-amber-100 text-amber-800";
    if (status === "UPLOADING") return "bg-sky-100 text-sky-700";
    if (status === "NEEDS_CLASSIFICATION") return "bg-amber-100 text-amber-800";
    return "bg-slate-100 text-slate-600";
}

export function AppxUploaderWorkspace() {
    const [data, setData] = useState<Dashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<Tab>("sources");
    const [selected, setSelected] = useState<string[]>([]);
    const [working, setWorking] = useState<string | null>(null);

    const load = useCallback(async (quiet = false) => {
        if (!quiet) setLoading(true);
        try { setData(await jsonRequest()); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Could not load APPX Uploader."); }
        finally { if (!quiet) setLoading(false); }
    }, []);
    useEffect(() => { void load(); }, [load]);
    const connectionId = data?.connection?.id;
    const connectionStatus = data?.connection?.status;
    useEffect(() => {
        if (!connectionId || connectionStatus !== "CONNECTED") return;
        const keepAlive = async () => {
            if (document.visibilityState !== "visible") return;
            try { await jsonRequest({ action: "keep-alive" }); await load(true); }
            catch { await load(true); }
        };
        const timer = window.setInterval(() => void keepAlive(), 10 * 60 * 1000);
        const onVisibility = () => { if (document.visibilityState === "visible") void keepAlive(); };
        document.addEventListener("visibilitychange", onVisibility);
        return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
    }, [connectionId, connectionStatus, load]);

    const counts = useMemo(() => ({
        sources: data?.videos.length || 0,
        classification: data?.jobs.filter((job) => job.status === "NEEDS_CLASSIFICATION").length || 0,
        queue: data?.jobs.filter((job) => job.status !== "NEEDS_CLASSIFICATION").length || 0,
    }), [data]);

    async function queueSelected() {
        setWorking("queue");
        try {
            const result = await jsonRequest({ action: "queue", assetKeys: selected });
            toast.success(`${result.queued} video${result.queued === 1 ? "" : "s"} added to the real queue.`);
            setSelected([]); await load(true); setTab("classification");
        } catch (error) { toast.error(error instanceof Error ? error.message : "Could not queue videos."); }
        finally { setWorking(null); }
    }

    if (loading || !data) return <div className="h-[560px] animate-pulse rounded-[28px] border border-slate-200 bg-white" />;

    return <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_28px_85px_-58px_rgba(15,23,42,.65)]">
        <header className="border-b border-slate-200 bg-slate-950 px-5 py-5 text-white md:px-7">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div><div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.17em] text-marigold-300"><LockKeyhole className="h-3.5 w-3.5" />{data.organization.name} · isolated workspace</div><h2 className="mt-2 text-2xl font-black text-white">Video publishing command desk</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Only real organization videos appear here. Credentials stay server-side, and uploads cannot report success unless APPX confirms the verified workflow.</p></div>
                <div className="grid grid-cols-3 gap-2 text-center"><Metric label="Videos" value={counts.sources} /><Metric label="Review" value={counts.classification} /><Metric label="Ready/done" value={counts.queue} /></div>
            </div>
        </header>
        <nav className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 md:px-5">
            {([ ["sources", "Source videos", Database, counts.sources], ["classification", "Needs classification", Tags, counts.classification], ["queue", "Upload queue", CloudUpload, counts.queue], ["connection", "APPX connection", Settings2, data.connection?.status === "CONNECTED" ? "Ready" : "Setup"] ] as const).map(([id, label, Icon, count]) => <button key={id} onClick={() => setTab(id)} className={`inline-flex min-h-14 shrink-0 items-center gap-2 border-b-2 px-4 text-[11px] font-extrabold ${tab === id ? "border-marigold-500 text-slate-950" : "border-transparent text-slate-400"}`}><Icon className="h-4 w-4" />{label}<span className="rounded-full bg-white px-2 py-0.5 text-[9px] text-slate-500 shadow-sm">{count}</span></button>)}
            <button onClick={() => void load()} className="ml-auto grid w-11 shrink-0 place-items-center text-slate-400 hover:text-slate-900" title="Refresh real data"><RefreshCw className="h-4 w-4" /></button>
        </nav>
        <div className="min-h-[520px] bg-[#faf8f3] p-4 md:p-6">
            {tab === "sources" ? <Sources videos={data.videos} selected={selected} setSelected={setSelected} onQueue={queueSelected} working={working === "queue"} /> : null}
            {tab === "classification" ? <Classification jobs={data.jobs.filter((job) => job.status === "NEEDS_CLASSIFICATION")} subjects={data.organization.subjects} onChanged={() => load(true)} /> : null}
            {tab === "queue" ? <Queue jobs={data.jobs.filter((job) => job.status !== "NEEDS_CLASSIFICATION")} mappings={data.mappings} connectionReady={data.connection?.status === "CONNECTED" && data.connection.maskedConfig.workflowConfigured === true} onChanged={() => load(true)} onConnection={() => setTab("connection")} /> : null}
            {tab === "connection" ? <ConnectionPanel dashboard={data} onChanged={() => load(true)} /> : null}
        </div>
    </section>;
}

function Metric({ label, value }: { label: string; value: number }) {
    return <div className="min-w-[74px] rounded-xl border border-white/10 bg-white/[.06] px-3 py-2"><strong className="block text-lg text-white">{value}</strong><span className="text-[8px] font-bold uppercase tracking-[.12em] text-slate-400">{label}</span></div>;
}

function Sources({ videos, selected, setSelected, onQueue, working }: { videos: Video[]; selected: string[]; setSelected: (items: string[]) => void; onQueue: () => void; working: boolean }) {
    const available = videos.filter((video) => !video.queued);
    if (!videos.length) return <Empty icon={FileVideo2} title="No organization videos yet" description="Upload a video to Documents & Media or generate one in Media Studio. Personal files outside Nexora are never scanned automatically."><Link href="/org/assets" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white"><UploadCloud className="h-4 w-4" />Upload videos</Link></Empty>;
    return <div><div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-marigold-700">Real source library</p><h3 className="mt-1 text-2xl font-black text-slate-950">Choose videos to classify</h3><p className="mt-1 text-xs text-slate-500">Generated media and completed uploads from this organization only.</p></div><button onClick={onQueue} disabled={!selected.length || working} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-xs font-extrabold text-white disabled:opacity-40">{working ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}Queue {selected.length || "selected"}</button></div>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{videos.map((video) => { const active = selected.includes(video.assetKey); return <button key={video.assetKey} disabled={video.queued} onClick={() => setSelected(active ? selected.filter((key) => key !== video.assetKey) : [...selected, video.assetKey])} className={`rounded-2xl border bg-white p-4 text-left transition ${video.queued ? "border-slate-200 opacity-60" : active ? "border-marigold-400 ring-4 ring-marigold-100" : "border-slate-200 hover:border-slate-300"}`}><div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><FileVideo2 className="h-5 w-5" /></span><div className="min-w-0"><h4 className="line-clamp-2 text-xs font-black text-slate-900">{video.name}</h4><p className="mt-1 text-[10px] text-slate-400">{video.source} · {prettyBytes(video.size)}</p></div></div><div className="mt-4 flex items-center justify-between"><span className={`rounded-full px-2.5 py-1 text-[9px] font-extrabold ${video.inferredSubject ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>{video.inferredSubject || "Subject not found"}</span><span className="text-[9px] font-bold text-slate-400">{video.queued ? "Already queued" : active ? "Selected" : "Select"}</span></div></button>; })}</div>
        {!available.length ? <p className="mt-4 text-center text-xs text-slate-400">Every available video is already in the queue.</p> : null}
    </div>;
}

function Classification({ jobs, subjects, onChanged }: { jobs: Job[]; subjects: string[]; onChanged: () => Promise<void> | void }) {
    if (!jobs.length) return <Empty icon={CheckCircle2} title="Classification inbox is clear" description="Videos whose subject cannot be inferred will appear here. Nothing is auto-assigned to the wrong course." />;
    return <div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-amber-700">Manual review</p><h3 className="mt-1 text-2xl font-black text-slate-950">Assign videos without a subject</h3><div className="mt-5 space-y-3">{jobs.map((job) => <JobEditor key={job.id} job={job} subjects={subjects} onChanged={onChanged} />)}</div></div>;
}

function JobEditor({ job, subjects, onChanged }: { job: Job; subjects: string[]; onChanged: () => Promise<void> | void }) {
    const [title, setTitle] = useState(job.title); const [subject, setSubject] = useState(job.subject || ""); const [saving, setSaving] = useState(false);
    async function save() { setSaving(true); try { await jsonRequest({ action: "update-job", jobId: job.id, title, subject }); toast.success("Video classified."); await onChanged(); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not classify video."); } finally { setSaving(false); } }
    return <article className="rounded-2xl border border-amber-200 bg-white p-4"><div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px_auto]"><label className="text-[10px] font-extrabold text-slate-600">Video title<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium outline-none focus:border-marigold-300" /></label><label className="text-[10px] font-extrabold text-slate-600">Subject<input list="appx-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Agriculture" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-marigold-300" /><datalist id="appx-subjects">{subjects.map((item) => <option key={item} value={item} />)}</datalist></label><button onClick={save} disabled={!subject.trim() || !title.trim() || saving} className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-[10px] font-extrabold text-white disabled:opacity-40">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save</button></div><p className="mt-2 truncate text-[9px] text-slate-400">Source: {job.fileName}</p></article>;
}

function Queue({ jobs, mappings, connectionReady, onChanged, onConnection }: { jobs: Job[]; mappings: Mapping[]; connectionReady: boolean; onChanged: () => Promise<void> | void; onConnection: () => void }) {
    const [running, setRunning] = useState<string | null>(null);
    async function upload(job: Job) { setRunning(job.id); try { await jsonRequest({ action: "upload", jobId: job.id }); toast.success(`${job.title} uploaded after APPX confirmation.`); await onChanged(); } catch (error) { toast.error(error instanceof Error ? error.message : "Upload failed."); await onChanged(); } finally { setRunning(null); } }
    if (!jobs.length) return <Empty icon={CircleDashed} title="Upload queue is empty" description="Select real videos from Source videos, then classify anything that needs review." />;
    return <div><div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-sky-700">Verified execution</p><h3 className="mt-1 text-2xl font-black text-slate-950">Ready, active and completed uploads</h3></div>{!connectionReady ? <button onClick={onConnection} className="inline-flex items-center gap-2 rounded-xl bg-amber-100 px-4 py-2.5 text-[10px] font-extrabold text-amber-900"><KeyRound className="h-4 w-4" />Finish APPX setup</button> : null}</div><div className="mt-5 space-y-3">{jobs.map((job) => { const mapped = mappings.some((item) => item.subject.toLowerCase() === job.subject?.toLowerCase()); const canRun = connectionReady && mapped && !["UPLOADING", "COMPLETE"].includes(job.status); return <article key={job.id} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-col gap-4 md:flex-row md:items-center"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700"><FileVideo2 className="h-5 w-5" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="truncate text-xs font-black text-slate-950">{job.title}</h4><span className={`rounded-full px-2 py-0.5 text-[8px] font-extrabold ${statusTone(job.status)}`}>{job.status.replaceAll("_", " ")}</span></div><p className="mt-1 text-[10px] text-slate-400">{job.subject} · {mapped ? "APPX course mapped" : "Course mapping required"} · attempt {job.attempts}</p>{job.lastError ? <p className="mt-2 text-[10px] leading-4 text-red-600">{job.lastError}</p> : null}{job.status === "UPLOADING" ? <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-sky-500" style={{ width: `${job.progress}%` }} /></div> : null}</div>{job.remoteUrl ? <a href={job.remoteUrl} target="_blank" rel="noreferrer" className="text-[10px] font-extrabold text-sky-700">Open APPX</a> : <button onClick={() => upload(job)} disabled={!canRun || running === job.id} title={!connectionReady ? "Connect APPX first" : !mapped ? "Map this subject to an APPX course first" : undefined} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-[10px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-35">{running === job.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}{job.status === "FAILED" ? "Retry" : "Upload"}</button>}</div></article>; })}</div></div>;
}

function ConnectionPanel({ dashboard, onChanged }: { dashboard: Dashboard; onChanged: () => Promise<void> | void }) {
    const masked = dashboard.connection?.maskedConfig || {};
    const savedWorkflow = (masked.workflow && typeof masked.workflow === "object" ? masked.workflow : {}) as Record<string, unknown>;
    const [baseUrl, setBaseUrl] = useState(String(masked.baseUrl || ""));
    const [cookie, setCookie] = useState("");
    const [authCheckPath, setAuthCheckPath] = useState(String(masked.authCheckPath || ""));
    const [keepAlivePath, setKeepAlivePath] = useState(String(masked.keepAlivePath || masked.authCheckPath || ""));
    const [sessionExpiresAt, setSessionExpiresAt] = useState(String(masked.sessionExpiresAt || ""));
    const [initPath, setInitPath] = useState(String(savedWorkflow.initPath || "")); const [uploadUrlPath, setUploadUrlPath] = useState(String(savedWorkflow.uploadUrlJsonPath || "")); const [uploadIdPath, setUploadIdPath] = useState(String(savedWorkflow.uploadIdJsonPath || "")); const [remoteUrlPath, setRemoteUrlPath] = useState(String(savedWorkflow.remoteUrlJsonPath || "")); const [finalizePath, setFinalizePath] = useState(String(savedWorkflow.finalizePath || ""));
    const [initTemplate, setInitTemplate] = useState(JSON.stringify(savedWorkflow.initBodyTemplate || {}, null, 2)); const [finalizeTemplate, setFinalizeTemplate] = useState(JSON.stringify(savedWorkflow.finalizeBodyTemplate || {}, null, 2)); const [working, setWorking] = useState<"save" | "test" | null>(null);
    const [mapSubject, setMapSubject] = useState(""); const [courseId, setCourseId] = useState(""); const [sectionId, setSectionId] = useState("");
    const subjects = Array.from(new Set([...dashboard.organization.subjects, ...dashboard.jobs.map((job) => job.subject || "")].filter(Boolean)));
    async function save() {
        setWorking("save");
        try {
            const initBodyTemplate = JSON.parse(initTemplate);
            const finalizeBodyTemplate = JSON.parse(finalizeTemplate);
            const workflow = initPath.trim() || uploadUrlPath.trim() ? {
                initPath, uploadUrlJsonPath: uploadUrlPath, uploadIdJsonPath: uploadIdPath,
                remoteUrlJsonPath: remoteUrlPath, finalizePath, uploadMethod: "PUT",
                initBodyTemplate, finalizeBodyTemplate,
            } : null;
            await jsonRequest({ action: "save-connection", connection: { baseUrl, cookie, authCheckPath, keepAlivePath, sessionExpiresAt, workflow } });
            setCookie("");
            await jsonRequest({ action: "test-connection" });
            toast.success(workflow ? "APPX session and upload contract verified." : "APPX session saved and verified. Upload contract can be added next.");
            await onChanged();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not save connection.");
            await onChanged();
        } finally { setWorking(null); }
    }
    async function test() { setWorking("test"); try { await jsonRequest({ action: "test-connection" }); toast.success("APPX session verified."); await onChanged(); } catch (error) { toast.error(error instanceof Error ? error.message : "Connection test failed."); await onChanged(); } finally { setWorking(null); } }
    async function map() { try { await jsonRequest({ action: "save-mapping", subject: mapSubject, remoteCourseId: courseId, remoteSectionId: sectionId }); setMapSubject(""); setCourseId(""); setSectionId(""); toast.success("Subject mapping saved."); await onChanged(); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save mapping."); } }
    const workflowConfigured = masked.workflowConfigured === true;
    return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,.8fr)]"><div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-violet-700">Encrypted session + verified contract</p><h3 className="mt-1 text-2xl font-black text-slate-950">APPX connection</h3></div><div className="flex flex-wrap justify-end gap-2"><span className={`rounded-full px-3 py-1 text-[9px] font-extrabold ${statusTone(dashboard.connection?.status || "NOT_TESTED")}`}>Session: {dashboard.connection?.status || "NOT CONFIGURED"}</span><span className={`rounded-full px-3 py-1 text-[9px] font-extrabold ${workflowConfigured ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>Contract: {workflowConfigured ? "READY" : "PENDING"}</span></div></div><div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-4 text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Save and verify the session first. Upload API fields may remain blank until one authorized APPX upload is captured. Replacing an expired cookie never removes queued videos.</div>
        <div className="mt-5 grid gap-4 md:grid-cols-2"><Field label="APPX admin base URL" value={baseUrl} onChange={setBaseUrl} placeholder="https://your-appx-admin-host" /><Field label="Auth check path" value={authCheckPath} onChange={setAuthCheckPath} placeholder="/dashboard" /><Field label="Keep-alive path" value={keepAlivePath} onChange={setKeepAlivePath} placeholder="Usually the course or dashboard path" /><Field label="Known session expiry (optional)" value={sessionExpiresAt} onChange={setSessionExpiresAt} placeholder="2026-07-17T07:22:36.190Z" /><Field label={masked.hasCookie ? "Replace session cookie (blank keeps saved)" : "Session cookie"} value={cookie} onChange={setCookie} placeholder="Stored encrypted; never returned" secret /></div>
        <div className="mt-6 border-t border-slate-100 pt-5"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-slate-500">Verified upload contract · complete after session setup</p><div className="mt-4 grid gap-4 md:grid-cols-2"><Field label="Initialize upload path" value={initPath} onChange={setInitPath} placeholder="Path from verified Network request" /><Field label="Upload URL JSON path" value={uploadUrlPath} onChange={setUploadUrlPath} placeholder="data.upload_url" /><Field label="Upload ID JSON path (optional)" value={uploadIdPath} onChange={setUploadIdPath} placeholder="data.id" /><Field label="Remote video URL JSON path (optional)" value={remoteUrlPath} onChange={setRemoteUrlPath} placeholder="data.url" /><Field label="Finalize path (optional)" value={finalizePath} onChange={setFinalizePath} placeholder="Path from verified Network request" /></div></div>
        <div className="mt-4 grid gap-4 md:grid-cols-2"><JsonField label="Initialize JSON template" value={initTemplate} onChange={setInitTemplate} /><JsonField label="Finalize JSON template" value={finalizeTemplate} onChange={setFinalizeTemplate} /></div><p className="mt-3 text-[9px] leading-4 text-slate-400">Supported placeholders: {"{{fileName}}, {{mimeType}}, {{sizeBytes}}, {{title}}, {{subject}}, {{courseId}}, {{sectionId}}, {{uploadId}}"}.</p><div className="mt-5 flex flex-wrap gap-2"><button onClick={save} disabled={Boolean(working) || !baseUrl || !authCheckPath || (!masked.hasCookie && !cookie)} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-[10px] font-extrabold text-white disabled:opacity-40">{working === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save + verify</button><button onClick={test} disabled={!dashboard.connection || Boolean(working)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-[10px] font-extrabold text-slate-700 disabled:opacity-40">{working === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}Test / keep alive</button></div>{masked.lastKeepAliveAt ? <p className="mt-3 text-[10px] text-emerald-700">Last keep-alive: {new Date(String(masked.lastKeepAliveAt)).toLocaleString()}</p> : null}{masked.sessionExpiresAt ? <p className="mt-1 text-[10px] text-slate-500">Known cookie expiry: {new Date(String(masked.sessionExpiresAt)).toLocaleString()}</p> : null}{dashboard.connection?.lastError ? <p className="mt-3 text-[10px] text-red-600">{dashboard.connection.lastError}</p> : null}</div>
        <aside className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-emerald-700">Course routing</p><h3 className="mt-1 text-xl font-black text-slate-950">Subject → APPX course</h3><p className="mt-1 text-[10px] leading-4 text-slate-500">IDs must come from your real APPX course/section requests.</p><div className="mt-4 space-y-3"><Field label="Nexora subject" value={mapSubject} onChange={setMapSubject} placeholder="Agriculture" list={subjects} /><Field label="APPX course ID" value={courseId} onChange={setCourseId} placeholder="Real remote course ID" /><Field label="APPX section ID (optional)" value={sectionId} onChange={setSectionId} placeholder="Real remote section ID" /><button onClick={map} disabled={!mapSubject.trim() || !courseId.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-[10px] font-extrabold text-white disabled:opacity-40"><Tags className="h-4 w-4" />Save mapping</button></div><div className="mt-5 space-y-2">{dashboard.mappings.map((item) => <div key={item.id} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-black text-slate-900">{item.subject}</p><p className="mt-1 truncate font-mono text-[9px] text-slate-500">Course: {item.remoteCourseId}</p>{item.remoteSectionId ? <p className="truncate font-mono text-[9px] text-slate-400">Section: {item.remoteSectionId}</p> : null}</div>)}{!dashboard.mappings.length ? <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-[10px] text-slate-400">No real course mappings saved.</p> : null}</div></aside></div>;
}

function Field({ label, value, onChange, placeholder, secret, list }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; secret?: boolean; list?: string[] }) { const id = `list-${label.replace(/\W+/g, "-")}`; return <label className="block text-[10px] font-extrabold text-slate-600">{label}<input type={secret ? "password" : "text"} autoComplete={secret ? "new-password" : undefined} list={list?.length ? id : undefined} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-marigold-300" />{list?.length ? <datalist id={id}>{list.map((item) => <option key={item} value={item} />)}</datalist> : null}</label>; }
function JsonField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="block text-[10px] font-extrabold text-slate-600">{label}<textarea spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} className="mt-2 h-28 w-full resize-y rounded-xl border border-slate-200 p-3 font-mono text-[10px] leading-4 outline-none focus:border-marigold-300" /></label>; }
function Empty({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children?: ReactNode }) { return <div className="grid min-h-[410px] place-items-center"><div className="max-w-md text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-slate-100 text-slate-400"><Icon className="h-7 w-7" /></span><h3 className="mt-5 text-xl font-black text-slate-950">{title}</h3><p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>{children}</div></div>; }
