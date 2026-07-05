"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowUpRight,
    CheckCircle2,
    Clock3,
    Hammer,
    Loader2,
    Sparkles,
    XCircle,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { TOOL_REGISTRY } from "@/lib/tool-registry";

const CUSTOM_BUILD_TOOLS = TOOL_REGISTRY.filter((tool) => tool.kind !== "software");

type AppRequestStatus = "REQUESTED" | "IN_PROGRESS" | "DELIVERED" | "REJECTED";

type AppRequestRecord = {
    id: string;
    toolId: string;
    status: AppRequestStatus;
    note: string | null;
    adminNote: string | null;
    liveUrl: string | null;
    credentialsNote: string | null;
    requestedAt: string;
    deliveredAt: string | null;
};

function CardState({
    toolId,
    allowedTools,
    request,
    isOrgAdmin,
    onRequest,
    submitting,
}: {
    toolId: string;
    allowedTools: string[];
    request: AppRequestRecord | undefined;
    isOrgAdmin: boolean;
    onRequest: (toolId: string, note: string) => Promise<void>;
    submitting: boolean;
}) {
    const [noteOpen, setNoteOpen] = useState(false);
    const [note, setNote] = useState("");

    const delivered = allowedTools.includes(toolId);

    if (delivered) {
        return (
            <div className="mt-4 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Delivered
                </p>
                {request?.liveUrl ? (
                    <a
                        href={request.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline underline-offset-2"
                    >
                        Open {toolId === "institute-website" ? "website" : "app"} <ArrowUpRight className="h-3 w-3" />
                    </a>
                ) : (
                    <p className="text-xs text-emerald-700/80">Live — contact your Nexora rep for access details.</p>
                )}
                {request?.credentialsNote ? (
                    <p className="text-xs leading-5 text-emerald-800/90">{request.credentialsNote}</p>
                ) : null}
            </div>
        );
    }

    if (request?.status === "REQUESTED") {
        return (
            <div className="mt-4 rounded-2xl border border-parchment-line bg-parchment-deep p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-marigold">
                    <Clock3 className="h-3.5 w-3.5" /> Requested
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                    Sent {new Date(request.requestedAt).toLocaleDateString("en-GB")} — we&apos;ll follow up once work starts.
                </p>
            </div>
        );
    }

    if (request?.status === "IN_PROGRESS") {
        return (
            <div className="mt-4 rounded-2xl border border-marigold/30 bg-[#f6e8c8] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#a66f16]">
                    <Hammer className="h-3.5 w-3.5" /> In progress
                </p>
                <p className="mt-1 text-xs text-ink-soft">Being built for your institute right now.</p>
            </div>
        );
    }

    return (
        <div className="mt-4">
            {request?.status === "REJECTED" ? (
                <div className="mb-2 rounded-2xl border border-seal/25 bg-[#f5e6e2] p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-seal">
                        <XCircle className="h-3.5 w-3.5" /> Not available right now
                    </p>
                    {request.adminNote ? <p className="mt-1 text-xs text-ink-soft">{request.adminNote}</p> : null}
                </div>
            ) : null}

            {isOrgAdmin ? (
                noteOpen ? (
                    <div className="space-y-2">
                        <textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="Anything specific you want in this build? (optional)"
                            rows={2}
                            className="w-full rounded-xl border border-parchment-line bg-white px-3 py-2 text-xs text-ink outline-none focus:border-marigold focus:ring-2 focus:ring-marigold/20"
                        />
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={async () => {
                                    await onRequest(toolId, note);
                                    setNoteOpen(false);
                                    setNote("");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                            >
                                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                Send request
                            </button>
                            <button
                                type="button"
                                onClick={() => setNoteOpen(false)}
                                className="rounded-xl border border-parchment-line px-3 py-2 text-xs font-semibold text-ink-soft"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setNoteOpen(true)}
                        className="w-full rounded-2xl border border-dashed border-parchment-line bg-white px-3 py-2.5 text-xs font-bold text-ink transition hover:border-marigold hover:text-marigold"
                    >
                        Request this {toolId === "institute-website" ? "website" : "app"}
                    </button>
                )
            ) : (
                <p className="text-xs text-ink-soft">Not requested yet. Ask your organization admin.</p>
            )}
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

    const deliveredCount = CUSTOM_BUILD_TOOLS.filter((tool) => allowedTools.includes(tool.id)).length;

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
                                {deliveredCount} of {CUSTOM_BUILD_TOOLS.length} delivered
                            </p>
                            <p className="text-xs text-ink-soft">
                                Each build is generated from your institute profile — name, branding, and the data already in Nexora.
                            </p>
                        </div>
                    </section>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {CUSTOM_BUILD_TOOLS.map((tool) => (
                            <article
                                key={tool.id}
                                className="flex flex-col rounded-2xl border border-parchment-line bg-parchment-card p-5 shadow-[0_18px_45px_-38px_rgba(23,35,63,0.35)]"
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

                                <CardState
                                    toolId={tool.id}
                                    allowedTools={allowedTools}
                                    request={requestByToolId.get(tool.id)}
                                    isOrgAdmin={isOrgAdmin}
                                    onRequest={handleRequest}
                                    submitting={submittingId === tool.id}
                                />
                            </article>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
