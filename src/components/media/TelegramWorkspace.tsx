"use client";

import {
    type DragEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowUpRight,
    ArrowDownLeft,
    Bot,
    Calendar,
    CheckCircle2,
    CircleDashed,
    Clock,
    FileText,
    ImageIcon,
    KeyRound,
    Loader2,
    MessageSquare,
    Paperclip,
    Pin,
    Plus,
    QrCode,
    RefreshCw,
    Send,
    Trash2,
    Upload,
    UserRound,
    Video,
    X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
    OrganizationAssetPicker,
    type OrganizationAsset,
} from "@/components/media/OrganizationAssetPicker";
import { fetchUploadWithRetry } from "@/lib/client-upload";
import { humanize } from "@/lib/utils";

/* ─────────────────────────────── Types ─────────────────────────────────── */

type TelegramTargetSummary = {
    id: string;
    chatId: string;
    title: string;
    username?: string;
    type: string;
    source: string;
    isPinned: boolean;
    lastSeenAt?: string;
};

type TelegramActivitySummary = {
    id: string;
    direction: string;
    method: string;
    status: string;
    updateType?: string;
    targetChatId: string;
    targetLabel?: string;
    authorName?: string;
    authorUsername?: string;
    textBody?: string;
    mediaUrl?: string;
    createdAt: string;
};

type TelegramMediaAssetSummary = {
    id: string;
    type: string;
    prompt: string;
    assetUrl?: string;
    createdAt: string;
};

type TelegramDashboard = {
    connected: boolean;
    configuredBotAvailable: boolean;
    connection?: {
        id: string;
        tokenPreview: string;
        lastSyncAt?: string;
        lastUpdateId?: number;
    };
    bot?: {
        id: string;
        username?: string;
        firstName: string;
        canJoinGroups: boolean;
        canReadAllGroupMessages: boolean;
        supportsInlineQueries: boolean;
    };
    webhook?: {
        url?: string;
        pendingUpdateCount: number;
        lastErrorMessage?: string;
        lastErrorAt?: string;
        canPoll: boolean;
    };
    targets: TelegramTargetSummary[];
    recentActivity: TelegramActivitySummary[];
    recentMedia: TelegramMediaAssetSummary[];
    analytics: {
        savedTargets: number;
        inboundToday: number;
        outboundToday: number;
        pendingWebhookUpdates: number;
        recentActivityCount: number;
    };
    capabilities: string[];
    warning?: string;
};

type TelegramUserDialogSummary = {
    id: string;
    peerRef: string;
    title: string;
    username?: string;
    type: "direct" | "group" | "channel";
    unreadCount: number;
    lastMessageAt?: string;
};

type TelegramUserActivitySummary = {
    id: string;
    direction: "OUTBOUND";
    method: "sendMessage" | "sendPhoto" | "sendVideo";
    status: "sent" | "failed";
    targetPeer: string;
    targetLabel?: string;
    textBody?: string;
    mediaUrl?: string;
    error?: string;
    createdAt: string;
};

type TelegramUserConnectionState = {
    configured: boolean;
    connected: boolean;
    status: "idle" | "awaiting_qr" | "awaiting_scan" | "awaiting_password" | "connected" | "error";
    telegramUserId?: string;
    displayName?: string;
    username?: string;
    phone?: string;
    qrCodeDataUrl?: string;
    qrLink?: string;
    qrExpiresAt?: string;
    passwordHint?: string;
    lastSyncAt?: string;
    warning?: string;
    recentDialogs: TelegramUserDialogSummary[];
    recentActivity: TelegramUserActivitySummary[];
};

type LibBook = {
    id: string;
    title: string;
    filePath?: string;
    category?: string;
    uploadedAt?: string;
};

type LibMedia = {
    id: string;
    type: string;
    prompt: string;
    assetUrl?: string;
    createdAt: string;
};

type ScheduleItem = {
    id: string;
    title: string;
    description?: string;
    scheduledFor: string;
    status: string;
    metadata?: { targets?: string; type?: string };
};

type SendMode = "text" | "photo" | "video" | "document";
type ConnectionMode = "bot" | "user";
type LeftTab = "chats" | "targets" | "schedule";
type RightTab = "compose" | "docs" | "media";

/* ─────────────────────────────── Helpers ───────────────────────────────── */

function formatDateTime(value?: string) {
    if (!value) return "Unknown";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatRelative(value?: string) {
    if (!value) return "";
    const diff = Date.now() - new Date(value).getTime();
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return formatDateTime(value);
}

function buildIdleUserConnection(): TelegramUserConnectionState {
    return {
        configured: false,
        connected: false,
        status: "idle",
        recentDialogs: [],
        recentActivity: [],
    };
}

/* ─────────────────────────────── Component ─────────────────────────────── */

export function TelegramWorkspace() {
    const { data: session } = useSession();
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];
    const hasAccess = allowedTools.includes("media-studio");

    /* ── Core state ── */
    const [dashboard, setDashboard] = useState<TelegramDashboard | null>(null);
    const [userConnection, setUserConnection] = useState<TelegramUserConnectionState | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);
    const [savingTarget, setSavingTarget] = useState(false);
    const [sending, setSending] = useState(false);
    const [startingUserConnection, setStartingUserConnection] = useState(false);
    const [disconnectingUserConnection, setDisconnectingUserConnection] = useState(false);
    const [submittingUserPassword, setSubmittingUserPassword] = useState(false);
    const [botToken, setBotToken] = useState("");
    const [targetInput, setTargetInput] = useState("");
    const [targetTitle, setTargetTitle] = useState("");
    const [sendMode, setSendMode] = useState<SendMode>("text");
    const [connectionMode, setConnectionMode] = useState<ConnectionMode>("bot");
    const [body, setBody] = useState("");
    const [mediaUrl, setMediaUrl] = useState("");
    const [selectedAsset, setSelectedAsset] = useState<OrganizationAsset | null>(null);
    const [caption, setCaption] = useState("");
    const [pinTargets, setPinTargets] = useState(true);
    const [removingTargetId, setRemovingTargetId] = useState<string | null>(null);
    const [userPassword, setUserPassword] = useState("");

    /* ── UI tab state ── */
    const [leftTab, setLeftTab] = useState<LeftTab>("chats");
    const [rightTab, setRightTab] = useState<RightTab>("compose");

    /* ── Library state ── */
    const [libBooks, setLibBooks] = useState<LibBook[]>([]);
    const [libMedia, setLibMedia] = useState<LibMedia[]>([]);
    const [loadingLib, setLoadingLib] = useState(false);

    /* ── Schedule state ── */
    const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([]);
    const [showScheduleForm, setShowScheduleForm] = useState(false);
    const [schedulingNew, setSchedulingNew] = useState(false);
    const [scheduleTargets, setScheduleTargets] = useState("");
    const [scheduleContent, setScheduleContent] = useState("");
    const [scheduleAt, setScheduleAt] = useState("");
    const [scheduleType, setScheduleType] = useState<"text" | "photo" | "video">("text");

    /* ── Drag & drop state ── */
    const [dragOver, setDragOver] = useState(false);
    const [uploadingFile, setUploadingFile] = useState(false);
    const dropRef = useRef<HTMLDivElement>(null);

    /* ── Data loading ── */
    const loadWorkspace = async (showBusyState = false) => {
        try {
            if (showBusyState) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const [dashboardResponse, userConnectionResponse] = await Promise.all([
                fetch("/api/telegram/dashboard", { cache: "no-store" }),
                fetch("/api/telegram/user-connection", { cache: "no-store" }),
            ]);

            const dashboardData = await dashboardResponse.json().catch(() => ({}));
            const userConnectionData = await userConnectionResponse.json().catch(() => ({}));

            if (!dashboardResponse.ok) {
                throw new Error(dashboardData.error || "Failed to load Telegram workspace.");
            }

            if (!userConnectionResponse.ok) {
                throw new Error(userConnectionData.error || "Failed to load Telegram user connection.");
            }

            setDashboard(dashboardData as TelegramDashboard);
            setUserConnection(userConnectionData as TelegramUserConnectionState);
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : "Failed to load Telegram workspace.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchLibrary = useCallback(async () => {
        setLoadingLib(true);
        try {
            const [booksRes, mediaRes, schedRes] = await Promise.all([
                fetch("/api/books?limit=20", { cache: "no-store" }),
                fetch("/api/content-studio/media-generate?historyOnly=1&limit=20", { cache: "no-store" }),
                fetch("/api/content-studio/media-scheduler?platform=telegram&limit=20", { cache: "no-store" }),
            ]);
            const booksData = await booksRes.json().catch(() => ({}));
            const mediaData = await mediaRes.json().catch(() => ({}));
            const schedData = await schedRes.json().catch(() => ({}));
            setLibBooks((booksData.books || []).slice(0, 20));
            setLibMedia((mediaData.savedMedia || []).slice(0, 20));
            setScheduleItems(schedData.items || []);
        } catch {
            // non-critical
        } finally {
            setLoadingLib(false);
        }
    }, []);

    useEffect(() => {
        if (!hasAccess) return;
        void loadWorkspace(false);
    }, [hasAccess]);

    useEffect(() => {
        if (dashboard?.connected) {
            void fetchLibrary();
        }
    }, [dashboard?.connected, fetchLibrary]);

    useEffect(() => {
        if (userConnection?.connected) {
            setConnectionMode("user");
            return;
        }
        if (dashboard?.connected) {
            setConnectionMode("bot");
        }
    }, [dashboard?.connected, userConnection?.connected]);

    useEffect(() => {
        if (!hasAccess) return;
        const fastPolling =
            userConnection?.status === "awaiting_qr" ||
            userConnection?.status === "awaiting_scan" ||
            userConnection?.status === "awaiting_password";
        const shouldPoll =
            dashboard?.connected ||
            Boolean(userConnection?.connected) ||
            fastPolling;
        if (!shouldPoll) return;
        const interval = window.setInterval(() => {
            if (document.visibilityState !== "visible") return;
            void loadWorkspace(true);
        }, fastPolling ? 4000 : 25000);
        return () => window.clearInterval(interval);
    }, [dashboard?.connected, hasAccess, userConnection?.connected, userConnection?.status]);

    /* ── Derived ── */
    const targetsPreview = useMemo(() => dashboard?.targets.slice(0, 10) || [], [dashboard?.targets]);
    const dialogPreview = useMemo(
        () => userConnection?.recentDialogs.slice(0, 12) || [],
        [userConnection?.recentDialogs]
    );
    const userActivityPreview = useMemo(
        () => userConnection?.recentActivity.slice(0, 8) || [],
        [userConnection?.recentActivity]
    );
    const allActivity = useMemo(() => {
        const botActivity = (dashboard?.recentActivity || []).map((a) => ({ ...a, _src: "bot" as const }));
        const userActivity = userActivityPreview.map((a) => ({
            id: a.id, direction: a.direction, method: a.method, status: a.status,
            updateType: undefined, targetChatId: a.targetPeer, targetLabel: a.targetLabel,
            authorName: "Personal account", authorUsername: undefined,
            textBody: a.textBody, mediaUrl: a.mediaUrl, createdAt: a.createdAt, _src: "user" as const,
        }));
        return [...botActivity, ...userActivity].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }, [dashboard?.recentActivity, userActivityPreview]);

    const connectionModeReady =
        connectionMode === "bot" ? Boolean(dashboard?.connected) : Boolean(userConnection?.connected);

    /* ── Action helpers ── */
    const appendTarget = (value: string) => {
        const clean = String(value || "").trim();
        if (!clean) return;
        setTargetInput((current) => {
            const existing = current.split(/[\n,]/).map((e) => e.trim()).filter(Boolean);
            if (existing.includes(clean)) return current;
            return existing.length ? `${current.trim()}, ${clean}` : clean;
        });
    };

    const handleConnect = async (useConfiguredBot = false) => {
        setConnecting(true);
        try {
            const response = await fetch("/api/telegram/connection", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ botToken: useConfiguredBot ? "" : botToken.trim() }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to connect Telegram bot.");
            toast.success("Telegram bot connected.");
            setBotToken("");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to connect Telegram bot.");
        } finally {
            setConnecting(false);
        }
    };

    const handleDisconnect = async () => {
        setDisconnecting(true);
        try {
            const response = await fetch("/api/telegram/connection", { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to disconnect Telegram bot.");
            toast.success("Telegram bot disconnected.");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to disconnect Telegram bot.");
        } finally {
            setDisconnecting(false);
        }
    };

    const handleStartUserConnection = async () => {
        setStartingUserConnection(true);
        try {
            const response = await fetch("/api/telegram/user-connection", { method: "POST" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to start QR login.");
            setUserConnection(data as TelegramUserConnectionState);
            toast.success("QR connect started.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to start QR login.");
        } finally {
            setStartingUserConnection(false);
        }
    };

    const handleSubmitUserPassword = async () => {
        setSubmittingUserPassword(true);
        try {
            const response = await fetch("/api/telegram/user-connection", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: userPassword.trim() }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to submit password.");
            setUserPassword("");
            setUserConnection(data as TelegramUserConnectionState);
            toast.success("Password submitted.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to submit password.");
        } finally {
            setSubmittingUserPassword(false);
        }
    };

    const handleDisconnectUserConnection = async () => {
        setDisconnectingUserConnection(true);
        try {
            const response = await fetch("/api/telegram/user-connection", { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to disconnect user account.");
            setUserConnection(data.disconnected ? null : buildIdleUserConnection());
            setConnectionMode(dashboard?.connected ? "bot" : "user");
            toast.success("User account disconnected.");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to disconnect user account.");
        } finally {
            setDisconnectingUserConnection(false);
        }
    };

    const handleSaveTarget = async () => {
        setSavingTarget(true);
        try {
            const response = await fetch("/api/telegram/targets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ chatId: targetInput.trim(), title: targetTitle.trim(), isPinned: true }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "The chat could not be saved.");
            toast.success("Chat saved.");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The chat could not be saved.");
        } finally {
            setSavingTarget(false);
        }
    };

    const handleRemoveTarget = async (targetId: string) => {
        setRemovingTargetId(targetId);
        try {
            const response = await fetch(`/api/telegram/targets/${targetId}`, { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "The chat could not be removed.");
            toast.success("Chat removed.");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The chat could not be removed.");
        } finally {
            setRemovingTargetId(null);
        }
    };

    const handleSend = async () => {
        setSending(true);
        try {
            const response = await fetch("/api/telegram/messages/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    connectionMode, type: sendMode,
                    targets: targetInput, body, mediaUrl, assetKey: selectedAsset?.assetKey, caption, pinTargets,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "The message could not be sent.");
            const result = data.result as { sentCount: number; failedCount: number };
            toast.success(
                result.failedCount
                    ? `Sent ${result.sentCount}, failed ${result.failedCount}.`
                    : `Sent to ${result.sentCount} target${result.sentCount === 1 ? "" : "s"}.`
            );
            setBody("");
            setMediaUrl("");
            setSelectedAsset(null);
            setCaption("");
            await loadWorkspace(true);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The message could not be sent.");
        } finally {
            setSending(false);
        }
    };

    const handleCreateSchedule = async () => {
        if (!scheduleTargets.trim() || !scheduleContent.trim() || !scheduleAt) return;
        setSchedulingNew(true);
        try {
            const res = await fetch("/api/content-studio/media-scheduler", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: scheduleContent.slice(0, 80),
                    description: scheduleContent,
                    platform: "telegram",
                    scheduledFor: new Date(scheduleAt).toISOString(),
                    status: "SCHEDULED",
                    metadata: { targets: scheduleTargets, type: scheduleType },
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Schedule failed.");
            toast.success("Message scheduled.");
            setScheduleTargets("");
            setScheduleContent("");
            setScheduleAt("");
            setScheduleType("text");
            setShowScheduleForm(false);
            await fetchLibrary();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Schedule failed.");
        } finally {
            setSchedulingNew(false);
        }
    };

    /* ── Drag & Drop ── */
    const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOver(true);
    };
    const handleDragLeave = () => setDragOver(false);
    const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (!file) return;
        await uploadFile(file);
    };
    const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        await uploadFile(file);
        e.target.value = "";
    };
    const uploadFile = async (file: File) => {
        setUploadingFile(true);
        try {
            const form = new FormData();
            form.append("file", file);
            const res = await fetchUploadWithRetry("/api/uploads/telegram-media", { method: "POST", body: form });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Upload failed.");
            setMediaUrl(data.url);
            setSelectedAsset(null);
            setSendMode(file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "photo" : "document");
            setRightTab("compose");
            toast.success("File uploaded and ready to send.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Upload failed.");
        } finally {
            setUploadingFile(false);
        }
    };

    /* ─── Early returns ─── */
    if (!hasAccess) {
        return (
            <div className="rounded-2xl border border-sky-100/80 bg-white p-8 shadow-[0_32px_90px_-54px_rgba(15,23,42,0.45)]">
                <EmptyState
                    icon={Send}
                    title="You don't have Telegram yet"
                    description="Ask your institute admin to switch it on for you."
                    size="lg"
                />
            </div>
        );
    }

    if (loading && !dashboard) {
        return (
            <div className="flex h-[75vh] min-h-[560px] animate-pulse flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
                <div className="h-14 border-b border-slate-100 bg-slate-50" />
                <div className="flex flex-1">
                    <div className="w-64 border-r border-slate-100 bg-slate-50" />
                    <div className="flex-1 bg-white" />
                    <div className="w-80 border-l border-slate-100 bg-slate-50" />
                </div>
            </div>
        );
    }

    if (!loading && dashboard !== null && !dashboard.connected) {
        return (
            <div className="flex min-h-[520px] items-center justify-center py-10">
                <div className="w-full max-w-[460px] rounded-2xl border border-sky-100 bg-white p-8 shadow-[0_40px_100px_-40px_rgba(15,23,42,0.18)]">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50">
                        <Bot className="h-6 w-6 text-sky-600" />
                    </div>
                    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">
                        Connect a Telegram bot
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Make a bot with @BotFather in Telegram, then paste the token it gives you here.
                    </p>
                    <ul className="mt-5 space-y-2">
                        {[
                            "Send messages to channels, groups, and chats",
                            "Keep the groups you use most at hand",
                            "Send images and videos you made in Media Studio",
                            "Schedule a message for several groups",
                        ].map((benefit) => (
                            <li key={benefit} className="flex items-center gap-2.5 text-sm text-slate-700">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                {benefit}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-6 space-y-3">
                        <label className="block">
                            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Bot token</span>
                            <input
                                type="password"
                                value={botToken}
                                onChange={(e) => setBotToken(e.target.value)}
                                placeholder="110201543:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"
                                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-100"
                            />
                        </label>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => void handleConnect(false)}
                                disabled={connecting || !botToken.trim()}
                                className="btn btn-primary flex-1"
                            >
                                {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
                                {connecting ? "Connecting…" : "Connect Bot"}
                            </button>
                            {dashboard.configuredBotAvailable ? (
                                <button
                                    type="button"
                                    onClick={() => void handleConnect(true)}
                                    disabled={connecting}
                                    className="btn btn-secondary"
                                >
                                    Use Nexora&apos;s bot
                                </button>
                            ) : null}
                        </div>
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
        <div className="flex flex-col overflow-hidden xl:h-[calc(100dvh-196px)] xl:min-h-[600px] rounded-2xl border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">

            {/* ── Top Header Bar ── */}
            <div className="flex flex-shrink-0 items-center gap-4 border-b border-slate-100 bg-white px-5 py-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100">
                        <Bot className="h-4 w-4 text-sky-600" />
                        {dashboard?.connected && (
                            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                        )}
                    </div>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                            {dashboard?.bot?.username ? `@${dashboard.bot.username}` : dashboard?.bot?.firstName || "Telegram Bot"}
                        </p>
                        <p className="text-xs text-slate-500 leading-none mt-0.5">
                            {dashboard?.webhook?.canPoll ? "Connected" : "Connected"} ·{" "}
                            {dashboard?.analytics.savedTargets || 0} saved chats
                        </p>
                    </div>
                </div>

                {userConnection?.connected && (
                    <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="text-xs font-semibold text-emerald-700">
                            {userConnection.displayName || userConnection.username || "Personal account linked"}
                        </span>
                    </div>
                )}

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void loadWorkspace(true)}
                        disabled={refreshing}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                        title="Refresh"
                    >
                        {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    </button>
                    <button
                        type="button"
                        onClick={handleDisconnect}
                        disabled={disconnecting}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                        title="Disconnect bot"
                    >
                        {disconnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CircleDashed className="h-3.5 w-3.5" />}
                    </button>
                </div>
            </div>

            {/* ── 3-Column Body ── */}
            <div className="flex flex-1 flex-col xl:flex-row xl:overflow-hidden">

                {/* ── LEFT PANEL: Chats / Targets / Schedule ── */}
                <div className="order-3 flex w-full shrink-0 flex-col border-t xl:order-none xl:w-[250px] xl:border-r xl:border-t-0 border-slate-100 bg-slate-50">
                    {/* Tab bar */}
                    <div className="flex shrink-0 border-b border-slate-200/60">
                        {(["chats", "targets", "schedule"] as LeftTab[]).map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setLeftTab(tab)}
                                className={`flex-1 py-2.5 text-xs font-semibold capitalize transition ${leftTab === tab
                                    ? "border-b-2 border-sky-500 text-sky-700 bg-white"
                                    : "text-slate-500 hover:text-slate-700"
                                    }`}
                            >
                                {tab === "targets" ? "Saved" : tab}
                            </button>
                        ))}
                    </div>

                    {/* Chats tab */}
                    {leftTab === "chats" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                                {dialogPreview.length ? dialogPreview.map((dialog) => (
                                    <button
                                        key={dialog.id}
                                        type="button"
                                        onClick={() => appendTarget(dialog.username || dialog.peerRef)}
                                        className="w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white hover:shadow-sm"
                                    >
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-200 text-sky-700 text-sm font-semibold ">
                                            {(dialog.title || "?")[0]}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[13px] font-semibold text-slate-900">{dialog.title}</p>
                                            <p className="truncate text-xs text-slate-500">
                                                {humanize(dialog.type)} · {formatRelative(dialog.lastMessageAt)}
                                            </p>
                                        </div>
                                        {dialog.unreadCount ? (
                                            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky-500 px-1.5 text-[11px] font-bold text-white">
                                                {dialog.unreadCount}
                                            </span>
                                        ) : null}
                                    </button>
                                )) : (
                                    <div className="p-4 text-center">
                                        <UserRound className="mx-auto h-8 w-8 text-slate-300" />
                                        <p className="mt-2 text-xs text-slate-500">No chats yet. Connect your own Telegram account to see them.</p>
                                    </div>
                                )}
                            </div>
                            {/* User account quick-connect */}
                            {!userConnection?.connected && userConnection?.configured && (
                                <div className="shrink-0 border-t border-slate-200/60 p-3">
                                    {userConnection.status === "awaiting_scan" && userConnection.qrCodeDataUrl ? (
                                        <div className="space-y-2">
                                            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={userConnection.qrCodeDataUrl} alt="QR" className="h-28 w-28 mx-auto rounded-lg object-cover" />
                                            </div>
                                            <p className="text-xs text-center text-slate-500">Scan in Telegram app</p>
                                            <button type="button" onClick={handleStartUserConnection} disabled={startingUserConnection}
                                                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">
                                                {startingUserConnection ? "Refreshing…" : "Refresh QR"}
                                            </button>
                                        </div>
                                    ) : userConnection.status === "awaiting_password" ? (
                                        <div className="space-y-2">
                                            <input type="password" value={userPassword} onChange={(e) => setUserPassword(e.target.value)}
                                                placeholder="Telegram password" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-300" />
                                            <button type="button" onClick={handleSubmitUserPassword} disabled={submittingUserPassword || !userPassword.trim()}
                                                className="btn btn-primary w-full text-xs py-1.5">
                                                {submittingUserPassword ? <Loader2 className="h-3 w-3 animate-spin" /> : <KeyRound className="h-3 w-3" />}
                                                Submit password
                                            </button>
                                        </div>
                                    ) : (
                                        <button type="button" onClick={handleStartUserConnection} disabled={startingUserConnection}
                                            className="w-full flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100">
                                            <QrCode className="h-3.5 w-3.5" />
                                            {startingUserConnection ? "Starting…" : "Connect via QR"}
                                        </button>
                                    )}
                                </div>
                            )}
                            {userConnection?.connected && (
                                <div className="shrink-0 border-t border-slate-200/60 p-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-emerald-700 font-semibold">Personal account linked</span>
                                        <button type="button" onClick={handleDisconnectUserConnection} disabled={disconnectingUserConnection}
                                            className="text-xs text-rose-500 hover:text-rose-700 transition">
                                            Disconnect
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Targets tab */}
                    {leftTab === "targets" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                                {targetsPreview.length ? targetsPreview.map((target) => (
                                    <div key={target.id} className="group flex items-center gap-2 rounded-2xl px-3 py-2.5 transition hover:bg-white hover:shadow-sm">
                                        <button type="button" onClick={() => appendTarget(target.username || target.chatId)}
                                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-600">
                                                <Pin className="h-3.5 w-3.5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate text-[13px] font-semibold text-slate-900">{target.title}</p>
                                                <p className="truncate text-xs text-slate-500">{target.username ? `@${target.username}` : target.chatId}</p>
                                            </div>
                                        </button>
                                        <button type="button" onClick={() => void handleRemoveTarget(target.id)} disabled={removingTargetId === target.id}
                                            className="shrink-0 opacity-0 group-hover:opacity-100 transition text-slate-400 hover:text-rose-500">
                                            {removingTargetId === target.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                        </button>
                                    </div>
                                )) : (
                                    <div className="p-4 text-center">
                                        <Pin className="mx-auto h-8 w-8 text-slate-300" />
                                        <p className="mt-2 text-xs text-slate-500">No saved chats yet.</p>
                                    </div>
                                )}
                            </div>
                            {/* Pin target form */}
                            <div className="shrink-0 border-t border-slate-200/60 p-3 space-y-2">
                                <input value={targetTitle} onChange={(e) => setTargetTitle(e.target.value)}
                                    placeholder="Label (optional)" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-300" />
                                <button type="button" onClick={handleSaveTarget} disabled={savingTarget || !dashboard?.connected || !targetInput.trim()}
                                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50">
                                    {savingTarget ? <Loader2 className="h-3 w-3 animate-spin" /> : <Pin className="h-3 w-3" />}
                                    Save the chats you typed
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Schedule tab */}
                    {leftTab === "schedule" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="shrink-0 p-3">
                                <button type="button" onClick={() => setShowScheduleForm((s) => !s)}
                                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100">
                                    <Plus className="h-3.5 w-3.5" />
                                    Schedule a message
                                </button>
                            </div>
                            {showScheduleForm && (
                                <div className="shrink-0 mx-3 mb-3 rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                                    <textarea value={scheduleTargets} onChange={(e) => setScheduleTargets(e.target.value)}
                                        placeholder="@channel, @group, or chat ID" rows={2}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none resize-none focus:border-sky-300" />
                                    <textarea value={scheduleContent} onChange={(e) => setScheduleContent(e.target.value)}
                                        placeholder="Message content…" rows={3}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none resize-none focus:border-sky-300" />
                                    <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-sky-300" />
                                    <div className="flex gap-2">
                                        {(["text", "photo", "video"] as const).map((t) => (
                                            <button key={t} type="button" onClick={() => setScheduleType(t)}
                                                className={`flex-1 rounded-xl py-1.5 text-xs font-semibold capitalize transition ${scheduleType === t ? "bg-sky-500 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={handleCreateSchedule}
                                            disabled={schedulingNew || !scheduleTargets.trim() || !scheduleContent.trim() || !scheduleAt}
                                            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50">
                                            {schedulingNew ? <Loader2 className="h-3 w-3 animate-spin" /> : <Calendar className="h-3 w-3" />}
                                            Schedule
                                        </button>
                                        <button type="button" onClick={() => setShowScheduleForm(false)}
                                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                </div>
                            )}
                            <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
                                {scheduleItems.length ? scheduleItems.map((item) => (
                                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-[12px] font-semibold text-slate-900 line-clamp-2 flex-1">{item.title}</p>
                                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${item.status === "SCHEDULED" ? "bg-amber-100 text-amber-700" : item.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                                                {humanize(item.status)}
                                            </span>
                                        </div>
                                        {item.metadata?.targets && (
                                            <p className="mt-1 text-xs text-slate-500 truncate">→ {item.metadata.targets}</p>
                                        )}
                                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                                            <Clock className="h-3 w-3" />
                                            {formatDateTime(item.scheduledFor)}
                                        </div>
                                    </div>
                                )) : (
                                    <div className="pt-2 text-center">
                                        <Clock className="mx-auto h-8 w-8 text-slate-300" />
                                        <p className="mt-2 text-xs text-slate-500">Nothing scheduled yet.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── CENTER PANEL: Activity Stream ── */}
                <div className="order-2 flex flex-1 flex-col overflow-hidden bg-white xl:order-none">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
                        <div>
                            <p className="text-sm font-semibold text-slate-900">Messages</p>
                            <p className="text-xs text-slate-500">
                                {allActivity.length} message{allActivity.length !== 1 ? "s" : ""}. Today: {dashboard?.analytics.inboundToday || 0} received, {dashboard?.analytics.outboundToday || 0} sent
                            </p>
                        </div>
                        {/* Connection mode toggle */}
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                            <button type="button" onClick={() => setConnectionMode("bot")}
                                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${connectionMode === "bot" ? "bg-sky-500 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                                <Bot className="h-3.5 w-3.5" /> Bot
                            </button>
                            <button type="button" onClick={() => setConnectionMode("user")}
                                disabled={!userConnection?.connected}
                                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${connectionMode === "user" ? "bg-emerald-500 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                                <UserRound className="h-3.5 w-3.5" /> Personal
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                        {allActivity.length ? allActivity.map((item) => {
                            const isInbound = item.direction === "INBOUND";
                            const isFailed = item.status === "failed";
                            return (
                                <div key={item.id}
                                    className={`flex gap-3 ${isInbound ? "flex-row" : "flex-row-reverse"}`}>
                                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white text-[11px] font-bold ${isInbound ? "bg-sky-400" : isFailed ? "bg-rose-400" : "bg-slate-700"}`}>
                                        {isInbound ? <ArrowDownLeft className="h-3.5 w-3.5" aria-label="Received" /> : <ArrowUpRight className="h-3.5 w-3.5" aria-label="Sent" />}
                                    </div>
                                    <div className={`max-w-[70%] rounded-[18px] px-4 py-3 ${isInbound
                                        ? "rounded-tl-[4px] bg-slate-50"
                                        : isFailed
                                            ? "rounded-tr-[4px] bg-rose-50 border border-rose-200"
                                            : "rounded-tr-[4px] bg-sky-500 text-white"
                                        }`}>
                                        <p className={`text-sm leading-relaxed ${isInbound ? "text-slate-800" : isFailed ? "text-rose-800" : "text-white"}`}>
                                            {item.textBody || (item.mediaUrl ? "Media" : "—")}
                                        </p>
                                        <div className={`mt-1.5 flex items-center gap-2 text-[11px] ${isInbound ? "text-slate-500" : isFailed ? "text-rose-500" : "text-sky-100"}`}>
                                            <span>{item.targetLabel || item.targetChatId}</span>
                                            <span>·</span>
                                            <span>{formatRelative(item.createdAt)}</span>
                                            {isFailed && <span className="font-semibold">· Not sent</span>}
                                        </div>
                                    </div>
                                </div>
                            );
                        }) : (
                            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                                <MessageSquare className="h-12 w-12 text-slate-200" />
                                <p className="mt-4 text-sm font-semibold text-slate-400">No activity yet</p>
                                <p className="mt-1 text-xs text-slate-400">
                                    Send a message to see activity here.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Warnings */}
                    {(dashboard?.warning || userConnection?.warning) && (
                        <div className="shrink-0 border-t border-slate-100 px-5 py-3 space-y-2">
                            {dashboard?.warning && (
                                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">{dashboard.warning}</p>
                            )}
                            {userConnection?.warning && (
                                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">{userConnection.warning}</p>
                            )}
                        </div>
                    )}
                </div>

                {/* ── RIGHT PANEL: Compose / Docs / Media ── */}
                <div className="order-1 flex w-full shrink-0 flex-col border-b xl:order-none xl:w-[320px] xl:border-b-0 xl:border-l border-slate-100 bg-slate-50">
                    {/* Tab bar */}
                    <div className="flex shrink-0 border-b border-slate-200/60 bg-white">
                        {(["compose", "docs", "media"] as RightTab[]).map((tab) => (
                            <button key={tab} type="button" onClick={() => setRightTab(tab)}
                                className={`flex-1 py-2.5 text-xs font-semibold capitalize transition ${rightTab === tab
                                    ? "border-b-2 border-sky-500 text-sky-700"
                                    : "text-slate-500 hover:text-slate-700"
                                    }`}>
                                {tab === "compose" ? "Write" : tab === "docs" ? "Files" : "Media"}
                            </button>
                        ))}
                    </div>

                    {/* Compose tab */}
                    {rightTab === "compose" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {/* Send mode pills */}
                                <div className="flex flex-wrap gap-1.5">
                                    {(["text", "photo", "video", "document"] as SendMode[]).map((mode) => (
                                        <button key={mode} type="button" onClick={() => {
                                            setSendMode(mode);
                                            if (mode === "document" && connectionMode === "user") setConnectionMode("bot");
                                        }}
                                            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${sendMode === mode ? "bg-sky-500 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                                            {mode === "text" ? <MessageSquare className="h-3 w-3" /> : mode === "photo" ? <ImageIcon className="h-3 w-3" /> : mode === "video" ? <Video className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                                        </button>
                                    ))}
                                </div>

                                {/* Target input */}
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-600">Send to</label>
                                    <textarea
                                        value={targetInput}
                                        onChange={(e) => setTargetInput(e.target.value)}
                                        rows={2}
                                        placeholder={connectionMode === "user" ? "@username, @group" : "@channel or -1001234567890"}
                                        className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-100"
                                    />
                                    {/* Quick-add from pinned */}
                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                        {targetsPreview.slice(0, 5).map((t) => (
                                            <button key={t.id} type="button" onClick={() => appendTarget(t.username || t.chatId)}
                                                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700">
                                                {t.title}
                                            </button>
                                        ))}
                                        {dialogPreview.slice(0, 4).map((d) => (
                                            <button key={d.id} type="button" onClick={() => appendTarget(d.username || d.peerRef)}
                                                className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100">
                                                {d.title}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Message body */}
                                {sendMode === "text" ? (
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-600">Message</label>
                                        <textarea
                                            value={body}
                                            onChange={(e) => setBody(e.target.value)}
                                            rows={5}
                                            placeholder="Write your Telegram message…"
                                            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-100"
                                        />
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {/* Drag & drop zone */}
                                        <div
                                            ref={dropRef}
                                            onDragOver={handleDragOver}
                                            onDragLeave={handleDragLeave}
                                            onDrop={handleDrop}
                                            className={`relative rounded-xl border-2 border-dashed p-4 text-center transition ${dragOver
                                                ? "border-sky-400 bg-sky-50"
                                                : "border-slate-200 bg-white hover:border-slate-300"
                                                }`}
                                        >
                                            {uploadingFile ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                                                    <p className="text-xs text-slate-500">Uploading…</p>
                                                </div>
                                            ) : mediaUrl ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    {sendMode === "video"
                                                        ? <Video className="h-6 w-6 text-sky-500" />
                                                        : sendMode === "photo"
                                                            ? <ImageIcon className="h-6 w-6 text-sky-500" />
                                                            : <FileText className="h-6 w-6 text-sky-500" />
                                                    }
                                                    <p className="text-xs text-slate-600 break-all line-clamp-2">{mediaUrl.split("/").pop()}</p>
                                                    <button type="button" onClick={() => { setMediaUrl(""); setSelectedAsset(null); }}
                                                        className="flex items-center gap-1 text-xs text-rose-500 hover:text-rose-700">
                                                        <X className="h-3 w-3" /> Remove
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-2">
                                                    <Upload className="h-6 w-6 text-slate-400" />
                                                    <p className="text-xs text-slate-500">Drop image or video here</p>
                                                    <label className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100">
                                                        <Paperclip className="mr-1 inline h-3 w-3" />
                                                        Select file
                                                        <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                                                            onChange={handleFileInput} className="hidden" />
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                        {!mediaUrl && (
                                            <div>
                                                <label className="mb-1 block text-xs font-semibold text-slate-600">Or paste URL</label>
                                                <input value={mediaUrl} onChange={(e) => { setMediaUrl(e.target.value); setSelectedAsset(null); }}
                                                    placeholder="https://example.com/image.jpg"
                                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-300" />
                                            </div>
                                        )}
                                        <div>
                                            <label className="mb-1 block text-xs font-semibold text-slate-600">Caption (optional)</label>
                                            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={3}
                                                placeholder="Optional caption…"
                                                className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-300" />
                                        </div>
                                    </div>
                                )}

                                {/* Pin targets checkbox */}
                                {connectionMode === "bot" && (
                                    <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                                        <input type="checkbox" checked={pinTargets} onChange={(e) => setPinTargets(e.target.checked)}
                                            className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600" />
                                        Remember these chats
                                    </label>
                                )}
                            </div>

                            {/* Send button fixed at bottom */}
                            <div className="shrink-0 border-t border-slate-100 bg-white p-4">
                                <button
                                    type="button"
                                    onClick={handleSend}
                                    disabled={!connectionModeReady || sending || (sendMode !== "text" && !mediaUrl && !selectedAsset)}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(14,165,233,0.5)] transition hover:bg-sky-600 disabled:opacity-50 disabled:shadow-none"
                                >
                                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                                    {sending ? "Sending…" : connectionMode === "user" ? "Send from my account" : "Send"}
                                </button>
                                {!connectionModeReady && (
                                    <p className="mt-2 text-center text-xs text-slate-400">
                                        {connectionMode === "user" ? "Connect your personal account first" : "Connect a bot first"}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Documents tab */}
                    {rightTab === "docs" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="shrink-0 border-b border-slate-100 bg-white px-4 py-2.5">
                                <p className="text-xs text-slate-500">Choose a PDF, book or file to send.</p>
                            </div>
                            <div className="flex-1 overflow-y-auto p-3">
                                <OrganizationAssetPicker
                                    value={selectedAsset?.assetKey}
                                    allowedKinds={["document", "other"]}
                                    onSelect={(asset) => {
                                        if (!asset) return;
                                        setSelectedAsset(asset);
                                        setMediaUrl(asset.downloadUrl || asset.assetUrl || "");
                                        setSendMode("document");
                                        setConnectionMode("bot");
                                        setRightTab("compose");
                                        toast.success(`${asset.name} is ready for Telegram.`);
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Media tab */}
                    {rightTab === "media" && (
                        <div className="flex flex-1 flex-col overflow-hidden">
                            <div className="shrink-0 border-b border-slate-100 bg-white px-4 py-2.5">
                                <p className="text-xs text-slate-500">Choose an image or video to send.</p>
                            </div>
                            <div className="flex-1 overflow-y-auto p-3">
                                <OrganizationAssetPicker
                                    value={selectedAsset?.assetKey}
                                    allowedKinds={["image", "video"]}
                                    onSelect={(asset) => {
                                        if (!asset) return;
                                        setSelectedAsset(asset);
                                        setMediaUrl(asset.assetUrl || asset.downloadUrl || "");
                                        setSendMode(asset.kind === "video" ? "video" : "photo");
                                        setRightTab("compose");
                                    }}
                                />
                            </div>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
