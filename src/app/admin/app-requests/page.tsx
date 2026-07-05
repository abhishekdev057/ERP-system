"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { CheckCircle2, Clock3, Hammer, Loader2, XCircle } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { TOOL_REGISTRY } from "@/lib/tool-registry";

const TOOL_LABEL_BY_ID = new Map(TOOL_REGISTRY.map((tool) => [tool.id, tool.label]));

type AppRequestRecord = {
    id: string;
    toolId: string;
    status: "REQUESTED" | "IN_PROGRESS" | "DELIVERED" | "REJECTED";
    note: string | null;
    adminNote: string | null;
    liveUrl: string | null;
    credentialsNote: string | null;
    requestedAt: string;
    deliveredAt: string | null;
    organization: { id: string; name: string };
    requestedBy: { id: string; name: string | null; email: string | null } | null;
};

const STATUS_ORDER: AppRequestRecord["status"][] = ["REQUESTED", "IN_PROGRESS", "DELIVERED", "REJECTED"];

const STATUS_META: Record<AppRequestRecord["status"], { label: string; className: string; icon: typeof Clock3 }> = {
    REQUESTED: { label: "Requested", className: "border-parchment-line bg-parchment-deep text-marigold", icon: Clock3 },
    IN_PROGRESS: { label: "In progress", className: "border-marigold/30 bg-[#f6e8c8] text-[#a66f16]", icon: Hammer },
    DELIVERED: { label: "Delivered", className: "border-emerald-200 bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
    REJECTED: { label: "Rejected", className: "border-seal/25 bg-[#f5e6e2] text-seal", icon: XCircle },
};

function DeliverForm({ onSubmit, busy }: { onSubmit: (liveUrl: string, credentialsNote: string) => void; busy: boolean }) {
    const [liveUrl, setLiveUrl] = useState("");
    const [credentialsNote, setCredentialsNote] = useState("");
    return (
        <div className="mt-3 space-y-2 rounded-xl border border-parchment-line bg-white p-3">
            <input
                value={liveUrl}
                onChange={(event) => setLiveUrl(event.target.value)}
                placeholder="Live URL (app store link, website URL, etc.)"
                className="w-full rounded-lg border border-parchment-line px-3 py-2 text-xs outline-none focus:border-marigold"
            />
            <textarea
                value={credentialsNote}
                onChange={(event) => setCredentialsNote(event.target.value)}
                placeholder="Access notes for the org (login steps, credentials, etc.)"
                rows={2}
                className="w-full rounded-lg border border-parchment-line px-3 py-2 text-xs outline-none focus:border-marigold"
            />
            <button
                type="button"
                disabled={busy}
                onClick={() => onSubmit(liveUrl, credentialsNote)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Mark delivered
            </button>
        </div>
    );
}

export default function AdminAppRequestsPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [requests, setRequests] = useState<AppRequestRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [deliveringId, setDeliveringId] = useState<string | null>(null);

    useEffect(() => {
        if (status === "unauthenticated" || (status === "authenticated" && session?.user?.role !== "SYSTEM_ADMIN")) {
            router.replace("/");
        }
    }, [status, session, router]);

    useEffect(() => {
        if (session?.user?.role !== "SYSTEM_ADMIN") return;
        let cancelled = false;
        fetch("/api/admin/app-requests")
            .then((res) => res.json())
            .then((json) => {
                if (!cancelled) setRequests(json?.requests || []);
            })
            .catch(() => {
                if (!cancelled) toast.error("Could not load app requests.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [session]);

    const sorted = useMemo(
        () =>
            [...requests].sort(
                (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
                    || new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
            ),
        [requests]
    );

    async function updateRequest(id: string, body: Record<string, unknown>) {
        setBusyId(id);
        try {
            const response = await fetch(`/api/admin/app-requests/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Update failed.");
                return;
            }
            setRequests((prev) => prev.map((request) => (request.id === id ? { ...request, ...json.request } : request)));
            toast.success("Updated.");
            setDeliveringId(null);
        } catch {
            toast.error("Update failed.");
        } finally {
            setBusyId(null);
        }
    }

    if (status === "loading" || loading) {
        return (
            <div className="page-container flex min-h-[60vh] flex-col items-center justify-center gap-4">
                <Loader2 className="h-8 w-8 animate-spin text-ink" />
            </div>
        );
    }

    if (!session || session.user.role !== "SYSTEM_ADMIN") return null;

    const pendingCount = requests.filter((request) => request.status === "REQUESTED" || request.status === "IN_PROGRESS").length;

    return (
        <div className="page-container page-container-wide">
            <header className="page-header">
                <div>
                    <span className="eyebrow flex items-center gap-2">
                        <Hammer className="h-4 w-4" /> System Administration
                    </span>
                    <h1 className="heading-xl">App & Website Requests</h1>
                    <p className="max-w-3xl text-sm text-slate-500">
                        Custom mobile apps and websites institutes have requested — move each through Requested →
                        In progress → Delivered. Marking one delivered also grants it to the organization automatically.
                    </p>
                </div>
                <span className="rounded-full border border-parchment-line bg-white px-3 py-1.5 text-xs font-bold text-ink">
                    {pendingCount} pending
                </span>
            </header>

            {sorted.length === 0 ? (
                <section className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-parchment-line bg-white text-center">
                    <p className="text-sm text-ink-soft">No app or website requests yet.</p>
                </section>
            ) : (
                <div className="space-y-3">
                    {sorted.map((request) => {
                        const meta = STATUS_META[request.status];
                        const StatusIcon = meta.icon;
                        const busy = busyId === request.id;
                        return (
                            <article key={request.id} className="rounded-2xl border border-parchment-line bg-parchment-card p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-parchment-line bg-white text-ink">
                                            <AppIcon appId={request.toolId} className="h-5 w-5" />
                                        </span>
                                        <div>
                                            <p className="text-sm font-bold text-ink">
                                                {TOOL_LABEL_BY_ID.get(request.toolId) || request.toolId}
                                            </p>
                                            <p className="text-xs text-ink-soft">
                                                {request.organization.name} · requested {new Date(request.requestedAt).toLocaleDateString("en-GB")}
                                                {request.requestedBy?.name ? ` by ${request.requestedBy.name}` : ""}
                                            </p>
                                            {request.note ? <p className="mt-1.5 text-xs italic text-ink-soft">&ldquo;{request.note}&rdquo;</p> : null}
                                        </div>
                                    </div>
                                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.className}`}>
                                        <StatusIcon className="h-3.5 w-3.5" /> {meta.label}
                                    </span>
                                </div>

                                {request.status === "DELIVERED" && request.liveUrl ? (
                                    <p className="mt-3 text-xs text-emerald-700">
                                        Live at{" "}
                                        <a href={request.liveUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                                            {request.liveUrl}
                                        </a>
                                    </p>
                                ) : null}

                                {request.status === "REQUESTED" || request.status === "IN_PROGRESS" ? (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {request.status === "REQUESTED" ? (
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => updateRequest(request.id, { status: "IN_PROGRESS" })}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-parchment-line bg-white px-3 py-2 text-xs font-bold text-ink disabled:opacity-60"
                                            >
                                                Start building
                                            </button>
                                        ) : null}
                                        <button
                                            type="button"
                                            onClick={() => setDeliveringId(deliveringId === request.id ? null : request.id)}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white"
                                        >
                                            Mark delivered
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => updateRequest(request.id, { status: "REJECTED" })}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-seal/30 bg-white px-3 py-2 text-xs font-bold text-seal disabled:opacity-60"
                                        >
                                            Decline
                                        </button>
                                    </div>
                                ) : null}

                                {deliveringId === request.id ? (
                                    <DeliverForm
                                        busy={busy}
                                        onSubmit={(liveUrl, credentialsNote) =>
                                            updateRequest(request.id, { status: "DELIVERED", liveUrl, credentialsNote })
                                        }
                                    />
                                ) : null}
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
