"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
    Ban,
    CheckCircle2,
    ArrowDownAZ,
    ChevronDown,
    Download,
    ExternalLink,
    File,
    FileImage,
    FileText,
    Film,
    Filter,
    Gauge,
    Loader2,
    Minimize2,
    Music2,
    Search,
    Upload,
    X,
} from "lucide-react";
import ResumableAssetUploader, { type ResumableAssetUploaderHandle } from "./ResumableAssetUploader";

export type AssetEntry = {
    id: string;
    name: string;
    source: "Uploads" | "Generated" | "Books";
    type: string;
    workspace: string;
    updatedAt: string;
    size: number | null;
    href: string;
    assetId?: string;
    classLevel?: string | null;
    subject?: string | null;
};

type AssetKind = "Videos" | "Documents" | "Images" | "Audio" | "Archives" | "Other";
type CompressionJob = {
    id: string;
    sourceAssetId: string;
    outputAssetId: string | null;
    preset: string;
    status: string;
    progress: number;
    sourceBytes: number;
    outputBytes: number | null;
    savedBytes: number | null;
    savedPercent: number | null;
    error: string | null;
    downloadUrl: string | null;
    updatedAt: string;
};
type CompressionPreset = { id: string; label: string; description: string; width: number; height: number; crf: number; audioBitrate: string };
type CompressionDashboard = {
    capability: { available: boolean; message: string | null };
    presets: CompressionPreset[];
    jobs: CompressionJob[];
};

const SOURCE_TABS = ["All files", "Uploads", "Generated", "Books"] as const;
const COMMON_FILE_TYPES = ["PDF", "DOCX", "PPTX", "XLSX", "PNG", "JPG", "MP4", "MP3"];
const FORMAT_GROUPS = ["All formats", "Videos", "Documents", "Images", "Audio", "Archives", "Other"] as const;
const ACTIVE_COMPRESSION_STATUSES = ["QUEUED", "PROCESSING", "CANCEL_REQUESTED"];

function normalizedType(value: string) {
    return String(value || "Other").trim().toUpperCase() || "Other";
}

function assetKind(typeValue: string): AssetKind {
    const type = normalizedType(typeValue);
    if (["MP4", "MOV", "M4V", "WEBM", "MKV", "AVI"].includes(type)) return "Videos";
    if (["PNG", "JPG", "JPEG", "WEBP", "GIF", "SVG", "HEIC"].includes(type)) return "Images";
    if (["MP3", "WAV", "M4A", "AAC", "OGG", "FLAC"].includes(type)) return "Audio";
    if (["PDF", "DOC", "DOCX", "PPT", "PPTX", "XLS", "XLSX", "TXT", "CSV", "RTF"].includes(type)) return "Documents";
    if (["ZIP", "RAR", "7Z", "TAR", "GZ"].includes(type)) return "Archives";
    return "Other";
}

async function compressionRequest(options?: RequestInit) {
    const response = await fetch("/api/assets/compression", options || { cache: "no-store" });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json.error || "Video compression request failed.");
    return json;
}

function formatSize(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function TypeIcon({ type }: { type: string }) {
    if (["PNG", "JPG", "JPEG", "WEBP"].includes(type)) return <FileImage aria-hidden="true" />;
    if (["MP4", "MOV", "WEBM"].includes(type)) return <Film aria-hidden="true" />;
    if (["MP3", "WAV", "M4A"].includes(type)) return <Music2 aria-hidden="true" />;
    if (["PDF", "DOCX", "PPTX", "XLSX"].includes(type)) return <FileText aria-hidden="true" />;
    return <File aria-hidden="true" />;
}

export default function AssetsWorkspace({ entries, classLevels, subjects }: { entries: AssetEntry[]; classLevels: string[]; subjects: string[] }) {
    const router = useRouter();
    const uploaderRef = useRef<ResumableAssetUploaderHandle>(null);
    const [source, setSource] = useState<(typeof SOURCE_TABS)[number]>("All files");
    const [query, setQuery] = useState("");
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [formatGroup, setFormatGroup] = useState<(typeof FORMAT_GROUPS)[number]>("All formats");
    const [sort, setSort] = useState("newest");
    const [uploaderOpen, setUploaderOpen] = useState(false);
    const [compressionEntry, setCompressionEntry] = useState<AssetEntry | null>(null);
    const [compressionDashboard, setCompressionDashboard] = useState<CompressionDashboard | null>(null);
    const [compressionWorking, setCompressionWorking] = useState(false);
    const previousCompressionStatuses = useRef(new Map<string, string>());

    const loadCompression = useCallback(async () => {
        try {
            const dashboard = await compressionRequest() as CompressionDashboard;
            const previous = previousCompressionStatuses.current;
            let completedNow = false;
            for (const job of dashboard.jobs) {
                const oldStatus = previous.get(job.id);
                if (oldStatus && ACTIVE_COMPRESSION_STATUSES.includes(oldStatus) && job.status === "COMPLETE") {
                    completedNow = true;
                    toast.success(`Video compressed — ${job.savedPercent || 0}% smaller.`);
                }
            }
            previousCompressionStatuses.current = new Map(dashboard.jobs.map((job) => [job.id, job.status]));
            setCompressionDashboard(dashboard);
            if (completedNow) router.refresh();
        } catch (error) {
            setCompressionDashboard((current) => current || {
                capability: { available: false, message: error instanceof Error ? error.message : "Video compression is unavailable." },
                presets: [],
                jobs: [],
            });
        }
    }, [router]);

    useEffect(() => { void loadCompression(); }, [loadCompression]);
    const hasActiveCompression = compressionDashboard?.jobs.some((job) => ACTIVE_COMPRESSION_STATUSES.includes(job.status)) || false;
    useEffect(() => {
        if (!hasActiveCompression) return;
        const timer = window.setInterval(() => void loadCompression(), 2000);
        return () => window.clearInterval(timer);
    }, [hasActiveCompression, loadCompression]);

    const availableTypes = useMemo(() => {
        const present = new Set(entries.map((entry) => normalizedType(entry.type)));
        return [
            ...COMMON_FILE_TYPES.filter((type) => present.has(type)),
            ...Array.from(present)
                .filter((type) => !COMMON_FILE_TYPES.includes(type))
                .sort((left, right) => left.localeCompare(right)),
        ];
    }, [entries]);

    const filtered = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        return entries
            .filter((entry) => source === "All files" || entry.source === source)
            .filter((entry) => formatGroup === "All formats" || assetKind(entry.type) === formatGroup)
            .filter((entry) => selectedTypes.length === 0 || selectedTypes.includes(normalizedType(entry.type)))
            .filter((entry) => !normalizedQuery || `${entry.name} ${entry.workspace} ${entry.type} ${entry.classLevel || ""} ${entry.subject || ""}`.toLowerCase().includes(normalizedQuery))
            .sort((a, b) => {
                if (sort === "oldest") return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
                if (sort === "name") return a.name.localeCompare(b.name);
                if (sort === "type") return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
                return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
            });
    }, [entries, formatGroup, query, selectedTypes, sort, source]);

    const grouped = useMemo(() => {
        return (["Uploads", "Generated", "Books"] as const)
            .map((group) => ({ group, entries: filtered.filter((entry) => entry.source === group) }))
            .filter((group) => group.entries.length > 0);
    }, [filtered]);

    const typeCounts = useMemo(() => {
        return entries.reduce<Record<string, number>>((counts, entry) => {
            const type = normalizedType(entry.type);
            counts[type] = (counts[type] || 0) + 1;
            return counts;
        }, {});
    }, [entries]);

    const formatCounts = useMemo(() => entries.reduce<Record<AssetKind, number>>((counts, entry) => {
        const kind = assetKind(entry.type);
        counts[kind] += 1;
        return counts;
    }, { Videos: 0, Documents: 0, Images: 0, Audio: 0, Archives: 0, Other: 0 }), [entries]);

    const latestJobsBySource = useMemo(() => {
        const jobs = new Map<string, CompressionJob>();
        for (const job of compressionDashboard?.jobs || []) {
            if (!jobs.has(job.sourceAssetId)) jobs.set(job.sourceAssetId, job);
        }
        return jobs;
    }, [compressionDashboard]);

    const uploadedVideoCount = entries.filter((entry) => entry.assetId && assetKind(entry.type) === "Videos").length;

    const toggleType = (type: string) => {
        setSelectedTypes((current) => current.includes(type)
            ? current.filter((entry) => entry !== type)
            : [...current, type]);
    };

    const openComputerPicker = () => {
        setUploaderOpen(true);
        uploaderRef.current?.openFilePicker();
    };

    const startCompression = async (preset: string) => {
        if (!compressionEntry?.assetId) return;
        setCompressionWorking(true);
        try {
            const result = await compressionRequest({
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sourceAssetId: compressionEntry.assetId, preset }),
            });
            toast.success(result.created ? "Video compression queued. You can close this panel." : "This video is already being compressed.");
            await loadCompression();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not start compression.");
        } finally {
            setCompressionWorking(false);
        }
    };

    const cancelCompression = async (jobId: string) => {
        setCompressionWorking(true);
        try {
            await compressionRequest({
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jobId }),
            });
            toast.success("Compression cancellation requested. Original video is safe.");
            await loadCompression();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not cancel compression.");
        } finally {
            setCompressionWorking(false);
        }
    };

    return (
        <div className="page-container page-container-wide nx-assets-page">
            <header className="page-header">
                <div>
                    <h1>Documents &amp; media</h1>
                    <p>Organize videos, documents, images, audio, and books — then create smaller video copies without changing originals.</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={openComputerPicker}>
                    <Upload className="h-4 w-4" />
                    Upload files
                </button>
            </header>

            <div className="nx-assets-layout">
                <section className="nx-assets-main min-w-0">
                    <div className="mb-4 flex flex-col gap-4 rounded-[22px] border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-sky-50 p-4 sm:flex-row sm:items-center">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white shadow-lg shadow-violet-700/20">
                            <Minimize2 className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-violet-700">Video size optimizer</p>
                            <h2 className="mt-1 text-lg font-black text-slate-950">Compress uploaded videos into smaller MP4 copies</h2>
                            <p className="mt-1 text-xs leading-5 text-slate-500">Originals remain untouched. Compression runs privately in the background and preserves class and subject links.</p>
                        </div>
                        <button type="button" onClick={() => { setFormatGroup("Videos"); setSource("Uploads"); }} className="btn btn-secondary shrink-0">
                            <Film className="h-4 w-4" /> View {uploadedVideoCount} uploaded video{uploadedVideoCount === 1 ? "" : "s"}
                        </button>
                    </div>
                    <div className="nx-assets-toolbar">
                        <div className="nx-source-tabs" role="tablist" aria-label="Filter files by source">
                            {SOURCE_TABS.map((tab) => (
                                <button key={tab} type="button" role="tab" aria-selected={source === tab} className={source === tab ? "is-active" : ""} onClick={() => setSource(tab)}>
                                    {tab}
                                </button>
                            ))}
                        </div>

                        <div className="nx-assets-controls">
                            <label className="nx-assets-search">
                                <Search aria-hidden="true" />
                                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files…" aria-label="Search files" />
                            </label>

                            <details className="nx-type-filter">
                                <summary>
                                    <Filter aria-hidden="true" />
                                    File type{selectedTypes.length ? ` (${selectedTypes.length})` : ""}
                                    <ChevronDown aria-hidden="true" />
                                </summary>
                                <div className="nx-type-menu">
                                    <header>
                                        <strong>File extension</strong>
                                        <button type="button" onClick={() => setSelectedTypes([])}>Clear</button>
                                    </header>
                                    {availableTypes.map((type) => (
                                        <label key={type}>
                                            <input type="checkbox" checked={selectedTypes.includes(type)} onChange={() => toggleType(type)} />
                                            <span>{type}</span>
                                            <small>{typeCounts[type] || 0}</small>
                                        </label>
                                    ))}
                                </div>
                            </details>

                            <label className="nx-sort-select">
                                <Gauge aria-hidden="true" />
                                <select value={formatGroup} onChange={(event) => setFormatGroup(event.target.value as (typeof FORMAT_GROUPS)[number])} aria-label="Filter by format group">
                                    {FORMAT_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                                </select>
                            </label>

                            <label className="nx-sort-select">
                                <ArrowDownAZ aria-hidden="true" />
                                <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort files">
                                    <option value="newest">Newest first</option>
                                    <option value="oldest">Oldest first</option>
                                    <option value="name">Name A–Z</option>
                                    <option value="type">File type</option>
                                </select>
                            </label>
                        </div>
                    </div>

                    <div className="nx-assets-table-wrap">
                        <table className="nx-assets-table">
                            <colgroup>
                                <col className="nx-assets-col-name" />
                                <col className="nx-assets-col-source" />
                                <col className="nx-assets-col-type" />
                                <col className="nx-assets-col-workspace" />
                                <col className="nx-assets-col-academic" />
                                <col className="nx-assets-col-updated" />
                                <col className="nx-assets-col-size" />
                                <col className="nx-assets-col-actions" />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Source</th>
                                    <th>Type</th>
                                    <th>Workspace</th>
                                    <th>Academic link</th>
                                    <th>Updated</th>
                                    <th>Size</th>
                                    <th className="nx-assets-actions-heading">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {grouped.map(({ group, entries: groupEntries }) => (
                                    <FragmentRows key={group} group={group} entries={groupEntries} jobs={latestJobsBySource} onCompress={setCompressionEntry} />
                                ))}
                            </tbody>
                        </table>
                        {filtered.length === 0 ? (
                            <div className="nx-assets-empty">
                                <FileStackEmpty />
                                <strong>No matching files</strong>
                                <p>Clear a source, search, or extension filter to see more results.</p>
                            </div>
                        ) : null}
                    </div>
                    <footer className="nx-assets-count">Showing {filtered.length} of {entries.length} files</footer>
                </section>

                <aside className="nx-assets-summary">
                    <h2>Format groups</h2>
                    <p>Videos, documents, images, audio, archives, and other organization files.</p>
                    <div>
                        {(FORMAT_GROUPS.filter((group) => group !== "All formats") as AssetKind[]).map((group) => (
                            <button key={group} type="button" onClick={() => setFormatGroup(group)}>
                                <span>{group}</span>
                                <strong>{formatCounts[group]}</strong>
                            </button>
                        ))}
                    </div>
                    <h2 className="mt-6">File extensions</h2>
                    <p>Counts reflect every source in this organization.</p>
                    <div>
                        {availableTypes.map((type) => (
                            <button key={type} type="button" onClick={() => setSelectedTypes([type])}>
                                <span>{type}</span>
                                <strong>{typeCounts[type]}</strong>
                            </button>
                        ))}
                    </div>
                    <footer>
                        <span>Total files</span>
                        <strong>{entries.length}</strong>
                    </footer>
                </aside>
            </div>
            <ResumableAssetUploader
                ref={uploaderRef}
                open={uploaderOpen}
                onClose={() => setUploaderOpen(false)}
                onUploaded={() => router.refresh()}
                classLevels={classLevels}
                subjects={subjects}
            />
            {compressionEntry ? <VideoCompressionDialog
                entry={compressionEntry}
                dashboard={compressionDashboard}
                job={compressionEntry.assetId ? latestJobsBySource.get(compressionEntry.assetId) || null : null}
                working={compressionWorking}
                onStart={startCompression}
                onCancel={cancelCompression}
                onClose={() => setCompressionEntry(null)}
            /> : null}
        </div>
    );
}

function FragmentRows({ group, entries, jobs, onCompress }: {
    group: AssetEntry["source"];
    entries: AssetEntry[];
    jobs: Map<string, CompressionJob>;
    onCompress: (entry: AssetEntry) => void;
}) {
    return (
        <>
            <tr className="nx-assets-group-row">
                <th colSpan={8}>{group} <span>{entries.length}</span></th>
            </tr>
            {entries.map((entry) => {
                const compression = entry.assetId ? jobs.get(entry.assetId) : null;
                const canCompress = Boolean(entry.assetId && assetKind(entry.type) === "Videos");
                const canDownload = Boolean(entry.assetId);
                return <tr key={entry.id}>
                    <td>
                        <div className="nx-file-identity">
                            <span className={`nx-file-icon is-${entry.type.toLowerCase()}`}><TypeIcon type={entry.type} /></span>
                            <span className="nx-file-name" title={entry.name}>{entry.name}</span>
                        </div>
                    </td>
                    <td>{entry.source}</td>
                    <td><span className="nx-file-type">{entry.type}</span></td>
                    <td>{entry.workspace}</td>
                    <td>{entry.classLevel || entry.subject ? <span className="text-xs font-semibold text-slate-600">{[entry.classLevel, entry.subject].filter(Boolean).join(" · ")}</span> : <span className="text-xs text-slate-400">Not linked</span>}</td>
                    <td>{formatDate(entry.updatedAt)}</td>
                    <td>{formatSize(entry.size)}</td>
                    <td>
                        <div className="nx-assets-row-actions">
                            {canCompress ? <button
                                type="button"
                                onClick={() => onCompress(entry)}
                                className={`nx-asset-compress inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[10px] font-extrabold ${compression && ACTIVE_COMPRESSION_STATUSES.includes(compression.status) ? "bg-violet-100 text-violet-700" : compression?.status === "COMPLETE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700 hover:bg-violet-100 hover:text-violet-700"}`}
                                aria-label={`Compress ${entry.name}`}
                            >
                                {compression && ACTIVE_COMPRESSION_STATUSES.includes(compression.status) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : compression?.status === "COMPLETE" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
                                {compression && ACTIVE_COMPRESSION_STATUSES.includes(compression.status) ? `${compression.progress}%` : compression?.status === "COMPLETE" ? `${compression.savedPercent || 0}% saved` : "Compress"}
                            </button> : null}
                            {canDownload ? <a
                                href={entry.href}
                                download={entry.name}
                                className="nx-asset-download"
                                aria-label={`Download ${entry.name}`}
                            >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Download
                            </a> : <Link className="nx-assets-open-link" href={entry.href} aria-label={`Open ${entry.name}`}>
                                <ExternalLink aria-hidden="true" />
                            </Link>}
                        </div>
                    </td>
                </tr>;
            })}
        </>
    );
}

function VideoCompressionDialog({ entry, dashboard, job, working, onStart, onCancel, onClose }: {
    entry: AssetEntry;
    dashboard: CompressionDashboard | null;
    job: CompressionJob | null;
    working: boolean;
    onStart: (preset: string) => Promise<void>;
    onCancel: (jobId: string) => Promise<void>;
    onClose: () => void;
}) {
    const [preset, setPreset] = useState("small");
    const active = Boolean(job && ACTIVE_COMPRESSION_STATUSES.includes(job.status));
    const complete = job?.status === "COMPLETE";
    const failed = job?.status === "FAILED";
    const capability = dashboard?.capability;
    const presets = dashboard?.presets || [];

    return <div className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="video-compression-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[30px] border border-white/70 bg-[#fffdf7] shadow-[0_40px_120px_-35px_rgba(15,23,42,.65)]">
            <header className="flex items-start gap-4 border-b border-slate-200 px-5 py-5 sm:px-7">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white"><Minimize2 className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-violet-700">Private background processing</p>
                    <h2 id="video-compression-title" className="mt-1 text-2xl font-black text-slate-950">Compress video</h2>
                    <p className="mt-1 truncate text-xs text-slate-500" title={entry.name}>{entry.name} · {formatSize(entry.size)}</p>
                </div>
                <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-500" aria-label="Close compression workspace"><X className="h-4 w-4" /></button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
                {capability && !capability.available ? <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Compression server is not ready.</strong><p className="mt-1 text-xs leading-5">{capability.message}</p></div> : null}

                {active && job ? <div className="rounded-[22px] border border-violet-200 bg-violet-50 p-5">
                    <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-violet-700">{job.status === "QUEUED" ? "Waiting for processor" : job.status === "CANCEL_REQUESTED" ? "Stopping safely" : "Compressing video"}</p><h3 className="mt-1 text-lg font-black text-slate-950">Original remains available</h3></div><strong className="text-2xl font-black tabular-nums text-violet-700">{job.progress}%</strong></div>
                    <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-sky-500 transition-[width]" style={{ width: `${job.progress}%` }} /></div>
                    <p className="mt-3 text-xs leading-5 text-slate-600">You can close this window. The durable job continues in the background and the smaller MP4 will appear as a new file.</p>
                    <button type="button" disabled={working || job.status === "CANCEL_REQUESTED"} onClick={() => void onCancel(job.id)} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-extrabold text-red-700 disabled:opacity-50"><Ban className="h-4 w-4" />Cancel compression</button>
                </div> : null}

                {complete && job ? <div className="rounded-[22px] border border-emerald-200 bg-emerald-50 p-5">
                    <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-6 w-6 text-emerald-700" /><div><p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-emerald-700">Compression complete</p><h3 className="mt-1 text-xl font-black text-slate-950">{job.savedPercent}% smaller · {formatSize(job.savedBytes)}</h3><p className="mt-1 text-xs text-slate-600">{formatSize(job.sourceBytes)} → {formatSize(job.outputBytes)}. Original and compressed copies are both preserved.</p></div></div>
                    {job.downloadUrl ? <a href={job.downloadUrl} download className="btn btn-primary mt-4 inline-flex"><Download className="h-4 w-4" />Download compressed MP4</a> : null}
                </div> : null}

                {failed && job ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"><strong className="text-sm">Compression did not create a new file.</strong><p className="mt-1 text-xs leading-5">{job.error}</p></div> : null}

                {!active ? <div className="mt-5">
                    <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.15em] text-slate-500">Choose output quality</p><h3 className="mt-1 text-lg font-black text-slate-950">Create a new universal MP4</h3></div><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500">H.264 + AAC</span></div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        {presets.map((option) => <button key={option.id} type="button" onClick={() => setPreset(option.id)} className={`rounded-2xl border p-4 text-left transition ${preset === option.id ? "border-violet-500 bg-violet-50 ring-4 ring-violet-100" : "border-slate-200 bg-white hover:border-violet-300"}`}>
                            <strong className="block text-xs text-slate-950">{option.label}</strong>
                            <span className="mt-1 block text-[10px] leading-4 text-slate-500">{option.description}</span>
                            <span className="mt-3 block text-[9px] font-extrabold uppercase tracking-[.12em] text-violet-700">Up to {option.width}×{option.height}</span>
                        </button>)}
                    </div>
                    <button type="button" onClick={() => void onStart(preset)} disabled={working || !capability?.available || !presets.length} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-40">
                        {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}{complete || failed ? "Compress again with selected quality" : "Start video compression"}
                    </button>
                </div> : null}
            </div>
            <footer className="border-t border-slate-200 bg-white/80 px-5 py-4 text-xs text-slate-500 sm:px-7">Only uploaded videos are processed. No file contents leave your configured Nexora storage.</footer>
        </div>
    </div>;
}

function FileStackEmpty() {
    return <FileText aria-hidden="true" />;
}
