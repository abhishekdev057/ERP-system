"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
    ArrowUpRight,
    BarChart3,
    CheckCircle2,
    CirclePlay,
    Gauge,
    Loader2,
    MessagesSquare,
    RadioTower,
    RefreshCcw,
    Sparkles,
    TrendingUp,
    UploadCloud,
    Vote,
    Zap,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SafeImage } from "@/components/ui/SafeImage";
import toast from "react-hot-toast";
import {
    OrganizationAssetPicker,
    type OrganizationAsset,
} from "@/components/media/OrganizationAssetPicker";
import {
    buildAllBroadcasts,
    formatDateTime,
    formatNumberCompact,
    formatPercent,
    statusTone,
    usePageVisibility,
    YouTubeDashboard,
} from "@/components/media/youtube/shared";

const DASHBOARD_REFRESH_MS = 60000;

export function YouTubeWorkspace() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session } = useSession();
    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];

    const hasAccess =
        role === "SYSTEM_ADMIN" ||
        role === "ORG_ADMIN" ||
        allowedTools.includes("media-studio");

    const [dashboard, setDashboard] = useState<YouTubeDashboard | null>(null);
    const [loading, setLoading] = useState(false);
    const [action, setAction] = useState<"connect" | "disconnect" | null>(null);
    const [leftTab, setLeftTab] = useState<"broadcasts" | "uploads">("broadcasts");
    const [uploadAsset, setUploadAsset] = useState<OrganizationAsset | null>(null);
    const [uploadTitle, setUploadTitle] = useState("");
    const [uploadDescription, setUploadDescription] = useState("");
    const [uploadPrivacy, setUploadPrivacy] = useState<"private" | "unlisted" | "public">("private");
    const [uploadingVideo, setUploadingVideo] = useState(false);
    const pageVisible = usePageVisibility();

    const allBroadcasts = useMemo(() => buildAllBroadcasts(dashboard), [dashboard]);
    const spotlightBroadcast = allBroadcasts[0] || null;
    const quotaBlocked = Boolean(
        dashboard?.quota.exhausted &&
        dashboard?.quota.nextResetAt &&
        new Date(dashboard.quota.nextResetAt).getTime() > Date.now()
    );

    const analytics = dashboard?.analytics || {
        activeBroadcastCount: 0,
        upcomingBroadcastCount: 0,
        completedBroadcastCount: 0,
        uploadsLoadedCount: 0,
        activePollCount: 0,
        liveViewersNow: 0,
        recentUploadViews: 0,
        recentUploadLikes: 0,
        recentUploadComments: 0,
    };
    const quota = dashboard?.quota || {
        estimated: true,
        dailyLimit: 10000,
        usedUnits: 0,
        remainingUnits: 10000,
        usagePercent: 0,
        exhausted: false,
        totalCalls: 0,
        dayKey: "",
        timezone: "America/Los_Angeles",
        nextResetAt: "",
        topConsumers: [],
        expensiveActions: [],
        warnings: [],
    };

    const loadDashboard = async (quiet = false) => {
        if (!quiet) setLoading(true);
        try {
            const response = await fetch("/api/youtube/dashboard", { cache: "no-store" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to load YouTube dashboard.");
            }
            setDashboard(data as YouTubeDashboard);
        } catch (error: any) {
            console.error(error);
            if (!quiet) {
                toast.error(error.message || "Failed to load YouTube dashboard.");
            }
        } finally {
            if (!quiet) setLoading(false);
        }
    };

    const handleConnectYouTube = (mode: "connect" | "poll" = "connect") => {
        setAction("connect");
        window.location.href = `/api/youtube/connect?returnTo=${encodeURIComponent("/content-studio/youtube")}&mode=${mode}`;
    };

    const handleDisconnectYouTube = async () => {
        setAction("disconnect");
        try {
            const response = await fetch("/api/youtube/connection", { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to disconnect YouTube.");
            }
            setDashboard({
                connected: false,
                canManageLiveChat: false,
                uploads: [],
                liveBroadcasts: { active: [], upcoming: [], completed: [] },
                analytics: {
                    activeBroadcastCount: 0, upcomingBroadcastCount: 0, completedBroadcastCount: 0,
                    uploadsLoadedCount: 0, activePollCount: 0, liveViewersNow: 0,
                    recentUploadViews: 0, recentUploadLikes: 0, recentUploadComments: 0,
                },
                quota: {
                    estimated: true, dailyLimit: 10000, usedUnits: 0, remainingUnits: 10000,
                    usagePercent: 0, exhausted: false, totalCalls: 0, dayKey: "",
                    timezone: "America/Los_Angeles", nextResetAt: "", topConsumers: [],
                    expensiveActions: [], warnings: [],
                },
            });
            toast.success("YouTube channel disconnected.");
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to disconnect YouTube.");
        } finally {
            setAction(null);
        }
    };

    const handleUploadVideo = async () => {
        if (!uploadAsset || !uploadTitle.trim()) return;
        setUploadingVideo(true);
        try {
            const response = await fetch("/api/youtube/videos/upload", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    assetKey: uploadAsset.assetKey,
                    title: uploadTitle,
                    description: uploadDescription,
                    privacyStatus: uploadPrivacy,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "YouTube upload failed.");
            toast.success(`Video uploaded as ${data.result?.privacyStatus || uploadPrivacy}.`);
            setUploadAsset(null);
            setUploadTitle("");
            setUploadDescription("");
            setLeftTab("uploads");
            await loadDashboard(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "YouTube upload failed.");
        } finally {
            setUploadingVideo(false);
        }
    };

    useEffect(() => {
        if (!hasAccess) return;
        void loadDashboard();
    }, [hasAccess]);

    useEffect(() => {
        if (!hasAccess) return;
        if (!pageVisible) return;
        if (quotaBlocked) return;
        const timer = window.setInterval(() => {
            void loadDashboard(true);
        }, DASHBOARD_REFRESH_MS);
        return () => window.clearInterval(timer);
    }, [hasAccess, pageVisible, quotaBlocked]);

    useEffect(() => {
        const youtubeStatus = searchParams.get("youtube");
        const youtubeMessage = searchParams.get("youtubeMessage");
        if (!youtubeStatus) return;
        if (youtubeStatus === "connected") {
            toast.success("YouTube channel connected successfully.");
        } else if (youtubeStatus === "error") {
            toast.error(youtubeMessage || "YouTube connection failed.");
        }
        setAction(null);
        void loadDashboard(true);
        router.replace("/content-studio/youtube");
    }, [router, searchParams]);

    /* ─── Early returns ─── */
    if (!hasAccess) {
        return (
            <EmptyState
                icon={CirclePlay}
                title="YouTube Workspace Access Required"
                description="Ask your workspace admin to grant media-studio access."
                size="lg"
            />
        );
    }

    if (loading && !dashboard) {
        return (
            <div className="flex h-[75vh] min-h-[560px] animate-pulse flex-col overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
                <div className="h-16 border-b border-slate-100 bg-slate-50" />
                <div className="flex flex-1">
                    <div className="w-72 border-r border-slate-100 bg-slate-50" />
                    <div className="flex-1 bg-white" />
                    <div className="w-80 border-l border-slate-100 bg-slate-50" />
                </div>
            </div>
        );
    }

    if (!loading && !action && dashboard !== null && !dashboard.connected) {
        return (
            <div className="flex min-h-[520px] items-center justify-center py-10">
                <div className="w-full max-w-[460px] rounded-[34px] border border-red-100 bg-white p-8 shadow-[0_40px_100px_-40px_rgba(15,23,42,0.18)]">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-red-100 bg-red-50">
                        <CirclePlay className="h-6 w-6 text-red-600" />
                    </div>
                    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">
                        Connect YouTube Channel
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Link your YouTube channel to manage live streams, run polls, and respond to comments.
                    </p>
                    <ul className="mt-5 space-y-2">
                        {[
                            "Live broadcast tracking and management",
                            "Hindi poll sequences from Extractor documents",
                            "AI-powered comment replies with org context",
                            "Upload performance and quota analytics",
                        ].map((benefit) => (
                            <li key={benefit} className="flex items-center gap-2.5 text-sm text-slate-700">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                {benefit}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-6">
                        <button
                            type="button"
                            onClick={() => handleConnectYouTube("connect")}
                            disabled={action !== null || loading}
                            className="btn btn-primary w-full"
                        >
                            {action === "connect" ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <CirclePlay className="h-4 w-4" />
                            )}
                            {action === "connect" ? "Connecting to Google…" : "Connect with Google"}
                        </button>
                    </div>
                    {dashboard.warning ? (
                        <p className="mt-4 text-xs text-amber-700">{dashboard.warning}</p>
                    ) : null}
                </div>
            </div>
        );
    }

    /* ─── Main 3-panel layout (connected) ─── */
    return (
        <div className="flex h-[75vh] min-h-[560px] flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">

            {/* ── Header Bar ── */}
            <div className="flex shrink-0 items-center gap-4 border-b border-slate-100 bg-white px-5 py-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <SafeImage
                        src={dashboard?.channel?.thumbnailUrl}
                        alt={dashboard?.channel?.title || "YouTube channel"}
                        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                        fallback={
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100">
                                <CirclePlay className="h-4 w-4 text-red-600" />
                            </div>
                        }
                    />
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                            {dashboard?.channel?.title || "YouTube Channel"}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                            {dashboard?.channel?.subscriberCount && (
                                <span className="text-[11px] text-slate-500">{dashboard.channel.subscriberCount} subscribers</span>
                            )}
                            {dashboard?.channel?.videoCount && (
                                <span className="text-[11px] text-slate-400">· {dashboard.channel.videoCount} videos</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {/* Live viewers pill */}
                    {analytics.liveViewersNow > 0 && (
                        <div className="flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                            <span className="text-xs font-semibold text-red-700">
                                {formatNumberCompact(analytics.liveViewersNow)} live
                            </span>
                        </div>
                    )}
                    {analytics.activeBroadcastCount > 0 && (
                        <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                            <RadioTower className="h-3 w-3 text-emerald-600" />
                            <span className="text-xs font-semibold text-emerald-700">
                                {analytics.activeBroadcastCount} live stream{analytics.activeBroadcastCount !== 1 ? "s" : ""}
                            </span>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => void loadDashboard()}
                        disabled={loading}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                        title="Refresh"
                    >
                        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCcw className="h-3.5 w-3.5" />}
                    </button>
                    {dashboard?.connected && (
                        <div className="flex items-center gap-1">
                            {!dashboard.canManageLiveChat && (
                                <button
                                    type="button"
                                    onClick={() => handleConnectYouTube("poll")}
                                    disabled={action !== null}
                                    className="rounded-full border border-marigold-200 bg-marigold-50 px-3 py-1.5 text-xs font-semibold text-marigold-700 transition hover:bg-marigold-100"
                                >
                                    Enable Polls
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => handleConnectYouTube("connect")}
                                disabled={action !== null}
                                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                {action === "connect" ? "Connecting…" : "Switch Channel"}
                            </button>
                            <button
                                type="button"
                                onClick={handleDisconnectYouTube}
                                disabled={action !== null}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                                title="Disconnect"
                            >
                                {action === "disconnect" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="text-xs">✕</span>}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* ── 3-Column Body ── */}
            <div className="flex flex-1 overflow-hidden">

                {/* ── LEFT: Broadcasts / Uploads ── */}
                <div className="flex w-[280px] shrink-0 flex-col border-r border-slate-100 bg-[#f9fafb]">
                    {/* Tab bar */}
                    <div className="flex shrink-0 border-b border-slate-200/60 bg-white">
                        {(["broadcasts", "uploads"] as const).map((tab) => (
                            <button key={tab} type="button" onClick={() => setLeftTab(tab)}
                                className={`flex-1 py-2.5 text-[11px] font-semibold capitalize transition ${leftTab === tab
                                    ? "border-b-2 border-red-500 text-red-700"
                                    : "text-slate-500 hover:text-slate-700"
                                    }`}>
                                {tab === "broadcasts" ? "Live Streams" : "Uploads"}
                            </button>
                        ))}
                    </div>

                    {/* Broadcasts */}
                    {leftTab === "broadcasts" && (
                        <div className="flex-1 overflow-y-auto p-3 space-y-2">
                            {allBroadcasts.length ? allBroadcasts.map((broadcast) => (
                                <div key={broadcast.id}
                                    className="rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-red-200 hover:shadow-sm">
                                    <div className="flex items-start gap-2.5">
                                        <SafeImage
                                            src={broadcast.thumbnailUrl}
                                            alt={broadcast.title}
                                            className="h-12 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                                            fallback={
                                                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100">
                                                    <RadioTower className="h-4 w-4 text-slate-400" />
                                                </div>
                                            }
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start justify-between gap-1">
                                                <p className="line-clamp-2 text-[12px] font-semibold text-slate-900">{broadcast.title}</p>
                                                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${statusTone(broadcast.status)}`}>
                                                    {broadcast.status}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {broadcast.concurrentViewers && (
                                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                        {broadcast.concurrentViewers} viewers
                                                    </span>
                                                )}
                                                {broadcast.activePoll?.id && (
                                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                                        Poll live
                                                    </span>
                                                )}
                                            </div>
                                            <a href={broadcast.watchUrl} target="_blank" rel="noreferrer"
                                                className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-red-600 hover:text-red-700">
                                                Open <ArrowUpRight className="h-3 w-3" />
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            )) : (
                                <div className="py-8 text-center">
                                    <RadioTower className="mx-auto h-8 w-8 text-slate-300" />
                                    <p className="mt-2 text-xs text-slate-500">No live broadcasts found.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Uploads */}
                    {leftTab === "uploads" && (
                        <div className="flex-1 overflow-y-auto p-3 space-y-2">
                            {dashboard?.uploads.length ? dashboard.uploads.map((video) => (
                                <div key={video.id} className="rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-slate-300">
                                    <div className="flex items-start gap-2.5">
                                        <SafeImage
                                            src={video.thumbnailUrl}
                                            alt={video.title}
                                            className="h-12 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                                            fallback={
                                                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100">
                                                    <CirclePlay className="h-4 w-4 text-slate-400" />
                                                </div>
                                            }
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="line-clamp-2 text-[12px] font-semibold text-slate-900">{video.title}</p>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {video.viewCount && (
                                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                                                        {video.viewCount} views
                                                    </span>
                                                )}
                                                {video.likeCount && (
                                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                                                        {video.likeCount} likes
                                                    </span>
                                                )}
                                            </div>
                                            <a href={video.watchUrl} target="_blank" rel="noreferrer"
                                                className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-red-600 hover:text-red-700">
                                                Watch <ArrowUpRight className="h-3 w-3" />
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            )) : (
                                <div className="py-8 text-center">
                                    <CirclePlay className="mx-auto h-8 w-8 text-slate-300" />
                                    <p className="mt-2 text-xs text-slate-500">No uploads loaded yet.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* ── CENTER: Live spotlight + Mission surfaces ── */}
                <div className="flex flex-1 flex-col overflow-hidden bg-white">
                    <div className="shrink-0 border-b border-slate-100 px-5 py-3">
                        <p className="text-sm font-semibold text-slate-900">Command Center</p>
                        <p className="text-[11px] text-slate-500">
                            {analytics.activeBroadcastCount} live · {analytics.activePollCount} polls · {analytics.recentUploadComments} comment opportunities
                        </p>
                    </div>

                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                        <div className="rounded-[22px] border border-red-100 bg-[linear-gradient(145deg,#fff,#fff7f7)] p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-red-500">Publish video</p>
                                    <h3 className="mt-1 text-sm font-semibold text-slate-950">Upload from Documents &amp; media</h3>
                                    <p className="mt-1 text-[11px] text-slate-500">Only saved video assets are shown. Community posts are not exposed by the public YouTube API.</p>
                                </div>
                                <UploadCloud className="h-5 w-5 text-red-500" />
                            </div>

                            <div className="mt-3 grid gap-3 xl:grid-cols-[0.95fr_1.05fr]">
                                <OrganizationAssetPicker
                                    compact
                                    value={uploadAsset?.assetKey}
                                    allowedKinds={["video"]}
                                    onSelect={(asset) => {
                                        setUploadAsset(asset);
                                        if (asset && !uploadTitle.trim()) {
                                            setUploadTitle(asset.name.replace(/\.[^.]+$/, "").slice(0, 100));
                                        }
                                    }}
                                />
                                <div className="space-y-2.5">
                                    <input
                                        value={uploadTitle}
                                        onChange={(event) => setUploadTitle(event.target.value)}
                                        maxLength={100}
                                        placeholder="Video title"
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100"
                                    />
                                    <textarea
                                        value={uploadDescription}
                                        onChange={(event) => setUploadDescription(event.target.value)}
                                        rows={3}
                                        placeholder="Description (optional)"
                                        className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            value={uploadPrivacy}
                                            onChange={(event) => setUploadPrivacy(event.target.value as typeof uploadPrivacy)}
                                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none"
                                        >
                                            <option value="private">Private</option>
                                            <option value="unlisted">Unlisted</option>
                                            <option value="public">Public</option>
                                        </select>
                                        <button
                                            type="button"
                                            onClick={handleUploadVideo}
                                            disabled={!uploadAsset || !uploadTitle.trim() || uploadingVideo || quotaBlocked}
                                            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-45"
                                        >
                                            {uploadingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                                            {uploadingVideo ? "Uploading…" : "Upload video"}
                                        </button>
                                    </div>
                                    <p className="text-[10px] leading-relaxed text-slate-500">
                                        Existing connections may need “Switch Channel” once to approve the YouTube upload scope. New API projects can be restricted to private uploads until Google verification.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Live Spotlight */}
                        {spotlightBroadcast && (
                            <div className="rounded-2xl border border-red-100 bg-[linear-gradient(145deg,#fff5f5,#fff)] p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-red-500">Live Spotlight</p>
                                        <h3 className="mt-1 text-base font-semibold text-slate-900 line-clamp-2">{spotlightBroadcast.title}</h3>
                                    </div>
                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${statusTone(spotlightBroadcast.status)}`}>
                                        {spotlightBroadcast.status}
                                    </span>
                                </div>
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Viewers</p>
                                        <p className="mt-1.5 text-xl font-semibold text-slate-900">{spotlightBroadcast.concurrentViewers || "0"}</p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Comments</p>
                                        <p className="mt-1.5 text-xl font-semibold text-slate-900">{spotlightBroadcast.commentCount || "0"}</p>
                                    </div>
                                </div>
                                {spotlightBroadcast.activePoll?.questionText && (
                                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-700">Active Poll</p>
                                        <p className="mt-1 text-sm font-semibold text-slate-900">{spotlightBroadcast.activePoll.questionText}</p>
                                    </div>
                                )}
                                <a href={spotlightBroadcast.watchUrl} target="_blank" rel="noreferrer"
                                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700">
                                    Open on YouTube <ArrowUpRight className="h-3.5 w-3.5" />
                                </a>
                            </div>
                        )}

                        {/* Mission Surfaces */}
                        <div>
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Mission Surfaces</p>
                            <div className="space-y-3">
                                <Link href="/content-studio/youtube/polls"
                                    className="group flex items-center gap-4 rounded-2xl border border-rose-100 bg-[linear-gradient(145deg,#fff7ed,#fff)] p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100">
                                        <Vote className="h-5 w-5 text-rose-500" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900">Poll Command</p>
                                        <p className="text-xs text-slate-500">Hindi poll queues from Extractor docs</p>
                                    </div>
                                    <ArrowUpRight className="h-4 w-4 shrink-0 text-rose-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </Link>

                                <Link href="/content-studio/youtube/comments"
                                    className="group flex items-center gap-4 rounded-2xl border border-marigold-100 bg-[linear-gradient(145deg,#fbf3e3,#fff)] p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-marigold-100">
                                        <MessagesSquare className="h-5 w-5 text-marigold-600" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-slate-900">Comment Desk</p>
                                        <p className="text-xs text-slate-500">AI-powered replies with institute context</p>
                                    </div>
                                    <ArrowUpRight className="h-4 w-4 shrink-0 text-marigold-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </Link>
                            </div>
                        </div>

                        {/* Ops Stack mini stats */}
                        <div>
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Realtime Pulse</p>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    { label: "Live viewers", value: formatNumberCompact(analytics.liveViewersNow), icon: RadioTower, color: "text-red-600 bg-red-50" },
                                    { label: "Upload views", value: formatNumberCompact(analytics.recentUploadViews), icon: TrendingUp, color: "text-marigold-600 bg-marigold-50" },
                                    { label: "Upload likes", value: formatNumberCompact(analytics.recentUploadLikes), icon: Sparkles, color: "text-violet-600 bg-violet-50" },
                                    { label: "Comment load", value: formatNumberCompact(analytics.recentUploadComments), icon: MessagesSquare, color: "text-emerald-600 bg-emerald-50" },
                                ].map((item) => (
                                    <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                                        <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${item.color}`}>
                                            <item.icon className="h-3.5 w-3.5" />
                                        </div>
                                        <p className="mt-2 text-xl font-semibold text-slate-900">{item.value}</p>
                                        <p className="mt-0.5 text-[10px] text-slate-500">{item.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Warnings */}
                        {quota.warnings.length > 0 && (
                            <div className="space-y-2">
                                {quota.warnings.map((warning) => (
                                    <div key={warning} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                                        {warning}
                                    </div>
                                ))}
                            </div>
                        )}
                        {dashboard?.warning && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                                {dashboard.warning}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── RIGHT: Quota Watch ── */}
                <div className="flex w-[280px] shrink-0 flex-col border-l border-slate-100 bg-[#f9fafb]">
                    <div className="shrink-0 border-b border-slate-200/60 bg-white px-4 py-2.5">
                        <p className="text-sm font-semibold text-slate-900">Quota Watch</p>
                        <p className="text-[11px] text-slate-500">Daily API budget tracker</p>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {/* Gauge card */}
                        <div className="rounded-2xl border border-amber-100 bg-[linear-gradient(145deg,#fffdf7,#fff)] p-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                    <Gauge className="h-4 w-4 text-amber-600" />
                                    Daily Budget
                                </div>
                                <p className="text-[11px] font-semibold text-slate-500">{formatPercent(quota.usagePercent)} used</p>
                            </div>
                            <div className="mt-3">
                                <div className="flex items-baseline justify-between">
                                    <p className="text-2xl font-semibold text-slate-900">{formatNumberCompact(quota.usedUnits)}</p>
                                    <p className="text-xs text-slate-500">of {formatNumberCompact(quota.dailyLimit)}</p>
                                </div>
                                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className={`h-full rounded-full transition-all ${quota.usagePercent >= 80
                                            ? "bg-[linear-gradient(90deg,#ef4444,#f97316)]"
                                            : quota.usagePercent >= 50
                                                ? "bg-[linear-gradient(90deg,#f59e0b,#f97316)]"
                                                : "bg-[linear-gradient(90deg,#22c55e,#84cc16)]"
                                            }`}
                                        style={{ width: `${Math.min(quota.usagePercent, 100)}%` }}
                                    />
                                </div>
                                <p className="mt-2 text-[11px] text-slate-500">
                                    {formatNumberCompact(quota.remainingUnits)} units remaining
                                </p>
                                {quota.nextResetAt && (
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Resets {formatDateTime(quota.nextResetAt)}
                                    </p>
                                )}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                                    {formatNumberCompact(quota.totalCalls)} calls
                                </span>
                                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                                    {quotaBlocked ? "Refresh paused" : `Auto ${Math.round(DASHBOARD_REFRESH_MS / 1000)}s`}
                                </span>
                            </div>
                        </div>

                        {/* Top consumers */}
                        {quota.topConsumers.length > 0 && (
                            <div>
                                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">Top Consumers</p>
                                <div className="space-y-2">
                                    {quota.topConsumers.slice(0, 5).map((consumer) => (
                                        <div key={consumer.key} className="rounded-xl border border-slate-200 bg-white p-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate text-[12px] font-semibold text-slate-900">{consumer.label}</p>
                                                    <p className="text-[10px] text-slate-500">{consumer.method}</p>
                                                </div>
                                                <div className="shrink-0 text-right">
                                                    <p className="text-[12px] font-semibold text-slate-900">{formatNumberCompact(consumer.units)}</p>
                                                    <p className="text-[10px] text-slate-500">{formatPercent(consumer.sharePercent)}</p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Expensive actions */}
                        {quota.expensiveActions.length > 0 && (
                            <div>
                                <div className="mb-2 flex items-center gap-1.5">
                                    <Zap className="h-3.5 w-3.5 text-amber-500" />
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">High-Cost Actions</p>
                                </div>
                                <div className="space-y-1.5">
                                    {quota.expensiveActions.slice(0, 3).map((act) => (
                                        <div key={act.key} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-slate-100">
                                            <div>
                                                <p className="text-[12px] font-semibold text-slate-900">{act.label}</p>
                                                <p className="text-[10px] text-slate-500">{act.note}</p>
                                            </div>
                                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                                                {act.unitsPerCall} units
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty quota state */}
                        {quota.topConsumers.length === 0 && (
                            <div className="py-6 text-center">
                                <BarChart3 className="mx-auto h-8 w-8 text-slate-300" />
                                <p className="mt-2 text-xs text-slate-500">No tracked usage yet.</p>
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}
