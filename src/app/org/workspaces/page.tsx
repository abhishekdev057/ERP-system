"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowUpRight,
    Braces,
    CheckCircle2,
    Clock3,
    Download,
    Globe,
    Hammer,
    Loader2,
    Sparkles,
    X,
    XCircle,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { TOOL_REGISTRY } from "@/lib/tool-registry";

const CUSTOM_BUILD_TOOLS = TOOL_REGISTRY.filter((tool) => tool.kind !== "software");

type AppRequestStatus = "REQUESTED" | "IN_PROGRESS" | "DELIVERED" | "CONNECTED" | "REJECTED";

type AppRequestRecord = {
    id: string;
    toolId: string;
    status: AppRequestStatus;
    note: string | null;
    adminNote: string | null;
    downloadUrl: string | null;
    credentialsNote: string | null;
    requestedAt: string;
    deliveredAt: string | null;
    connectedAt: string | null;
};

const STATUS_META: Record<AppRequestStatus, { label: string; className: string; icon: typeof Clock3 }> = {
    REQUESTED: { label: "Requested", className: "border-parchment-line bg-parchment-deep text-marigold", icon: Clock3 },
    IN_PROGRESS: { label: "In progress", className: "border-marigold/30 bg-[#f6e8c8] text-[#a66f16]", icon: Hammer },
    DELIVERED: { label: "Ready to download", className: "border-marigold/30 bg-[#f6e8c8] text-[#a66f16]", icon: Download },
    CONNECTED: { label: "Connected", className: "border-emerald-200 bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
    REJECTED: { label: "Not available", className: "border-seal/25 bg-[#f5e6e2] text-seal", icon: XCircle },
};

function StatusBadge({ status }: { status: AppRequestStatus }) {
    const meta = STATUS_META[status];
    const Icon = meta.icon;
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.className}`}>
            <Icon className="h-3.5 w-3.5" /> {meta.label}
        </span>
    );
}

function DomainCard({ isOrgAdmin }: { isOrgAdmin: boolean }) {
    const [domain, setDomain] = useState("");
    const [status, setStatus] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetch("/api/org/website-domain")
            .then((res) => res.json())
            .then((json) => {
                if (cancelled) return;
                setDomain(json?.websiteDomain || "");
                setStatus(json?.websiteDomainStatus || null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    async function saveDomain() {
        setSaving(true);
        try {
            const response = await fetch("/api/org/website-domain", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ websiteDomain: domain }),
            });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Could not save domain.");
                return;
            }
            setDomain(json.websiteDomain);
            setStatus(json.websiteDomainStatus);
            toast.success("Domain saved — we'll set up hosting on our side next.");
        } catch {
            toast.error("Could not save domain.");
        } finally {
            setSaving(false);
        }
    }

    if (loading) return null;

    return (
        <div className="mt-4 rounded-2xl border border-parchment-line bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Globe className="h-3.5 w-3.5 text-marigold" /> Your domain
            </p>
            <p className="mt-1 text-xs text-ink-soft">
                Enter the domain you own (e.g. myinstitute.com). We host the site we build on it.
            </p>
            {isOrgAdmin ? (
                <div className="mt-2.5 flex gap-2">
                    <input
                        value={domain}
                        onChange={(event) => setDomain(event.target.value)}
                        placeholder="myinstitute.com"
                        className="min-w-0 flex-1 rounded-xl border border-parchment-line px-3 py-2 text-xs text-ink outline-none focus:border-marigold focus:ring-2 focus:ring-marigold/20"
                    />
                    <button
                        type="button"
                        disabled={saving || !domain.trim()}
                        onClick={saveDomain}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                    >
                        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                        Save
                    </button>
                </div>
            ) : null}
            {status ? (
                <p className="mt-2.5 text-xs">
                    {status === "active" ? (
                        <span className="font-semibold text-emerald-700">Live — your site is serving on this domain.</span>
                    ) : (
                        <span className="font-semibold text-marigold">
                            Pending — point this domain&apos;s DNS to us and we&apos;ll activate it from our side.
                        </span>
                    )}
                </p>
            ) : null}
        </div>
    );
}

function AppDetailModal({
    tool,
    request,
    delivered,
    isOrgAdmin,
    onRequest,
    onConnect,
    submitting,
    onClose,
}: {
    tool: (typeof CUSTOM_BUILD_TOOLS)[number];
    request: AppRequestRecord | undefined;
    delivered: boolean;
    isOrgAdmin: boolean;
    onRequest: (toolId: string, note: string) => Promise<void>;
    onConnect: (requestId: string) => Promise<void>;
    submitting: boolean;
    onClose: () => void;
}) {
    const [note, setNote] = useState("");
    const status: AppRequestStatus | null = delivered && request?.status !== "CONNECTED" ? "CONNECTED" : request?.status || null;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-parchment-line bg-parchment-card shadow-[0_40px_100px_-40px_rgba(23,35,63,0.55)]">
                <div className="flex items-start justify-between gap-3 border-b border-dashed border-parchment-line p-5">
                    <div className="flex items-start gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-parchment-line bg-white text-ink">
                            <AppIcon appId={tool.id} className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-base font-bold text-ink">{tool.label}</h2>
                            <p className="mt-1 text-xs leading-5 text-ink-soft">{tool.description}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-parchment-deep hover:text-ink">
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="p-5">
                    {status ? <StatusBadge status={status} /> : null}

                    {request?.note ? (
                        <p className="mt-3 rounded-xl bg-parchment-deep p-3 text-xs italic text-ink-soft">&ldquo;{request.note}&rdquo;</p>
                    ) : null}

                    {status === "REJECTED" && request?.adminNote ? (
                        <p className="mt-3 text-xs text-ink-soft">{request.adminNote}</p>
                    ) : null}

                    {(status === "DELIVERED" || status === "CONNECTED") && request?.downloadUrl ? (
                        <a
                            href={request.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white"
                        >
                            <Download className="h-3.5 w-3.5" /> Download build <ArrowUpRight className="h-3 w-3" />
                        </a>
                    ) : null}

                    {request?.credentialsNote ? (
                        <p className="mt-3 text-xs leading-5 text-ink-soft">{request.credentialsNote}</p>
                    ) : null}

                    {status === "DELIVERED" && isOrgAdmin && request ? (
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onConnect(request.id)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 disabled:opacity-60"
                        >
                            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                            I&apos;ve downloaded &amp; connected this
                        </button>
                    ) : null}

                    {!status ? (
                        isOrgAdmin ? (
                            <div className="mt-1 space-y-2">
                                <textarea
                                    value={note}
                                    onChange={(event) => setNote(event.target.value)}
                                    placeholder="Anything specific you want in this build? (optional)"
                                    rows={2}
                                    className="w-full rounded-xl border border-parchment-line bg-white px-3 py-2 text-xs text-ink outline-none focus:border-marigold focus:ring-2 focus:ring-marigold/20"
                                />
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={async () => {
                                        await onRequest(tool.id, note);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                                >
                                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                    Send request
                                </button>
                            </div>
                        ) : (
                            <p className="mt-2 text-xs text-ink-soft">Not requested yet. Ask your organization admin.</p>
                        )
                    ) : null}

                    {tool.id === "institute-website" ? <DomainCard isOrgAdmin={isOrgAdmin} /> : null}
                </div>
            </div>
        </div>
    );
}

export default function OrganizationWorkspacesPage() {
    const { data: session } = useSession();
    const isOrgAdmin = session?.user?.role === "ORG_ADMIN";
    const [allowedTools, setAllowedTools] = useState<string[]>([]);
    const [requests, setRequests] = useState<AppRequestRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [submittingId, setSubmittingId] = useState<string | null>(null);
    const [openToolId, setOpenToolId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        async function load() {
            try {
                const [profileRes, requestsRes] = await Promise.all([
                    fetch("/api/org/profile"),
                    fetch("/api/org/app-requests"),
                ]);
                const profileJson = await profileRes.json().catch(() => ({}));
                const requestsJson = await requestsRes.json().catch(() => ({}));
                if (cancelled) return;
                setAllowedTools(profileJson?.organization?.allowedTools || []);
                setRequests(requestsJson?.requests || []);
            } catch {
                if (!cancelled) toast.error("Could not load your apps & website status.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        void load();
        return () => {
            cancelled = true;
        };
    }, []);

    const requestByToolId = useMemo(() => {
        const map = new Map<string, AppRequestRecord>();
        for (const request of requests) map.set(request.toolId, request);
        return map;
    }, [requests]);

    async function handleRequest(toolId: string, note: string) {
        setSubmittingId(toolId);
        try {
            const response = await fetch("/api/org/app-requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ toolId, note }),
            });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Could not send the request.");
                return;
            }
            setRequests((prev) => [...prev.filter((r) => r.toolId !== toolId), json.request]);
            toast.success("Request sent — we'll be in touch once work starts.");
        } catch {
            toast.error("Could not send the request.");
        } finally {
            setSubmittingId(null);
        }
    }

    async function handleConnect(requestId: string) {
        setSubmittingId(requestId);
        try {
            const response = await fetch(`/api/org/app-requests/${requestId}/connect`, { method: "POST" });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Could not confirm connection.");
                return;
            }
            setRequests((prev) => prev.map((r) => (r.id === requestId ? json.request : r)));
            setAllowedTools((prev) => (prev.includes(json.request.toolId) ? prev : [...prev, json.request.toolId]));
            toast.success("Marked as connected.");
        } catch {
            toast.error("Could not confirm connection.");
        } finally {
            setSubmittingId(null);
        }
    }

    const connectedCount = CUSTOM_BUILD_TOOLS.filter((tool) => allowedTools.includes(tool.id)).length;
    const openTool = CUSTOM_BUILD_TOOLS.find((tool) => tool.id === openToolId);

    return (
        <div className="page-container page-container-wide">
            <header className="page-header">
                <div>
                    <p className="eyebrow">Custom builds</p>
                    <h1>Apps & Website</h1>
                    <p>
                        Mobile apps and a public website built around your institute&apos;s own data and branding —
                        request one here and track it through to delivery. Everyday software tools live in{" "}
                        <Link href="/content-studio" className="font-semibold text-marigold underline underline-offset-2">
                            Command Center
                        </Link>
                        .
                    </p>
                </div>
            </header>

            <section className="mb-6 overflow-hidden rounded-[24px] border border-slate-800 bg-slate-950 p-5 text-white shadow-[0_28px_80px_-52px_rgba(15,23,42,.9)] md:p-6">
                <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-start gap-4">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-marigold-500 text-slate-950">
                            <Braces className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-marigold-300">Now self-serve</p>
                            <h2 className="mt-1 text-xl font-black text-white">Build it live with AI</h2>
                            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300">
                                Create your own app or internal tool, connect Gemini, OpenAI, Anthropic or any REST API,
                                and sync approved Nexora data without waiting for a separate delivery.
                            </p>
                        </div>
                    </div>
                    <Link href="/org/build-studio" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-extrabold text-slate-950">
                        Open Build Studio <ArrowUpRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>

            {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <div key={index} className="h-56 animate-pulse rounded-2xl border border-parchment-line bg-white" />
                    ))}
                </div>
            ) : (
                <>
                    <section className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-parchment-line bg-parchment-card px-5 py-4">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-parchment-deep text-marigold">
                            <Sparkles className="h-5 w-5" />
                        </span>
                        <div>
                            <p className="text-sm font-bold text-ink">
                                {connectedCount} of {CUSTOM_BUILD_TOOLS.length} connected
                            </p>
                            <p className="text-xs text-ink-soft">
                                Each build is generated from your institute profile — name, branding, and the data already in Nexora.
                            </p>
                        </div>
                    </section>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {CUSTOM_BUILD_TOOLS.map((tool) => {
                            const request = requestByToolId.get(tool.id);
                            const delivered = allowedTools.includes(tool.id);
                            const status: AppRequestStatus | null = delivered ? "CONNECTED" : request?.status || null;
                            return (
                                <button
                                    type="button"
                                    key={tool.id}
                                    onClick={() => setOpenToolId(tool.id)}
                                    className="flex flex-col rounded-2xl border border-parchment-line bg-parchment-card p-5 text-left shadow-[0_18px_45px_-38px_rgba(23,35,63,0.35)] transition hover:-translate-y-0.5 hover:border-marigold/40 hover:shadow-[0_24px_55px_-38px_rgba(193,134,31,0.35)]"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <span className="grid h-11 w-11 place-items-center rounded-xl border border-parchment-line bg-white text-ink">
                                            <AppIcon appId={tool.id} className="h-5 w-5" />
                                        </span>
                                        <span className="rounded-full border border-parchment-line bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                                            {tool.kind === "hardware" ? "Hardware" : tool.kind === "ai-physical" ? "Robotics" : "Custom app"}
                                        </span>
                                    </div>
                                    <h3 className="mt-4 text-base font-bold text-ink">{tool.label}</h3>
                                    <p className="mt-1.5 flex-1 text-sm leading-6 text-ink-soft">{tool.description}</p>

                                    <div className="mt-4">
                                        {status ? <StatusBadge status={status} /> : (
                                            <span className="text-xs font-semibold text-marigold">
                                                {isOrgAdmin ? "Tap to request" : "Not requested yet"}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </>
            )}

            {openTool ? (
                <AppDetailModal
                    tool={openTool}
                    request={requestByToolId.get(openTool.id)}
                    delivered={allowedTools.includes(openTool.id)}
                    isOrgAdmin={isOrgAdmin}
                    onRequest={handleRequest}
                    onConnect={handleConnect}
                    submitting={submittingId === openTool.id || submittingId === requestByToolId.get(openTool.id)?.id}
                    onClose={() => setOpenToolId(null)}
                />
            ) : null}
        </div>
    );
}
