"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowUpRight,
    CheckCircle2,
    Clock3,
    FileUp,
    Globe,
    Hammer,
    Inbox,
    Link2,
    Loader2,
    Upload,
    X,
    XCircle,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AdminEmpty, AdminBanner, Pill, adminInputClass, formatAdminDate, type AdminTone } from "@/components/admin/AdminUI";
import { TOOL_REGISTRY } from "@/lib/tool-registry";
import { fetchUploadWithRetry } from "@/lib/client-upload";
import { cn } from "@/lib/utils";

const TOOL_LABEL_BY_ID = new Map(TOOL_REGISTRY.map((tool) => [tool.id, tool.label]));

type RequestStatus = "REQUESTED" | "IN_PROGRESS" | "DELIVERED" | "CONNECTED" | "REJECTED";

type AppRequestRecord = {
    id: string;
    toolId: string;
    status: RequestStatus;
    note: string | null;
    adminNote: string | null;
    downloadUrl: string | null;
    credentialsNote: string | null;
    requestedAt: string;
    deliveredAt: string | null;
    connectedAt: string | null;
    organization: { id: string; name: string; websiteDomain: string | null; websiteDomainStatus: string | null };
    requestedBy: { id: string; name: string | null; email: string | null } | null;
};

const STATUS_ORDER: RequestStatus[] = ["REQUESTED", "IN_PROGRESS", "DELIVERED", "CONNECTED", "REJECTED"];
const PIPELINE: RequestStatus[] = ["REQUESTED", "IN_PROGRESS", "DELIVERED", "CONNECTED"];

const STATUS_META: Record<RequestStatus, { label: string; tone: AdminTone; icon: typeof Clock3 }> = {
    REQUESTED: { label: "Requested", tone: "brand", icon: Clock3 },
    IN_PROGRESS: { label: "In progress", tone: "info", icon: Hammer },
    DELIVERED: { label: "Ready to download", tone: "warn", icon: Upload },
    CONNECTED: { label: "Connected", tone: "ok", icon: CheckCircle2 },
    REJECTED: { label: "Declined", tone: "danger", icon: XCircle },
};

type FilterId = RequestStatus | "OPEN" | "ALL";

const PIPELINE_STEPS: Array<{ id: RequestStatus; hint: string }> = [
    { id: "REQUESTED", hint: "Not started yet" },
    { id: "IN_PROGRESS", hint: "Being built" },
    { id: "DELIVERED", hint: "With the institute" },
    { id: "CONNECTED", hint: "In use" },
];

const OTHER_FILTERS: Array<{ id: FilterId; label: string }> = [
    { id: "OPEN", label: "Needs you" },
    { id: "ALL", label: "All" },
    { id: "REJECTED", label: "Declined" },
];

function matchesFilter(status: RequestStatus, filter: FilterId) {
    if (filter === "ALL") return true;
    if (filter === "OPEN") return status === "REQUESTED" || status === "IN_PROGRESS";
    return status === filter;
}

function PipelineSteps({ status }: { status: RequestStatus }) {
    if (status === "REJECTED") return null;
    const currentIndex = PIPELINE.indexOf(status);
    return (
        <ol className="adm-steps" data-finished={status === "CONNECTED"}>
            {PIPELINE.map((step, index) => (
                <li key={step} data-done={index < currentIndex} data-now={index === currentIndex} aria-current={index === currentIndex ? "step" : undefined}>
                    {STATUS_META[step].label}
                </li>
            ))}
        </ol>
    );
}

function DeliverForm({
    onUpload,
    onSubmitUrl,
    onCancel,
    busy,
}: {
    onUpload: (file: File) => void;
    onSubmitUrl: (downloadUrl: string, credentialsNote: string) => void;
    onCancel: () => void;
    busy: boolean;
}) {
    const [downloadUrl, setDownloadUrl] = useState("");
    const [credentialsNote, setCredentialsNote] = useState("");
    const [fileName, setFileName] = useState<string | null>(null);

    return (
        <div className="mt-4 rounded-xl border border-parchment-line bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">Deliver the build</p>
                <button
                    type="button"
                    onClick={onCancel}
                    aria-label="Close delivery form"
                    className="grid h-7 w-7 place-items-center rounded-lg text-ink-soft hover:bg-parchment-deep hover:text-ink"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)] lg:items-stretch">
                <label
                    className={cn(
                        "flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-parchment-line bg-parchment/60 px-3 py-4 text-center transition hover:border-marigold-400",
                        busy && "pointer-events-none opacity-60"
                    )}
                >
                    {busy && fileName ? (
                        <Loader2 className="h-5 w-5 animate-spin text-marigold-600" aria-hidden="true" />
                    ) : (
                        <FileUp className="h-5 w-5 text-marigold-600" aria-hidden="true" />
                    )}
                    <span className="text-xs font-bold text-ink">
                        {busy && fileName ? `Uploading ${fileName}…` : "Upload build file"}
                    </span>
                    <span className="text-[13px] text-ink-soft">APK, IPA, ZIP or installer</span>
                    <input
                        type="file"
                        className="sr-only"
                        disabled={busy}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) {
                                setFileName(file.name);
                                onUpload(file);
                            }
                            event.target.value = "";
                        }}
                    />
                </label>

                <div className="flex items-center gap-2 text-sm text-ink-soft lg:flex-col">
                    <span className="h-px flex-1 bg-parchment-line lg:h-auto lg:w-px" />
                    or
                    <span className="h-px flex-1 bg-parchment-line lg:h-auto lg:w-px" />
                </div>

                <div className="flex flex-col gap-2">
                    <label className="relative block">
                        <span className="sr-only">Download URL</span>
                        <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                        <input
                            type="url"
                            value={downloadUrl}
                            onChange={(event) => setDownloadUrl(event.target.value)}
                            placeholder="https://… (store link or hosted file)"
                            className={cn(adminInputClass, "pl-9")}
                        />
                    </label>
                    <textarea
                        value={credentialsNote}
                        onChange={(event) => setCredentialsNote(event.target.value)}
                        placeholder="Setup notes for the institute — install steps, login, etc. (optional)"
                        rows={2}
                        className={cn(adminInputClass, "h-auto min-h-[64px] py-2")}
                    />
                    <button
                        type="button"
                        disabled={busy || !downloadUrl.trim()}
                        onClick={() => onSubmitUrl(downloadUrl.trim(), credentialsNote)}
                        className="btn btn-primary inline-flex items-center justify-center gap-1.5 self-start disabled:opacity-60"
                    >
                        {busy && !fileName ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                        Save link as ready
                    </button>
                </div>
            </div>
        </div>
    );
}

function RequestsSkeleton() {
    return (
        <div className="page-container page-container-wide" aria-busy="true" aria-label="Loading requests">
            <div className="adm-banner h-[200px] animate-pulse" />
            <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="surface h-32 animate-pulse" />
                ))}
            </div>
        </div>
    );
}

export default function AdminAppRequestsPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const isAdmin = session?.user?.role === "SYSTEM_ADMIN";
    const [requests, setRequests] = useState<AppRequestRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [deliveringId, setDeliveringId] = useState<string | null>(null);
    const [decliningRequest, setDecliningRequest] = useState<AppRequestRecord | null>(null);
    const [pickedFilter, setPickedFilter] = useState<FilterId | null>(null);

    useEffect(() => {
        if (status === "unauthenticated" || (status === "authenticated" && !isAdmin)) {
            router.replace("/");
        }
    }, [status, isAdmin, router]);

    useEffect(() => {
        if (!isAdmin) return;
        let cancelled = false;
        fetch("/api/admin/app-requests")
            .then(async (res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((json) => {
                if (!cancelled) setRequests(json?.requests || []);
            })
            .catch(() => {
                if (!cancelled) {
                    setLoadFailed(true);
                    toast.error("Could not load app requests.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isAdmin]);

    const counts = useMemo(() => {
        const result = {} as Record<FilterId, number>;
        for (const id of [...STATUS_ORDER, "OPEN", "ALL"] as FilterId[]) result[id] = requests.filter((request) => matchesFilter(request.status, id)).length;
        return result;
    }, [requests]);

    // Start on what needs work, or on everything when nothing does.
    const activeFilter: FilterId = pickedFilter ?? (counts.OPEN > 0 ? "OPEN" : "ALL");

    const visible = useMemo(() => {
        return requests
            .filter((request) => matchesFilter(request.status, activeFilter))
            .sort(
                (a, b) =>
                    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
                    new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
            );
    }, [requests, activeFilter]);

    async function updateRequest(id: string, body: Record<string, unknown>, successMessage = "Updated.") {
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
            toast.success(successMessage);
            setDeliveringId(null);
        } catch {
            toast.error("Update failed.");
        } finally {
            setBusyId(null);
        }
    }

    async function uploadBuild(id: string, file: File) {
        setBusyId(id);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const response = await fetchUploadWithRetry(`/api/admin/app-requests/${id}/upload`, { method: "POST", body: formData });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Upload failed.");
                return;
            }
            setRequests((prev) => prev.map((request) => (request.id === id ? { ...request, ...json.request } : request)));
            toast.success("Build uploaded — ready to download.");
            setDeliveringId(null);
        } catch {
            toast.error("Upload failed.");
        } finally {
            setBusyId(null);
        }
    }

    async function markDomainActive(organizationId: string) {
        setBusyId(organizationId);
        try {
            const response = await fetch(`/api/admin/organizations/${organizationId}/website-domain`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ websiteDomainStatus: "active" }),
            });
            const json = await response.json().catch(() => ({}));
            if (!response.ok) {
                toast.error(json?.error || "Update failed.");
                return;
            }
            setRequests((prev) =>
                prev.map((request) =>
                    request.organization.id === organizationId
                        ? { ...request, organization: { ...request.organization, websiteDomainStatus: json.websiteDomainStatus } }
                        : request
                )
            );
            toast.success("Domain marked active.");
        } catch {
            toast.error("Update failed.");
        } finally {
            setBusyId(null);
        }
    }

    if (status === "loading" || (isAdmin && loading)) return <RequestsSkeleton />;
    if (!session || !isAdmin) return null;

    return (
        <div className="page-container page-container-wide">
            <AdminBanner
                photo="city-roads"
                title={counts.OPEN > 0 ? <>{counts.OPEN} request{counts.OPEN === 1 ? "" : "s"} <em>to build</em></> : <>No requests <em>waiting</em></>}
                description="Apps and websites that institutes have asked for. When one is ready, share the file or link here and the institute connects it."
            />

            {loadFailed ? (
                <AdminEmpty icon={XCircle} title="Requests couldn't be loaded" description="The requests endpoint returned an error. Refresh the page to try again." />
            ) : requests.length === 0 ? (
                <AdminEmpty icon={Inbox} title="No requests yet" description="When an institute asks for a custom app or website from its Apps & website page, it shows up here." />
            ) : (
                <div className="flex flex-col gap-4">
                    <div className="adm-pipe" role="group" aria-label="Filter by step">
                        {PIPELINE_STEPS.map((step) => (
                            <button key={step.id} type="button" aria-pressed={activeFilter === step.id} onClick={() => setPickedFilter(step.id)}>
                                <b>{counts[step.id]}</b>
                                <span>{STATUS_META[step.id].label}</span>
                                <small>{step.hint}</small>
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {OTHER_FILTERS.map((entry) => (
                            <button
                                key={entry.id}
                                type="button"
                                aria-pressed={activeFilter === entry.id}
                                onClick={() => setPickedFilter(entry.id)}
                                className={cn(
                                    "inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-bold transition",
                                    activeFilter === entry.id ? "border-ink bg-ink text-white" : "border-parchment-line bg-white text-ink hover:border-ink"
                                )}
                            >
                                {entry.label} <span className="font-medium opacity-75">{counts[entry.id]}</span>
                            </button>
                        ))}
                    </div>

                    {visible.length === 0 ? (
                        <AdminEmpty icon={CheckCircle2} title="Nothing here" description="No requests are in this state right now." />
                    ) : (
                        <ul className="flex flex-col gap-3">
                            {visible.map((request) => {
                                const meta = STATUS_META[request.status];
                                const busy = busyId === request.id;
                                const isWebsite = request.toolId === "institute-website";
                                const isOpen = request.status === "REQUESTED" || request.status === "IN_PROGRESS";
                                return (
                                    <li key={request.id} className="surface p-5 sm:p-7">
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <span className="adm-icon">
                                                    <AppIcon appId={request.toolId} />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="font-display text-xl font-semibold leading-tight text-ink sm:text-[22px]">
                                                        {TOOL_LABEL_BY_ID.get(request.toolId) || request.toolId}
                                                    </p>
                                                    <p className="mt-1 text-sm leading-5 text-ink-soft">
                                                        <span className="font-semibold text-ink">{request.organization.name}</span>
                                                        {", asked on"} {formatAdminDate(request.requestedAt)}
                                                        {request.requestedBy?.name ? ` by ${request.requestedBy.name}` : ""}
                                                    </p>
                                                </div>
                                            </div>
                                            {request.status === "REJECTED" ? <Pill tone={meta.tone} icon={meta.icon} className="self-start">{meta.label}</Pill> : null}
                                        </div>
                                        <PipelineSteps status={request.status} />

                                        {request.note ? (
                                            <blockquote className="mt-5 rounded-xl bg-parchment-deep/70 px-4 py-3 text-[15px] leading-6 text-ink">
                                                &ldquo;{request.note}&rdquo;
                                            </blockquote>
                                        ) : null}

                                        {isWebsite && request.organization.websiteDomain ? (
                                            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-parchment-line bg-white px-3 py-2">
                                                <Globe className="h-4 w-4 shrink-0 text-marigold-600" aria-hidden="true" />
                                                <span className="min-w-0 break-all text-sm font-bold text-ink">{request.organization.websiteDomain}</span>
                                                {request.organization.websiteDomainStatus === "active" ? (
                                                    <Pill tone="ok">Domain active</Pill>
                                                ) : (
                                                    <>
                                                        <Pill tone="warn">Pending DNS</Pill>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === request.organization.id}
                                                            onClick={() => markDomainActive(request.organization.id)}
                                                            className="btn btn-secondary ml-auto inline-flex h-8 min-h-0 items-center gap-1.5"
                                                        >
                                                            {busyId === request.organization.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                                                            Mark domain active
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        ) : null}

                                        {(request.status === "DELIVERED" || request.status === "CONNECTED") && request.downloadUrl ? (
                                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-sm">
                                                <a
                                                    href={request.downloadUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex min-w-0 items-center gap-1 font-bold text-emerald-800 hover:underline"
                                                >
                                                    <span className="truncate">{request.downloadUrl}</span>
                                                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                </a>
                                                {request.deliveredAt ? <span className="text-emerald-700">Delivered {formatAdminDate(request.deliveredAt)}</span> : null}
                                                {request.connectedAt ? <span className="text-emerald-700">· Connected {formatAdminDate(request.connectedAt)}</span> : null}
                                            </div>
                                        ) : null}

                                        {request.credentialsNote && request.status !== "REJECTED" ? (
                                            <p className="mt-3 text-sm leading-6 text-ink-soft">
                                                <span className="font-bold text-ink">Setup notes: </span>
                                                {request.credentialsNote}
                                            </p>
                                        ) : null}

                                        {request.status === "REJECTED" && request.adminNote ? (
                                            <p className="mt-3 text-sm leading-6 text-seal-700">{request.adminNote}</p>
                                        ) : null}

                                        {isOpen ? (
                                            <div className="mt-4 flex flex-col gap-2 border-t border-dashed border-parchment-line pt-4 sm:flex-row sm:flex-wrap">
                                                {request.status === "REQUESTED" ? (
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => updateRequest(request.id, { status: "IN_PROGRESS" }, "Marked in progress.")}
                                                        className="btn btn-secondary inline-flex items-center justify-center gap-1.5"
                                                    >
                                                        {busy && deliveringId !== request.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Hammer className="h-3.5 w-3.5" aria-hidden="true" />}
                                                        Start building
                                                    </button>
                                                ) : null}
                                                <button
                                                    type="button"
                                                    aria-expanded={deliveringId === request.id}
                                                    onClick={() => setDeliveringId(deliveringId === request.id ? null : request.id)}
                                                    className="btn btn-primary inline-flex items-center justify-center gap-1.5"
                                                >
                                                    <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Mark ready to download
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => setDecliningRequest(request)}
                                                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-bold text-seal-600 transition hover:bg-seal-50 hover:text-seal-700 disabled:opacity-60 sm:ml-auto"
                                                >
                                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Decline
                                                </button>
                                            </div>
                                        ) : null}

                                        {deliveringId === request.id ? (
                                            <DeliverForm
                                                busy={busy}
                                                onCancel={() => setDeliveringId(null)}
                                                onUpload={(file) => uploadBuild(request.id, file)}
                                                onSubmitUrl={(downloadUrl, credentialsNote) =>
                                                    updateRequest(request.id, { status: "DELIVERED", downloadUrl, credentialsNote }, "Marked ready to download.")
                                                }
                                            />
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}

            <ConfirmDialog
                open={Boolean(decliningRequest)}
                title="Decline this request?"
                description={
                    decliningRequest
                        ? `${decliningRequest.organization.name} will see their ${TOOL_LABEL_BY_ID.get(decliningRequest.toolId) || "app"} request as declined.`
                        : undefined
                }
                confirmLabel="Decline request"
                loading={Boolean(decliningRequest && busyId === decliningRequest.id)}
                onCancel={() => setDecliningRequest(null)}
                onConfirm={async () => {
                    if (!decliningRequest) return;
                    await updateRequest(decliningRequest.id, { status: "REJECTED" }, "Request declined.");
                    setDecliningRequest(null);
                }}
            />
        </div>
    );
}
