"use client";

import { useState, useTransition } from "react";
import {
    BookOpen,
    Calendar,
    CheckCircle2,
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
    Users,
    XCircle,
} from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";
import { humanize } from "@/lib/utils";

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

const SOURCE_META: Record<SourceType, { label: string; desc: string; icon: React.ElementType }> = {
    ORGANIZATION: { label: "Institute profile", desc: "Name, subjects, boards and the way you like to sound", icon: Layers },
    MEMBER: { label: "Staff", desc: "Who works here and what they do", icon: Users },
    STUDENT: { label: "Students", desc: "Profiles, batches, fees and conversations", icon: GraduationCap },
    BOOK: { label: "Books", desc: "Text from the books you uploaded", icon: BookOpen },
    DOCUMENT: { label: "Papers and PDFs", desc: "Extracted questions, topics and notes", icon: FileText },
    GENERATED_MEDIA: { label: "Images and videos you made", desc: "Past posters and reels, so new ones match", icon: ImageIcon },
    MEDIA_SCHEDULE: { label: "Post schedule", desc: "What is going out and when", icon: Calendar },
    WHITEBOARD: { label: "Whiteboards", desc: "Saved boards and the notes on them", icon: ClipboardList },
    ASSET: { label: "Uploaded files", desc: "File names, classes, subjects and download links", icon: HardDrive },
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
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    return `${Math.floor(hrs / 24)} days ago`;
}

function SourceRow({ type, totalCount, indexedCount, excluded, samples, onToggle, syncing }: {
    type: SourceType;
    totalCount: number;
    indexedCount: number;
    excluded: boolean;
    samples: IndexItem[];
    onToggle: () => void;
    syncing: boolean;
}) {
    const { label, desc, icon: Icon } = SOURCE_META[type];
    const locked = type === "ORGANIZATION";
    const read = Math.min(indexedCount, totalCount);
    const status = excluded
        ? "Switched off"
        : totalCount === 0
            ? "Nothing here yet"
            : read === 0
                ? `${totalCount} waiting for an update`
                : read >= totalCount
                    ? `All ${totalCount} read`
                    : `${read} of ${totalCount} read`;

    return (
        <li className="nx-source-row">
            <Icon className="nx-source-icon" aria-hidden="true" />
            <div className="min-w-0 flex-1">
                <strong>{label}</strong>
                <p>{desc}</p>
                {!excluded && samples.length > 0 ? (
                    <details>
                        <summary>See examples</summary>
                        <ul>
                            {samples.map((item, index) => <li key={index}>{item.title}</li>)}
                        </ul>
                    </details>
                ) : null}
            </div>
            <span className={`nx-source-status${!excluded && totalCount > 0 && read >= totalCount ? " is-done" : ""}`}>{status}</span>
            <button
                type="button"
                role="switch"
                aria-checked={!excluded}
                aria-label={`Let the AI read ${label.toLowerCase()}`}
                title={locked ? "The institute profile is always on" : undefined}
                disabled={syncing || locked}
                onClick={onToggle}
                className="nx-switch"
            >
                <span />
            </button>
        </li>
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
                setSyncLog("Done. The AI now has your latest records.");
                if (data.summary) {
                    setState((prev) => prev ? { ...prev, itemCount: data.summary.totalIndexedItems } : prev);
                }
            } else {
                setSyncError(data.error || "The update did not finish. Please try again.");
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
                setSyncLog("Saved.");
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
            setAnswer(String(data.answer || "Nothing in your records matches that."));
            setAnswerReferences(Array.isArray(data.references) ? data.references : []);
            setAnswerMode(String(data.retrievalMode || "retrieval"));
        } catch (error) {
            setAnswer(error instanceof Error ? error.message : "Knowledge search failed.");
            setAnswerMode("error");
        } finally {
            setAsking(false);
        }
    }

    const activeSources = SOURCE_ORDER.filter((type) => !exclusions.includes(type));
    const totalItems = activeSources.reduce((sum, type) => sum + (totalCounts[type] ?? 0), 0);
    const totalRead = activeSources.reduce((sum, type) => sum + Math.min(sourceStats[type]?.indexedCount ?? 0, totalCounts[type] ?? 0), 0);

    return (
        <PageShell>
            <header className="page-header">
                <div>
                    <h1>AI knowledge</h1>
                    <p>Choose what the AI may read about {orgName}, and ask it questions about your own records.</p>
                </div>
                <div>
                    <button type="button" onClick={doResync} disabled={isPending} className="btn btn-primary">
                        <RefreshCw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
                        {isPending ? "Updating…" : "Update now"}
                    </button>
                </div>
            </header>

            <div aria-live="polite">
                {syncLog ? <p className="nx-note is-ok"><CheckCircle2 aria-hidden="true" />{syncLog}</p> : null}
                {syncError ? <p className="nx-note is-bad"><XCircle aria-hidden="true" />{syncError}</p> : null}
                {state?.lastError && !syncLog && !syncError ? (
                    <p className="nx-note is-warn"><ShieldAlert aria-hidden="true" />The last update had a problem: {state.lastError}</p>
                ) : null}
            </div>

            <section className="surface p-5 sm:p-6">
                <h2 className="text-lg font-bold">Ask about your institute</h2>
                <p className="mt-1 text-sm text-ink-soft">Find a student, a fee balance, a file or a book. Answers come only from your own records.</p>
                <form onSubmit={askKnowledge} className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        minLength={2}
                        maxLength={600}
                        aria-label="Your question"
                        placeholder="For example: Class 11 Physics ke videos dikhao"
                        className="input min-w-0 flex-1"
                    />
                    <button type="submit" disabled={asking || query.trim().length < 2} className="btn btn-primary justify-center">
                        {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                        {asking ? "Searching…" : "Ask"}
                    </button>
                </form>
                {answer ? (
                    <div className="mt-5 border-t border-parchment-line pt-5" aria-live="polite">
                        <p className={`whitespace-pre-wrap text-sm leading-6 ${answerMode === "error" ? "text-rose-700" : "text-ink"}`}>{answer}</p>
                        {answerReferences.length ? (
                            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                                {answerReferences.map((reference, index) => (
                                    <li key={`${reference.citationId || index}-${reference.title}`} className="rounded-xl border border-parchment-line p-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-xs text-ink-soft">{humanize(reference.type)}</p>
                                                <p className="mt-0.5 truncate text-sm font-bold text-ink">{reference.title}</p>
                                            </div>
                                            {reference.href ? (
                                                <a href={reference.href} aria-label={`Open ${reference.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-parchment-line text-ink-soft hover:border-marigold-500 hover:text-ink">
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                </a>
                                            ) : null}
                                        </div>
                                        <p className="mt-2 line-clamp-3 text-xs leading-5 text-ink-soft">{reference.summary}</p>
                                        {reference.photoUrl ? <a href={reference.photoUrl} className="mt-2 inline-flex text-xs font-semibold text-marigold-700 underline">Open photo</a> : null}
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </div>
                ) : null}
            </section>

            <section className="surface mt-5 overflow-hidden">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-parchment-line px-5 py-4 sm:px-6">
                    <h2 className="text-lg font-bold">What the AI can read</h2>
                    <p className="text-sm text-ink-soft">
                        {totalRead} of {totalItems} records read. Last updated: {formatRelativeTime(state?.lastSuccessfulSyncAt ?? null).toLowerCase()}.
                    </p>
                </div>
                <ul>
                    {SOURCE_ORDER.map((type) => (
                        <SourceRow
                            key={type}
                            type={type}
                            totalCount={totalCounts[type] ?? 0}
                            indexedCount={sourceStats[type]?.indexedCount ?? 0}
                            excluded={exclusions.includes(type)}
                            samples={samplesByType[type] ?? []}
                            onToggle={() => toggleSource(type)}
                            syncing={isPending}
                        />
                    ))}
                </ul>
            </section>
            <p className="mt-4 text-sm text-ink-soft">Anything switched off is left out of AI answers, posts and slides.</p>
        </PageShell>
    );
}
