"use client";

import { useState, useTransition } from "react";
import {
    BookOpen,
    Brain,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    CircleDashed,
    ClipboardList,
    FileText,
    HardDrive,
    GraduationCap,
    ImageIcon,
    Layers,
    RefreshCw,
    Search,
    ExternalLink,
    Loader2,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    ToggleLeft,
    ToggleRight,
    Users,
    XCircle,
    Zap,
} from "lucide-react";
import { PageShell, PageSection } from "@/components/ui/PageShell";

type SourceType =
    | "ORGANIZATION"
    | "MEMBER"
    | "STUDENT"
    | "BOOK"
    | "DOCUMENT"
    | "GENERATED_MEDIA"
    | "MEDIA_SCHEDULE"
    | "WHITEBOARD"
    | "ASSET";

type IndexState = {
    status: string;
    itemCount: number;
    embeddingsEnabled: boolean;
    lastSuccessfulSyncAt: string | null;
    lastFullSyncAt: string | null;
    lastSourceUpdateAt: string | null;
    lastError: string | null;
} | null;

type IndexItem = {
    sourceType: string;
    sourceId: string;
    title: string;
    chunkKey: string;
    updatedAt: string;
    hasEmbedding: boolean;
};

type Props = {
    orgName: string;
    ragSourceExclusions: string[];
    state: IndexState;
    totalCounts: Record<string, number>;
    indexItems: IndexItem[];
    sourceStats: Record<string, { indexedCount: number; withEmbedding: number }>;
};

type KnowledgeAnswerReference = {
    citationId?: string;
    type: string;
    title: string;
    summary: string;
    href?: string | null;
    photoUrl?: string | null;
};

const SOURCE_META: Record<SourceType, {
    label: string;
    desc: string;
    icon: React.ElementType;
    color: string;
    bg: string;
    ring: string;
    textColor: string;
    why: string;
}> = {
    ORGANIZATION: {
        label: "Institute Profile",
        desc: "Name, type, tagline, subjects, boards, brand tone, AI notes",
        icon: Layers,
        color: "from-marigold-500 to-marigold-600",
        bg: "bg-marigold-50",
        ring: "ring-marigold-200",
        textColor: "text-marigold-700",
        why: "Core identity — always include for accurate brand context",
    },
    MEMBER: {
        label: "Staff & Members",
        desc: "Staff profiles, designations, roles, conversation history",
        icon: Users,
        color: "from-violet-500 to-purple-600",
        bg: "bg-violet-50",
        ring: "ring-violet-200",
        textColor: "text-violet-700",
        why: "Enables AI to reference team members in content",
    },
    STUDENT: {
        label: "Students",
        desc: "Student profiles, enrollment, fees, batch, conversations",
        icon: GraduationCap,
        color: "from-emerald-500 to-teal-600",
        bg: "bg-emerald-50",
        ring: "ring-emerald-200",
        textColor: "text-emerald-700",
        why: "Required for student-specific queries and fee lookups",
    },
    BOOK: {
        label: "Library Books",
        desc: "Book content, extracted pages, chapter summaries",
        icon: BookOpen,
        color: "from-amber-500 to-orange-600",
        bg: "bg-amber-50",
        ring: "ring-amber-200",
        textColor: "text-amber-700",
        why: "Academic content — makes slides and Q&A subject-accurate",
    },
    DOCUMENT: {
        label: "Documents & PDFs",
        desc: "Extracted topics, question banks, lecture notes",
        icon: FileText,
        color: "from-rose-500 to-pink-600",
        bg: "bg-rose-50",
        ring: "ring-rose-200",
        textColor: "text-rose-700",
        why: "Enriches academic and exam-related generation",
    },
    GENERATED_MEDIA: {
        label: "Generated Creatives",
        desc: "Past AI-generated images, reels, posters, their prompts and context",
        icon: ImageIcon,
        color: "from-fuchsia-500 to-pink-600",
        bg: "bg-fuchsia-50",
        ring: "ring-fuchsia-200",
        textColor: "text-fuchsia-700",
        why: "Style consistency — AI can reference past approved creatives",
    },
    MEDIA_SCHEDULE: {
        label: "Content Schedule",
        desc: "Scheduled posts, platform, dates, linked creatives",
        icon: Calendar,
        color: "from-marigold-500 to-marigold-600",
        bg: "bg-marigold-50",
        ring: "ring-marigold-200",
        textColor: "text-marigold-700",
        why: "Lets AI know your upcoming content calendar and avoid repetition",
    },
    WHITEBOARD: {
        label: "Whiteboards",
        desc: "Board snapshots, annotations, diagram summaries",
        icon: ClipboardList,
        color: "from-teal-500 to-cyan-600",
        bg: "bg-teal-50",
        ring: "ring-teal-200",
        textColor: "text-teal-700",
        why: "Visual session data — useful for academic content generation",
    },
    ASSET: {
        label: "Documents & Media",
        desc: "Real uploaded videos, documents, images, audio and compressed outputs",
        icon: HardDrive,
        color: "from-sky-500 to-blue-600",
        bg: "bg-sky-50",
        ring: "ring-sky-200",
        textColor: "text-sky-700",
        why: "Makes uploaded filenames, formats, classes, subjects and download links searchable",
    },
};

const SOURCE_ORDER: SourceType[] = [
    "ORGANIZATION", "MEMBER", "STUDENT", "BOOK",
    "DOCUMENT", "ASSET", "GENERATED_MEDIA", "MEDIA_SCHEDULE", "WHITEBOARD",
];

function formatRelativeTime(iso: string | null): string {
    if (!iso) return "Never";
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
}

function SourceCard({
    type,
    totalCount,
    indexedCount,
    hasEmbeddingCount,
    excluded,
    samples,
    onToggle,
    syncing,
}: {
    type: SourceType;
    totalCount: number;
    indexedCount: number;
    hasEmbeddingCount: number;
    excluded: boolean;
    samples: IndexItem[];
    onToggle: () => void;
    syncing: boolean;
}) {
    const [expanded, setExpanded] = useState(false);
    const meta = SOURCE_META[type];
    const Icon = meta.icon;
    const coverage = totalCount > 0 ? Math.round((indexedCount / totalCount) * 100) : 0;
    const isFullyCovered = coverage >= 100;
    const isNotStarted = indexedCount === 0 && totalCount > 0;

    return (
        <div className={`overflow-hidden rounded-2xl border transition-all duration-200 ${excluded ? "border-slate-200 bg-slate-50/50 opacity-60" : "border-slate-200 bg-white shadow-sm hover:shadow-md"}`}>
            {/* Header */}
            <div className="flex items-start gap-3 p-4">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${meta.color} shadow-sm`}>
                    <Icon className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <p className="text-[13px] font-bold text-slate-900">{meta.label}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{meta.desc}</p>
                        </div>
                        {/* Toggle */}
                        <button
                            onClick={onToggle}
                            disabled={syncing || type === "ORGANIZATION"}
                            title={type === "ORGANIZATION" ? "Organization profile is always indexed" : excluded ? "Click to include in AI index" : "Click to exclude from AI index"}
                            className={`shrink-0 transition-opacity ${(syncing || type === "ORGANIZATION") ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                        >
                            {excluded ? (
                                <ToggleLeft className="h-6 w-6 text-slate-400" />
                            ) : (
                                <ToggleRight className={`h-6 w-6 ${meta.textColor}`} />
                            )}
                        </button>
                    </div>

                    {/* Stats row */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <div className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${excluded ? "bg-slate-100 text-slate-500" : isFullyCovered ? "bg-emerald-50 text-emerald-700" : isNotStarted ? "bg-slate-100 text-slate-500" : `${meta.bg} ${meta.textColor}`}`}>
                            {excluded ? <XCircle className="h-3 w-3" /> : isFullyCovered ? <CheckCircle2 className="h-3 w-3" /> : isNotStarted ? <CircleDashed className="h-3 w-3" /> : <Brain className="h-3 w-3" />}
                            {excluded ? "Excluded" : isNotStarted ? "Not indexed" : `${indexedCount} / ${totalCount} indexed`}
                        </div>
                        {hasEmbeddingCount > 0 && !excluded && (
                            <div className="flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                                <Zap className="h-3 w-3" />
                                {hasEmbeddingCount} with vectors
                            </div>
                        )}
                    </div>

                    {/* Progress bar */}
                    {!excluded && totalCount > 0 && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                                className={`h-full rounded-full bg-gradient-to-r ${meta.color} transition-all duration-700`}
                                style={{ width: `${coverage}%` }}
                            />
                        </div>
                    )}

                    {/* Why this matters */}
                    <p className={`mt-2 text-[10px] ${meta.textColor} opacity-75`}>{meta.why}</p>
                </div>
            </div>

            {/* Sample items */}
            {!excluded && samples.length > 0 && (
                <div className="border-t border-slate-100">
                    <button
                        className="flex w-full items-center justify-between px-4 py-2 text-[11px] font-semibold text-slate-500 hover:text-slate-700 transition-colors"
                        onClick={() => setExpanded(!expanded)}
                    >
                        <span>View {samples.length} indexed items</span>
                        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    </button>
                    {expanded && (
                        <div className="px-4 pb-3 space-y-1.5 max-h-48 overflow-y-auto">
                            {samples.map((item, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <div className={`h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br ${meta.color}`} />
                                    <p className="truncate text-[11px] text-slate-600">{item.title}</p>
                                    {item.hasEmbedding && (
                                        <Zap className={`h-3 w-3 shrink-0 ${meta.textColor} opacity-60`} />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export function KnowledgeManagerClient({
    orgName,
    ragSourceExclusions: initialExclusions,
    state: initialState,
    totalCounts,
    indexItems,
    sourceStats,
}: Props) {
    const [exclusions, setExclusions] = useState<string[]>(initialExclusions);
    const [state, setState] = useState(initialState);
    const [syncLog, setSyncLog] = useState<string | null>(null);
    const [syncError, setSyncError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [answer, setAnswer] = useState("");
    const [answerReferences, setAnswerReferences] = useState<KnowledgeAnswerReference[]>([]);
    const [answerMode, setAnswerMode] = useState<string | null>(null);
    const [asking, setAsking] = useState(false);
    const [isPending, startTransition] = useTransition();

    // Build per-source data from indexItems
    const samplesByType: Record<string, IndexItem[]> = {};

    for (const item of indexItems) {
        const t = item.sourceType;
        if (!samplesByType[t]) samplesByType[t] = [];
        if (item.chunkKey === "base" || item.chunkKey.endsWith("_1")) {
            if (samplesByType[t].length < 8) samplesByType[t].push(item);
        }
    }

    async function doResync() {
        setSyncLog(null);
        setSyncError(null);
        startTransition(async () => {
            const res = await fetch("/api/org/knowledge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "resync" }),
            });
            const data = await res.json();
            if (data.ok) {
                setSyncLog(`Sync complete — ${data.summary?.totalIndexedItems ?? 0} items indexed`);
                if (data.summary) {
                    setState((prev) => prev ? { ...prev, itemCount: data.summary.totalIndexedItems } : prev);
                }
            } else {
                setSyncError(data.error || "Sync failed");
            }
        });
    }

    async function toggleSource(type: string) {
        const next = exclusions.includes(type)
            ? exclusions.filter((x) => x !== type)
            : [...exclusions, type];

        setExclusions(next);
        setSyncLog(null);
        setSyncError(null);

        startTransition(async () => {
            const res = await fetch("/api/org/knowledge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "set-exclusions", exclusions: next }),
            });
            const data = await res.json();
            if (data.ok) {
                setSyncLog(`Updated — ${data.summary?.totalIndexedItems ?? 0} items in index`);
                if (data.summary) {
                    setState((prev) => prev ? { ...prev, itemCount: data.summary.totalIndexedItems } : prev);
                }
            } else {
                // Revert on failure
                setExclusions(exclusions);
                setSyncError(data.error || "Failed to update");
            }
        });
    }

    async function askKnowledge(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const normalized = query.trim();
        if (normalized.length < 2 || asking) return;
        setAsking(true);
        setAnswer("");
        setAnswerReferences([]);
        setAnswerMode(null);
        try {
            const response = await fetch("/api/org/knowledge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "query", query: normalized }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Knowledge search failed");
            setAnswer(String(data.answer || "No grounded answer was returned."));
            setAnswerReferences(Array.isArray(data.references) ? data.references : []);
            setAnswerMode(String(data.retrievalMode || "retrieval"));
        } catch (error) {
            setAnswer(error instanceof Error ? error.message : "Knowledge search failed.");
            setAnswerMode("error");
        } finally {
            setAsking(false);
        }
    }

    const totalIndexed = Object.values(sourceStats).reduce((sum, item) => sum + item.indexedCount, 0);
    const totalWithVectors = Object.values(sourceStats).reduce((sum, item) => sum + item.withEmbedding, 0);
    const totalItems = Object.values(totalCounts).reduce((a, b) => a + b, 0);
    const overallCoverage = totalItems > 0 ? Math.round((totalIndexed / totalItems) * 100) : 0;

    return (
        <PageShell>
            <PageSection padding="lg">
                {/* Page header */}
                <div className="mb-8 flex flex-col items-stretch gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <div className="mb-2 flex items-center gap-2">
                            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-marigold-600 shadow-sm">
                                <Brain className="h-5 w-5 text-white" />
                            </div>
                            <div>
                                <h1 className="text-[22px] font-black tracking-tight text-slate-900">AI Knowledge Base</h1>
                                <p className="text-[12px] text-slate-500">{orgName} · RAG index manager</p>
                            </div>
                        </div>
                        <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-slate-500">
                            Control exactly what data the AI uses when generating content, answering questions, and personalising outputs for your institute. Toggle sources on or off and resync anytime.
                        </p>
                    </div>
                    <button
                        onClick={doResync}
                        disabled={isPending}
                        className="flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-slate-900 px-4 py-2.5 text-[12px] font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                    >
                        <RefreshCw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
                        {isPending ? "Syncing…" : "Resync Now"}
                    </button>
                </div>

                <section className="mb-6 overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-sky-50 shadow-sm">
                    <div className="border-b border-violet-100 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <Search className="h-4 w-4 text-violet-600" />
                            <h2 className="text-sm font-black text-slate-900">Ask your real workspace</h2>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">Find a student, fee balance, staff profile, photo, document, uploaded video, image, book or media file. Results only use organization-scoped database records.</p>
                    </div>
                    <form onSubmit={askKnowledge} className="flex flex-col gap-3 p-5 sm:flex-row">
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            minLength={2}
                            maxLength={600}
                            placeholder="e.g. Agriculture ke uploaded videos dikhao, or find Rahul's fee and photo"
                            className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                        />
                        <button type="submit" disabled={asking || query.trim().length < 2} className="btn btn-primary justify-center rounded-2xl px-5 py-3 disabled:opacity-60">
                            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                            {asking ? "Searching..." : "Ask Nexora"}
                        </button>
                    </form>
                    {answer ? (
                        <div className="border-t border-violet-100 bg-white/80 p-5">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-600">Grounded answer</p>
                                {answerMode ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">{answerMode.replaceAll("_", " ")}</span> : null}
                            </div>
                            <p className={`mt-3 whitespace-pre-wrap text-sm leading-6 ${answerMode === "error" ? "text-rose-700" : "text-slate-700"}`}>{answer}</p>
                            {answerReferences.length ? (
                                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                    {answerReferences.map((reference, index) => (
                                        <article key={`${reference.citationId || index}-${reference.title}`} className="rounded-2xl border border-slate-200 bg-white p-3">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-600">[{reference.citationId || `S${index + 1}`}] {reference.type}</p>
                                                    <p className="mt-1 truncate text-sm font-bold text-slate-900">{reference.title}</p>
                                                </div>
                                                {reference.href ? (
                                                    <a href={reference.href} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-700" title={`Open ${reference.title}`}>
                                                        <ExternalLink className="h-3.5 w-3.5" />
                                                    </a>
                                                ) : null}
                                            </div>
                                            <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-500">{reference.summary}</p>
                                            {reference.photoUrl ? <a href={reference.photoUrl} className="mt-2 inline-flex text-xs font-semibold text-violet-700 underline">Open linked photo</a> : null}
                                        </article>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                </section>

                {/* Status strip */}
                <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Total Items</p>
                        <p className="mt-1 text-[28px] font-black text-slate-900">{state?.itemCount ?? totalIndexed}</p>
                        <p className="text-[10px] text-slate-400">chunks in index</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Sources Indexed</p>
                        <p className="mt-1 text-[28px] font-black text-slate-900">{totalIndexed}</p>
                        <p className="text-[10px] text-slate-400">of {totalItems} total records</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Vector Search</p>
                        <div className="mt-1 flex items-center gap-2">
                            {state?.embeddingsEnabled ? (
                                <ShieldCheck className="h-6 w-6 text-emerald-500" />
                            ) : (
                                <ShieldAlert className="h-6 w-6 text-amber-500" />
                            )}
                            <p className={`text-[18px] font-black ${state?.embeddingsEnabled ? "text-emerald-700" : "text-amber-700"}`}>
                                {state?.embeddingsEnabled ? "Active" : "Off"}
                            </p>
                        </div>
                        <p className="text-[10px] text-slate-400">{totalWithVectors} items with embeddings</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Last Synced</p>
                        <p className="mt-1 text-[18px] font-black text-slate-900">
                            {formatRelativeTime(state?.lastSuccessfulSyncAt ?? null)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                            {state?.lastFullSyncAt ? new Date(state.lastFullSyncAt).toLocaleDateString("en-GB") : "Never synced"}
                        </p>
                    </div>
                </div>

                {/* Overall coverage bar */}
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-violet-500" />
                            <p className="text-[13px] font-bold text-slate-800">Index Coverage</p>
                        </div>
                        <p className="text-[13px] font-black text-slate-900">{overallCoverage}%</p>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-marigold-600 transition-all duration-700"
                            style={{ width: `${overallCoverage}%` }}
                        />
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">
                        {totalIndexed} of {totalItems} records from {SOURCE_ORDER.filter(t => !exclusions.includes(t)).length} active sources are in the knowledge index
                    </p>
                </div>

                {/* Sync feedback */}
                {syncLog && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <p className="text-[12px] font-semibold text-emerald-700">{syncLog}</p>
                    </div>
                )}
                {syncError && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5">
                        <XCircle className="h-4 w-4 text-rose-600" />
                        <p className="text-[12px] font-semibold text-rose-700">{syncError}</p>
                    </div>
                )}
                {state?.lastError && !syncLog && !syncError && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5">
                        <ShieldAlert className="h-4 w-4 text-amber-600" />
                        <p className="text-[12px] font-semibold text-amber-700">Last sync warning: {state.lastError}</p>
                    </div>
                )}

                {/* Source cards grid */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {SOURCE_ORDER.map((type) => (
                        <SourceCard
                            key={type}
                            type={type}
                            totalCount={totalCounts[type] ?? 0}
                            indexedCount={sourceStats[type]?.indexedCount ?? 0}
                            hasEmbeddingCount={sourceStats[type]?.withEmbedding ?? 0}
                            excluded={exclusions.includes(type)}
                            samples={samplesByType[type] ?? []}
                            onToggle={() => toggleSource(type)}
                            syncing={isPending}
                        />
                    ))}
                </div>

                {/* What's NOT indexed yet */}
                {(() => {
                    const notIndexed = SOURCE_ORDER.filter(
                        (t) => !exclusions.includes(t) && (totalCounts[t] ?? 0) > 0 && (sourceStats[t]?.indexedCount ?? 0) === 0
                    );
                    if (!notIndexed.length) return null;
                    return (
                        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                            <div className="mb-3 flex items-center gap-2">
                                <CircleDashed className="h-4 w-4 text-amber-600" />
                                <p className="text-[13px] font-bold text-amber-800">Not yet indexed</p>
                            </div>
                            <p className="mb-3 text-[12px] text-amber-700">
                                These sources have data but nothing in the knowledge index yet. Click &ldquo;Resync Now&rdquo; to index them.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {notIndexed.map((t) => {
                                    const meta = SOURCE_META[t];
                                    const Icon = meta.icon;
                                    return (
                                        <div key={t} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${meta.bg} ${meta.textColor} ring-1 ${meta.ring}`}>
                                            <Icon className="h-3.5 w-3.5" />
                                            {meta.label} ({totalCounts[t]})
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}

                {/* Info footer */}
                <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-start gap-3">
                        <Brain className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div>
                            <p className="text-[12px] font-bold text-slate-700">How the knowledge base works</p>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                Every time you generate content, create slides, or ask the AI assistant anything, Nexora retrieves the most relevant chunks from this index and injects them into the AI&rsquo;s context — keeping all outputs grounded in your institute&rsquo;s real data. Toggle sources off to exclude private or irrelevant data. Changes take effect immediately on resync.
                            </p>
                        </div>
                    </div>
                </div>
            </PageSection>
        </PageShell>
    );
}
