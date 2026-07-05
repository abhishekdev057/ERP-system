"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    BadgeCheck,
    CheckCircle2,
    ExternalLink,
    Facebook,
    ImageIcon,
    Instagram,
    KeyRound,
    Loader2,
    RadioTower,
    RefreshCw,
    Send,
    ShieldCheck,
    Sparkles,
    Trash2,
    WandSparkles,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SafeImage } from "@/components/ui/SafeImage";
import {
    OrganizationAssetPicker,
    type OrganizationAsset,
} from "@/components/media/OrganizationAssetPicker";

type SocialPlatform = "instagram" | "facebook" | "x";

type SocialConnectionField = {
    key: string;
    label: string;
    placeholder: string;
    required?: boolean;
    secret?: boolean;
    helper?: string;
};

type SocialRecentContent = {
    id: string;
    title: string;
    subtitle?: string;
    mediaUrl?: string;
    permalink?: string;
    createdAt?: string;
};

type SocialRecentMedia = {
    id: string;
    prompt: string;
    type: string;
    assetUrl?: string;
    createdAt: string;
};

type SocialActivityRecord = {
    id: string;
    action: string;
    status: string;
    targetLabel?: string;
    textBody?: string;
    assetUrl?: string;
    externalUrl?: string;
    createdAt: string;
};

type SocialDashboard = {
    platform: SocialPlatform;
    connected: boolean;
    connectionSource?: "saved" | "env";
    profile?: {
        title: string;
        subtitle?: string;
        avatarUrl?: string;
    };
    connectionSummary: {
        tokenPreview?: string;
        accountIdPreview?: string;
        pageIdPreview?: string;
        lastSyncAt?: string;
    };
    analytics: {
        recentOutboundCount: number;
        recentContentCount: number;
        savedMediaCount: number;
    };
    capabilities: string[];
    fields: SocialConnectionField[];
    recentContent: SocialRecentContent[];
    recentMedia: SocialRecentMedia[];
    recentActivity: SocialActivityRecord[];
    warning?: string;
};

type SocialWorkspaceProps = {
    platform: SocialPlatform;
};

type PlatformMeta = {
    label: string;
    eyebrow: string;
    accent: string;
    description: string;
    publishLabel: string;
    primaryActionLabel: string;
    secondaryActionLabel: string;
};

const PLATFORM_META: Record<SocialPlatform, PlatformMeta> = {
    instagram: {
        label: "Instagram",
        eyebrow: "Meta Graph publishing",
        accent: "border-pink-200 bg-[linear-gradient(180deg,#fdf2f8,#fff)]",
        description: "Publish feed visuals and reels via Instagram Graph.",
        publishLabel: "Caption",
        primaryActionLabel: "Publish to Instagram",
        secondaryActionLabel: "Connect Instagram",
    },
    facebook: {
        label: "Facebook",
        eyebrow: "Meta Page publishing",
        accent: "border-blue-200 bg-[linear-gradient(180deg,#fbf3e3,#fff)]",
        description: "Push posts, photos, and videos to your Facebook page.",
        publishLabel: "Message",
        primaryActionLabel: "Publish to Facebook",
        secondaryActionLabel: "Connect Facebook",
    },
    x: {
        label: "X",
        eyebrow: "X API publishing",
        accent: "border-slate-200 bg-[linear-gradient(180deg,#f8fafc,#fff)]",
        description: "Send posts with or without media via X app tokens.",
        publishLabel: "Post text",
        primaryActionLabel: "Post to X",
        secondaryActionLabel: "Connect X",
    },
};

const PLATFORM_BENEFITS: Record<SocialPlatform, string[]> = {
    instagram: [
        "Publish feed posts and reels via Meta Graph API",
        "Sync recent feed items to this workspace",
        "Use generated Media Studio assets directly",
        "Track publish activity in the outbound log",
    ],
    facebook: [
        "Post photos, videos, and text to your Facebook page",
        "Sync recent page posts for reference",
        "Use generated media from Media Studio",
        "Track page activity in the outbound log",
    ],
    x: [
        "Post text and media directly to X",
        "Sync recent timeline posts",
        "Use Media Studio assets in your posts",
        "Track post delivery in the outbound log",
    ],
};

function XLogo({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
            <path d="M18.244 2H21.5l-7.11 8.128L22.75 22h-6.54l-5.12-6.69L5.24 22H2l7.61-8.69L1.5 2h6.71l4.63 6.11L18.244 2Zm-1.146 18h1.804L7.23 3.896H5.294L17.098 20Z" />
        </svg>
    );
}

function formatDateTime(value?: string) {
    if (!value) return "Unknown";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function platformIcon(platform: SocialPlatform) {
    if (platform === "instagram") return Instagram;
    if (platform === "facebook") return Facebook;
    return XLogo;
}

function statusPill(label: string, tone: "sky" | "emerald" | "amber" | "slate" = "slate") {
    const toneClass =
        tone === "sky"
            ? "border-marigold-200 bg-marigold-50 text-marigold-700"
            : tone === "emerald"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : tone === "amber"
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-slate-200 bg-slate-50 text-slate-600";
    return <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${toneClass}`}>{label}</span>;
}

function statCard(label: string, value: string, meta: string, tone: string) {
    return (
        <div className={`relative overflow-hidden rounded-[28px] border p-5 shadow-[0_30px_60px_rgba(15,23,42,0.08)] ${tone}`}>
            <div className="absolute right-4 top-4 h-16 w-16 rounded-full bg-white/40 blur-2xl" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-500">{label}</p>
            <p className="mt-4 text-3xl font-semibold text-slate-950">{value}</p>
            <p className="mt-2 text-sm text-slate-600">{meta}</p>
        </div>
    );
}

export function SocialWorkspace({ platform }: SocialWorkspaceProps) {
    const meta = PLATFORM_META[platform];
    const Icon = platformIcon(platform);
    const { data: session } = useSession();
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];
    const hasAccess = allowedTools.includes("media-studio");

    const [dashboard, setDashboard] = useState<SocialDashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [selectedMediaId, setSelectedMediaId] = useState("");
    const [selectedOrganizationAsset, setSelectedOrganizationAsset] = useState<OrganizationAsset | null>(null);
    const [externalAssetUrl, setExternalAssetUrl] = useState("");
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [formValues, setFormValues] = useState<Record<string, string>>({});

    const loadDashboard = async (busy = false) => {
        try {
            if (busy) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            const response = await fetch(`/api/social/${platform}/dashboard`, { cache: "no-store" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || `Failed to load ${meta.label} workspace.`);
            }
            setDashboard(data as SocialDashboard);
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : `Failed to load ${meta.label} workspace.`);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (!hasAccess) return;
        void loadDashboard(false);
    }, [hasAccess, platform]);

    useEffect(() => {
        if (!dashboard) return;
        setFormValues((current) => {
            const next = { ...current };
            dashboard.fields.forEach((field) => {
                if (!(field.key in next)) next[field.key] = "";
            });
            return next;
        });
        if (!selectedMediaId && dashboard.recentMedia[0]?.id) {
            setSelectedMediaId(dashboard.recentMedia[0].id);
        }
    }, [dashboard, selectedMediaId]);

    const selectedMedia = useMemo(
        () => dashboard?.recentMedia.find((item) => item.id === selectedMediaId) || null,
        [dashboard?.recentMedia, selectedMediaId]
    );

    const resolvedAssetUrl =
        externalAssetUrl.trim() ||
        selectedOrganizationAsset?.assetUrl ||
        selectedMedia?.assetUrl ||
        "";

    const handleSaveConnection = async () => {
        setSaving(true);
        try {
            const response = await fetch(`/api/social/${platform}/connection`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formValues),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || `Failed to connect ${meta.label}.`);
            }
            setDashboard(data as SocialDashboard);
            toast.success(`${meta.label} connection saved.`);
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : `Failed to connect ${meta.label}.`);
        } finally {
            setSaving(false);
        }
    };

    const handleDisconnect = async () => {
        setDisconnecting(true);
        try {
            const response = await fetch(`/api/social/${platform}/connection`, { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || `Failed to disconnect ${meta.label}.`);
            }
            await loadDashboard(false);
            toast.success(`${meta.label} connection removed.`);
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : `Failed to disconnect ${meta.label}.`);
        } finally {
            setDisconnecting(false);
        }
    };

    const handlePublish = async () => {
        setPublishing(true);
        try {
            const response = await fetch(`/api/social/${platform}/publish`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title,
                    text: message,
                    assetUrl: resolvedAssetUrl || undefined,
                    action: platform === "x" ? "post" : "publish",
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || `Failed to publish to ${meta.label}.`);
            }
            toast.success(`${meta.label} publish request completed.`);
            setMessage("");
            setTitle("");
            await loadDashboard(true);
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : `Failed to publish to ${meta.label}.`);
        } finally {
            setPublishing(false);
        }
    };

    if (!hasAccess) {
        return (
            <EmptyState
                icon={Sparkles}
                title={`${meta.label} Workspace Access Required`}
                description="Ask your workspace admin to grant media-studio access."
                size="lg"
            />
        );
    }

    if (loading && !dashboard) {
        return (
            <div className="rounded-[32px] border border-slate-200 bg-white p-10 shadow-[0_28px_80px_-50px_rgba(15,23,42,0.28)]">
                <div className="flex items-center gap-3 text-slate-600">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Loading {meta.label} workspace...
                </div>
            </div>
        );
    }

    if (!loading && dashboard !== null && !dashboard.connected) {
        return (
            <div className="flex min-h-[520px] items-center justify-center py-10">
                <div className="w-full max-w-[460px] rounded-[34px] border border-slate-200 bg-white p-8 shadow-[0_40px_100px_-40px_rgba(15,23,42,0.18)]">
                    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${meta.accent}`}>
                        {platform === "x" ? (
                            <XLogo className="h-6 w-6 text-slate-700" />
                        ) : (
                            <Icon className="h-6 w-6 text-slate-700" />
                        )}
                    </div>
                    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">
                        Connect {meta.label}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Link your {meta.label} account to publish content directly from this workspace.
                    </p>
                    <ul className="mt-5 space-y-2">
                        {PLATFORM_BENEFITS[platform].map((benefit) => (
                            <li key={benefit} className="flex items-center gap-2.5 text-sm text-slate-700">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                {benefit}
                            </li>
                        ))}
                    </ul>
                    {dashboard.fields.length > 0 ? (
                        <div className="mt-6 space-y-3">
                            {dashboard.fields.map((field) => (
                                <label key={field.key} className="block">
                                    <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        {field.label}
                                        {field.required ? <span className="text-rose-500"> *</span> : null}
                                    </span>
                                    <input
                                        type={field.secret ? "password" : "text"}
                                        value={formValues[field.key] || ""}
                                        onChange={(e) =>
                                            setFormValues((c) => ({ ...c, [field.key]: e.target.value }))
                                        }
                                        placeholder={field.placeholder}
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                    />
                                    {field.helper ? (
                                        <p className="mt-1 text-xs text-slate-500">{field.helper}</p>
                                    ) : null}
                                </label>
                            ))}
                        </div>
                    ) : null}
                    <div className="mt-6 flex gap-3">
                        <button
                            type="button"
                            onClick={handleSaveConnection}
                            disabled={saving}
                            className="btn btn-primary flex-1"
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                            {meta.secondaryActionLabel}
                        </button>
                        <button
                            type="button"
                            onClick={() => void loadDashboard(true)}
                            disabled={refreshing}
                            className="btn btn-secondary"
                        >
                            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        </button>
                    </div>
                    {dashboard.warning ? (
                        <p className="mt-4 text-xs text-amber-700">{dashboard.warning}</p>
                    ) : null}
                </div>
            </div>
        );
    }

    return (
        <div className="mb-6 flex h-[88vh] min-h-[680px] flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
            {/* Header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white ${
                    platform === "instagram"
                        ? "bg-gradient-to-br from-pink-500 to-orange-400"
                        : platform === "facebook"
                            ? "bg-blue-600"
                            : "bg-slate-900"
                }`}>
                    <Icon className="h-4 w-4" />
                </div>
                <div className="hidden shrink-0 items-center gap-2 xl:flex">
                    {dashboard?.connected
                        ? <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">Connected</span>
                        : <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">Not connected</span>
                    }
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                        {dashboard?.analytics.recentContentCount || 0} items
                    </span>
                    <span className="rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700">
                        {dashboard?.analytics.savedMediaCount || 0} assets
                    </span>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void loadDashboard(true)}
                        disabled={refreshing}
                        className="btn btn-secondary text-xs"
                    >
                        {refreshing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />}
                        Refresh
                    </button>
                </div>
            </div>

            {/* Body */}
            <div className="flex flex-1 overflow-hidden">
                {/* Left panel: connection config + activity */}
                <div className="flex w-[280px] shrink-0 flex-col overflow-hidden border-r border-slate-100 bg-[#f4f6f8]">
                    <div className="flex-1 overflow-y-auto space-y-4 p-4">
                        {/* Profile card */}
                        <div>
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Connection</p>
                            {dashboard?.profile?.title ? (
                                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                                    <SafeImage
                                        src={dashboard.profile.avatarUrl}
                                        alt={dashboard.profile.title}
                                        className="h-10 w-10 rounded-xl object-cover"
                                        fallback={
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200">
                                                <BadgeCheck className="h-4 w-4 text-slate-500" />
                                            </div>
                                        }
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-slate-900">{dashboard.profile.title}</p>
                                        <p className="truncate text-xs text-slate-500">{dashboard.profile.subtitle || "Connected account"}</p>
                                    </div>
                                </div>
                            ) : null}
                            {dashboard?.warning ? (
                                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{dashboard.warning}</div>
                            ) : null}
                        </div>

                        {/* Credential fields */}
                        <div className="space-y-2">
                            {dashboard?.fields.map((field) => (
                                <label key={field.key} className="block">
                                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                                        {field.label}
                                        {field.required ? <span className="text-rose-500"> *</span> : null}
                                    </span>
                                    <input
                                        type={field.secret ? "password" : "text"}
                                        value={formValues[field.key] || ""}
                                        onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                                        placeholder={field.placeholder}
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                                    />
                                    {field.helper ? <p className="mt-0.5 text-[10px] text-slate-400">{field.helper}</p> : null}
                                </label>
                            ))}
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={handleSaveConnection}
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-marigold-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-marigold-600 disabled:opacity-60"
                            >
                                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                                {meta.secondaryActionLabel}
                            </button>
                            <button
                                type="button"
                                onClick={handleDisconnect}
                                disabled={disconnecting}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-60"
                            >
                                {disconnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                Disconnect
                            </button>
                        </div>

                        {/* Capabilities */}
                        {(dashboard?.capabilities || []).length > 0 ? (
                            <div>
                                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Capabilities</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {(dashboard?.capabilities || []).map((item) => (
                                        <span key={item} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600">{item}</span>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {/* Outbound log */}
                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Outbound log</p>
                                <RadioTower className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <div className="space-y-2">
                                {dashboard?.recentActivity.length ? (
                                    dashboard.recentActivity.map((item) => (
                                        <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="truncate text-xs font-semibold text-slate-900">{item.action}</p>
                                                {statusPill(item.status === "sent" ? "Sent" : "Failed", item.status === "sent" ? "emerald" : "amber")}
                                            </div>
                                            <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(item.createdAt)}</p>
                                            {item.textBody ? <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.textBody}</p> : null}
                                            {item.externalUrl ? (
                                                <a href={item.externalUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-marigold-700">
                                                    View post <ExternalLink className="h-3 w-3" />
                                                </a>
                                            ) : null}
                                        </div>
                                    ))
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-3 py-4 text-xs text-slate-400">
                                        Publish once to see a delivery trail here.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right side: publish composer + asset picker + recent content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Compose column */}
                    <div className="flex flex-1 flex-col overflow-y-auto space-y-4 p-5">
                        <div>
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                <p className="text-xs font-semibold text-slate-500">
                                    {dashboard?.connectionSource === "env" ? "Env linked" : dashboard?.connectionSource === "saved" ? "Workspace linked" : "Disconnected"}
                                </p>
                            </div>
                            <h3 className="mt-2 text-base font-bold text-slate-900">Push to {meta.label}</h3>
                            <p className="mt-0.5 text-xs text-slate-500">Pick an asset, write the copy, and publish.</p>
                        </div>

                        {platform === "x" ? (
                            <label className="block">
                                <span className="mb-1 block text-xs font-semibold text-slate-700">Optional title / hook</span>
                                <input
                                    value={title}
                                    onChange={(event) => setTitle(event.target.value)}
                                    placeholder="Optional title or hook..."
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                />
                            </label>
                        ) : null}

                        <label className="block">
                            <span className="mb-1 block text-xs font-semibold text-slate-700">{meta.publishLabel}</span>
                            <textarea
                                value={message}
                                onChange={(event) => setMessage(event.target.value)}
                                rows={6}
                                placeholder={`Write the ${meta.publishLabel.toLowerCase()}...`}
                                className="w-full rounded-[24px] border border-slate-200 px-4 py-4 text-sm outline-none transition focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                            />
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-xs font-semibold text-slate-700">Public asset URL override</span>
                            <input
                                value={externalAssetUrl}
                                onChange={(event) => setExternalAssetUrl(event.target.value)}
                                placeholder="Public URL to override selected asset (optional)"
                                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                            />
                            <p className="mt-1 text-xs text-slate-400">Empty = use the selected asset below.</p>
                        </label>

                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={handlePublish}
                                disabled={publishing || !dashboard?.connected}
                                className="btn btn-primary"
                            >
                                {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                {meta.primaryActionLabel}
                            </button>
                            <button
                                type="button"
                                onClick={() => { setMessage(""); setTitle(""); setExternalAssetUrl(""); }}
                                className="btn btn-ghost"
                            >
                                Reset
                            </button>
                        </div>

                        {resolvedAssetUrl ? (
                            <div className="overflow-hidden rounded-[26px] border border-slate-200 bg-slate-50">
                                <SafeImage
                                    src={resolvedAssetUrl}
                                    alt="Selected asset preview"
                                    className="aspect-[4/3] w-full object-cover"
                                    fallback={
                                        <div className="flex aspect-[4/3] w-full items-center justify-center text-xs font-semibold text-rose-600">
                                            Couldn&apos;t load this asset URL
                                        </div>
                                    }
                                />
                            </div>
                        ) : null}

                        <div className="rounded-[22px] border border-slate-100 bg-slate-50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Routing notes</p>
                            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                                <li>• Media Hub assets link directly to this workspace.</li>
                                <li>• Instagram needs a public asset URL.</li>
                                <li>• Facebook and X can upload from saved media.</li>
                            </ul>
                        </div>
                    </div>

                    {/* Asset picker + recent content */}
                    <div className="flex w-[320px] shrink-0 flex-col overflow-y-auto border-l border-slate-100 bg-[#f4f6f8] space-y-4 p-4">
                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Organization assets</p>
                                <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-3">
                                <OrganizationAssetPicker
                                    compact
                                    value={selectedOrganizationAsset?.assetKey}
                                    allowedKinds={["image", "video"]}
                                    onSelect={(asset) => {
                                        setSelectedOrganizationAsset(asset);
                                        setSelectedMediaId("");
                                        setExternalAssetUrl("");
                                    }}
                                />
                                <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                                    PDFs and office docs available in Telegram and WhatsApp.
                                </p>
                            </div>
                        </div>

                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Recent content</p>
                                <WandSparkles className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <div className="space-y-2">
                                {dashboard?.recentContent.length ? (
                                    dashboard.recentContent.map((item) => (
                                        <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                                            <div className="flex items-start gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
                                                    <SafeImage
                                                        src={item.mediaUrl}
                                                        alt={item.title}
                                                        className="h-full w-full object-cover"
                                                        fallback={<Icon className="h-3.5 w-3.5 text-slate-500" />}
                                                    />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-slate-900 line-clamp-2">{item.title}</p>
                                                    <p className="mt-0.5 text-[10px] text-slate-400">{item.subtitle || "Published"} · {formatDateTime(item.createdAt)}</p>
                                                    {item.permalink ? (
                                                        <a href={item.permalink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-marigold-700">
                                                            Open <ExternalLink className="h-3 w-3" />
                                                        </a>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-3 py-4 text-xs text-slate-400">
                                        Connect and refresh to see recent platform items.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
