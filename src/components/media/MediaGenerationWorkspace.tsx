"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import type { LucideIcon } from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";
import { EmptyState } from "@/components/ui/EmptyState";
import {
    ArrowUpRight,
    ArrowUp,
    Bot,
    BrainCircuit,
    Building2,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clapperboard,
    Download,
    Facebook,
    History,
    ImageIcon,
    Instagram,
    LoaderCircle,
    MessageCircle,
    MessagesSquare,
    Minus,
    Plus,
    RefreshCcw,
    Send,
    Square,
    Sparkles,
    Upload,
    Video,
    Wand2,
    X,
    Youtube
} from "lucide-react";
import toast from "react-hot-toast";
import {
    classifyMediaPromptRoute,
    type MediaInteractionMode,
} from "@/lib/media-prompt-router";
import { SocialPublishModal, type PublishConfig } from "./SocialPublishModal";

type MediaMode =
    | "text_to_image"
    | "text_to_video"
    | "image_from_reference"
    | "video_from_reference";

type ImageModelSelection = "auto" | "nexen" | "nexen_2";

type MediaKnowledgeReference = {
    type: "organization" | "member" | "student" | "book" | "document" | "media" | "schedule" | "whiteboard";
    title: string;
    summary: string;
    sourceType?: string;
    sourceId?: string;
    score?: number;
    updatedAt?: string;
    metadata?: Record<string, unknown>;
};

type KnowledgeIndexSummary = {
    totalIndexedItems: number;
    lastSyncedAt?: string;
    lastSourceUpdateAt?: string;
    embeddingsEnabled: boolean;
    sourceCounts: Record<string, number>;
};

type MediaResult = {
    id: string;
    mode: MediaMode;
    status: string;
    type: "image" | "video" | "video_plan";
    prompt: string;
    effectivePrompt?: string;
    style: string;
    aspectRatio: string;
    durationSec?: number;
    referenceName?: string | null;
    organizationLogoUrl?: string | null;
    organizationName?: string | null;
    organizationSummary?: string | null;
    institutionContextApplied?: boolean;
    knowledgeReferences?: MediaKnowledgeReference[];
    assetUrl?: string;
    storyboard?: string[];
    note?: string;
    createdAt?: string;
    imageModel?: ImageModelSelection;
    imageModelLabel?: string;
};

function isPreviewableMediaResult(result: MediaResult) {
    return result.type === "image" || result.type === "video";
}

function filterPreviewableMediaResults(results: MediaResult[]) {
    return results.filter(isPreviewableMediaResult);
}

type MediaContextState = {
    organizationLogoUrl?: string | null;
    organizationName?: string | null;
    organizationSummary?: string;
    organizationContextApplied: boolean;
    availableBookCount?: number;
    availableDocumentCount?: number;
    availableMemberCount?: number;
    availableStudentCount?: number;
    availableGeneratedMediaCount?: number;
    availableScheduleCount?: number;
    availableWhiteboardCount?: number;
    totalIndexedItems?: number;
    knowledgeReferences?: MediaKnowledgeReference[];
    indexSummary?: KnowledgeIndexSummary | null;
};

type GeminiUsageState = {
    estimated: boolean;
    softDailyLimit: number;
    softHourlyLimit: number;
    usedWeightedUsage: number;
    remainingWeightedUsage: number;
    usagePercent: number;
    lastHourCalls: number;
    lastHourWeightedUsage: number;
    hourlyPercent: number;
    blocked: boolean;
    blockedUntil?: string;
    blockedReason?: string;
    blockedRetryAfterSeconds?: number;
    blockedResetEstimated: boolean;
    dayKey: string;
    nextResetAt: string;
    topConsumers: Array<{
        key: string;
        label: string;
        model: string;
        weightPerCall: number;
        calls: number;
        weightedUsage: number;
        sharePercent: number;
        lastCalledAt?: string;
    }>;
    warnings: string[];
    lastUpdatedAt?: string;
};

type ModeMeta = {
    id: MediaMode;
    label: string;
    hint: string;
    description: string;
    icon: LucideIcon;
    toneClass: string;
};

type AssistantSection = {
    title: string;
    body: string;
    tone?: "neutral" | "info" | "warning" | "success";
};

type AssistantMessage = {
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
    knowledgeReferences?: MediaKnowledgeReference[];
    suggestedPrompt?: string;
    kind?: "chat" | "generation";
    linkedResultId?: string;
    answerMode?: "answer" | "clarify";
    clarificationQuestions?: string[];
    sections?: AssistantSection[];
};

type ConversationTurn = {
    id: string;
    user?: AssistantMessage;
    responses: AssistantMessage[];
};

type ChatThread = {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    messages: AssistantMessage[];
};

type SavedMediaPageInfo = {
    total: number | null;
    offset: number;
    limit: number;
    hasMore: boolean;
};

type ActionKind = "assistant" | "generation";

type ActionStage = {
    label: string;
    detail: string;
};

const MODE_META: ModeMeta[] = [
    {
        id: "text_to_image",
        label: "Text to Image",
        hint: "Prompt-first still visuals",
        description: "Posters, campaign graphics, thumbnails, and institute-ready still creatives.",
        icon: ImageIcon,
        toneClass: "border-marigold-200 bg-[linear-gradient(180deg,#fbf3e3,#fff)] text-marigold-700",
    },
    {
        id: "text_to_video",
        label: "Text to Video",
        hint: "Prompt-first motion",
        description: "Short branded videos and motion-led institute narratives from a single brief.",
        icon: Clapperboard,
        toneClass: "border-violet-200 bg-[linear-gradient(180deg,#f5f3ff,#fff)] text-violet-700",
    },
    {
        id: "image_from_reference",
        label: "Image from Reference",
        hint: "Reference-guided stills",
        description: "Follow an existing visual direction while keeping the institute identity intact.",
        icon: Upload,
        toneClass: "border-emerald-200 bg-[linear-gradient(180deg,#ecfdf5,#fff)] text-emerald-700",
    },
    {
        id: "video_from_reference",
        label: "Video from Reference",
        hint: "Reference-guided motion",
        description: "Use an image or video reference while preserving brand direction and message.",
        icon: Wand2,
        toneClass: "border-amber-200 bg-[linear-gradient(180deg,#fffbeb,#fff)] text-amber-700",
    },
];

const ACTION_STAGES: Record<ActionKind, ActionStage[]> = {
    assistant: [
        { label: "Parsing", detail: "Reading your prompt..." },
        { label: "Indexing", detail: "Searching knowledge..." },
        { label: "Drafting", detail: "Generating response..." },
        { label: "Polishing", detail: "Finalizing..." },
    ],
    generation: [
        { label: "Igniting", detail: "Starting generation..." },
        { label: "Aligning", detail: "Applying brand context..." },
        { label: "Brewing", detail: "Generating..." },
        { label: "Refining", detail: "Refining output..." },
        { label: "Preserving", detail: "Saving to history..." },
    ],
};

const ASSISTANT_THREADS_STORAGE_KEY = "media-studio-assistant-threads-v1";
const ASSISTANT_ACTIVE_THREAD_STORAGE_KEY = "media-studio-assistant-thread-active-v1";
const MEDIA_SIDEBAR_COLLAPSED_STORAGE_KEY = "media-studio-sidebar-collapsed-v1";

function createId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatSavedAt(value: string | undefined) {
    if (!value) return "Just now";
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

function formatDateTime(value: string | undefined) {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function buildGalleryAssetUrl(asset: Pick<MediaResult, "assetUrl" | "createdAt" | "id">) {
    const assetUrl = String(asset.assetUrl || "").trim();
    if (!assetUrl) return "";

    const version =
        asset.createdAt && !Number.isNaN(new Date(asset.createdAt).getTime())
            ? new Date(asset.createdAt).getTime()
            : asset.id;
    return `${assetUrl}${assetUrl.includes("?") ? "&" : "?"}v=${version}`;
}

function getModeMeta(mode: MediaMode) {
    return MODE_META.find((item) => item.id === mode) || MODE_META[0];
}

function resultStatusTone(status: string) {
    if (status === "generated") return "bg-emerald-100 text-emerald-700 border-emerald-200";
    if (status === "queued") return "bg-amber-100 text-amber-700 border-amber-200";
    return "bg-slate-100 text-slate-700 border-slate-200";
}

function buildWelcomeMessage(organizationName?: string | null): AssistantMessage {
    return {
        id: createId(),
        role: "assistant",
        kind: "chat",
        createdAt: new Date().toISOString(),
        content: organizationName
            ? `${organizationName} context loaded. Ask a question or give a generation brief.`
            : "Ready — ask a question or give a generation brief.",
    };
}

function summarizeKnowledgeRefs(references: MediaKnowledgeReference[]) {
    if (!references.length) return "No focused knowledge pull yet.";
    return references
        .slice(0, 2)
        .map((reference) => `${formatKnowledgeType(reference.type)} · ${reference.title}`)
        .join(" + ");
}

function formatKnowledgeType(type: MediaKnowledgeReference["type"]) {
    switch (type) {
        case "organization":
            return "Institute";
        case "member":
            return "Member";
        case "student":
            return "Student";
        case "book":
            return "Library";
        case "document":
            return "Document";
        case "media":
            return "Media";
        case "schedule":
            return "Scheduler";
        case "whiteboard":
            return "Whiteboard";
    }
}

function getAssistantSectionTone(tone: AssistantSection["tone"]) {
    switch (tone) {
        case "info":
            return "border-marigold-100 bg-marigold-50/80";
        case "warning":
            return "border-amber-100 bg-amber-50/80";
        case "success":
            return "border-emerald-100 bg-emerald-50/80";
        default:
            return "border-slate-100 bg-slate-50/80";
    }
}

function XLogo({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
            <path d="M18.244 2H21.5l-7.11 8.128L22.75 22h-6.54l-5.12-6.69L5.24 22H2l7.61-8.69L1.5 2h6.71l4.63 6.11L18.244 2Zm-1.146 18h1.804L7.23 3.896H5.294L17.098 20Z" />
        </svg>
    );
}

function buildConversationTurns(messages: AssistantMessage[]): ConversationTurn[] {
    const turns: ConversationTurn[] = [];
    let currentTurn: ConversationTurn | null = null;

    for (const message of messages) {
        if (message.role === "user") {
            currentTurn = {
                id: message.id,
                user: message,
                responses: [],
            };
            turns.push(currentTurn);
            continue;
        }

        if (!currentTurn) {
            turns.push({
                id: message.id,
                responses: [message],
            });
            continue;
        }

        currentTurn.responses.push(message);
    }

    return turns;
}

function buildThreadTitle(messages: AssistantMessage[]) {
    const firstUserMessage = messages.find((message) => message.role === "user");
    const rawTitle = firstUserMessage?.content || "New chat";
    const normalized = rawTitle.replace(/\s+/g, " ").trim();
    if (!normalized) return "New chat";
    return normalized.length > 44 ? `${normalized.slice(0, 43).trim()}…` : normalized;
}

function buildNewThread(organizationName?: string | null): ChatThread {
    const createdAt = new Date().toISOString();
    const welcomeMessages = [buildWelcomeMessage(organizationName)];
    return {
        id: createId(),
        title: "New chat",
        createdAt,
        updatedAt: createdAt,
        messages: welcomeMessages,
    };
}

function normalizeChatThreads(value: unknown): ChatThread[] {
    if (!Array.isArray(value)) return [];

    return value
        .map((thread) => {
            const record = thread && typeof thread === "object" ? (thread as Record<string, unknown>) : {};
            const id = String(record.id || "").trim();
            if (!id) return null;

            const messages = Array.isArray(record.messages)
                ? (record.messages as AssistantMessage[])
                : [];

            return {
                id,
                title: String(record.title || "").trim() || buildThreadTitle(messages),
                createdAt: String(record.createdAt || new Date().toISOString()),
                updatedAt: String(record.updatedAt || new Date().toISOString()),
                messages,
            } satisfies ChatThread;
        })
        .filter((thread): thread is ChatThread => Boolean(thread));
}

const SHARE_OPTIONS = [
    { 
        id: "download", 
        icon: Download, 
        label: "Download",
        actions: ["Download PNG", "Download JPG"]
    },
    { 
        id: "instagram", 
        icon: Instagram, 
        label: "Instagram",
        actions: ["Create Post", "Publish Reel"]
    },
    { 
        id: "whatsapp", 
        icon: MessageCircle, 
        label: "WhatsApp",
        actions: ["Share to Status", "Send to Broadcast List", "Send 1-on-1"]
    },
    { 
        id: "facebook", 
        icon: Facebook, 
        label: "Facebook",
        actions: ["Create Post", "Upload Media"]
    },
    { 
        id: "youtube", 
        icon: Youtube, 
        label: "YouTube",
        actions: ["Community Post", "Create Short"]
    },
    { 
        id: "telegram", 
        icon: Send, 
        label: "Telegram",
        actions: ["Share to Channel", "Share to Group", "Send Direct"]
    },
    {
        id: "x",
        icon: XLogo,
        label: "X",
        actions: ["Post Update"]
    }
];

function AssetActionsBar({ asset, onPublish }: { asset: MediaResult, onPublish: (config: PublishConfig) => void }) {
    const [openMenu, setOpenMenu] = useState<string | null>(null);

    const handleAction = async (platform: string, action: string) => {
        setOpenMenu(null);
        if (platform === "download") {
            const format = action.includes("PNG") ? "png" : "jpg";
            toast.loading(`Preparing ${format.toUpperCase()}...`, { id: "download" });
            try {
                if (!asset.assetUrl) throw new Error("No asset URL");
                const response = await fetch(asset.assetUrl);
                const blob = await response.blob();
                const img = new Image();
                img.crossOrigin = "anonymous";
                const objectUrl = URL.createObjectURL(blob);
                
                await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = reject;
                    img.src = objectUrl;
                });
                
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                if (ctx) {
                    if (format === "jpg") {
                        ctx.fillStyle = "#ffffff";
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    ctx.drawImage(img, 0, 0);
                    const dataUrl = canvas.toDataURL(`image/${format === 'jpg' ? 'jpeg' : 'png'}`, 1.0);
                    const a = document.createElement("a");
                    a.href = dataUrl;
                    a.download = `NACC_Eduhub_${asset.id}.${format}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
                URL.revokeObjectURL(objectUrl);
                toast.success("Downloaded successfully!", { id: "download" });
            } catch (err) {
                console.error(err);
                toast.error("Download failed.", { id: "download" });
            }
        } else {
            onPublish({
                assetUrl: asset.assetUrl || null,
                assetKey: `media:${asset.id}`,
                platform,
                action,
                prompt: asset.prompt
            });
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-slate-100/80">
            {SHARE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isOpen = openMenu === opt.id;
                return (
                    <div key={opt.id} className="relative">
                        <button 
                            type="button"
                            onClick={() => setOpenMenu(isOpen ? null : opt.id)}
                            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200 ${isOpen ? 'bg-marigold-100 text-marigold-600 ring-2 ring-marigold-200 ring-offset-1' : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'}`}
                            title={opt.label}
                        >
                            <Icon className="h-4 w-4" />
                        </button>
                        
                        {isOpen && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(null)} />
                                <div className="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 mb-1 w-44 bg-white rounded-[16px] shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100/80 p-1.5 z-50 animate-in fade-in slide-in-from-bottom-2 zoom-in-95">
                                    <p className="px-2.5 py-1 text-[9px] uppercase tracking-[0.15em] font-bold text-slate-400 border-b border-slate-50 mb-1">{opt.label}</p>
                                    <div className="flex flex-col gap-0.5 mt-1.5">
                                        {opt.actions.map(action => (
                                            <button 
                                                key={action}
                                                type="button"
                                                onClick={() => handleAction(opt.id, action)}
                                                className="w-full text-left px-2.5 py-2 text-[11.5px] font-semibold text-slate-600 hover:bg-marigold-50 hover:text-marigold-700 rounded-lg transition-colors"
                                            >
                                                {action}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-b border-r border-slate-100/80 rotate-45 rounded-sm" />
                                </div>
                            </>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export function MediaGenerationWorkspace() {
    const { data: session } = useSession();
    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];

    const hasAccess =
        role === "SYSTEM_ADMIN" ||
        role === "ORG_ADMIN" ||
        allowedTools.includes("media-studio");

    const [isContextExpanded, setIsContextExpanded] = useState(false);
    const [mode, setMode] = useState<MediaMode>("text_to_image");
    const [imageModel, setImageModel] = useState<ImageModelSelection>("auto");
    const [composer, setComposer] = useState("");
    const [publishConfig, setPublishConfig] = useState<PublishConfig | null>(null);
    const [durationSec, setDurationSec] = useState(12);
    const [referenceFile, setReferenceFile] = useState<File | null>(null);
    const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
    const [loading, setLoading] = useState(false);
    const [activeAction, setActiveAction] = useState<ActionKind | null>(null);
    const [stageIndex, setStageIndex] = useState(0);
    const [results, setResults] = useState<MediaResult[]>([]);
    const [savedMediaPageInfo, setSavedMediaPageInfo] = useState<SavedMediaPageInfo>({
        total: null,
        offset: 0,
        limit: 24,
        hasMore: false,
    });
    const [currentResultId, setCurrentResultId] = useState<string | null>(null);
    const [brokenAssetIds, setBrokenAssetIds] = useState<string[]>([]);
    const [loadedAssetIds, setLoadedAssetIds] = useState<string[]>([]);
    const [mediaContext, setMediaContext] = useState<MediaContextState | null>(null);
    const [mediaContextLoading, setMediaContextLoading] = useState(false);
    const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([]);
    const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
    const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
    const [threadsHydrated, setThreadsHydrated] = useState(false);
    const [liveKnowledgeReferences, setLiveKnowledgeReferences] = useState<MediaKnowledgeReference[]>([]);
    const [suggestedPrompt, setSuggestedPrompt] = useState("");
    const [interactionMode, setInteractionMode] = useState<MediaInteractionMode>("auto");
    const [usageState, setUsageState] = useState<GeminiUsageState | null>(null);
    const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const messageListRef = useRef<HTMLDivElement | null>(null);
    const galleryScrollRef = useRef<HTMLDivElement | null>(null);
    const composerPanelRef = useRef<HTMLDivElement | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);
    const hasAlignedInitialComposerViewRef = useRef(false);
    const pendingPreviewFocusIdRef = useRef<string | null>(null);
    const hasAutoExpandedRef = useRef(false);

    const selectedMode = useMemo(() => getModeMeta(mode), [mode]);
    const SelectedModeIcon = selectedMode.icon;
    const needsReference = mode === "image_from_reference" || mode === "video_from_reference";
    const isGenerateOnly = interactionMode === "generate";
    const activeStages = activeAction ? ACTION_STAGES[activeAction] : [];
    const activeStage = activeStages[stageIndex] || null;
    const brokenAssetIdSet = useMemo(() => new Set(brokenAssetIds), [brokenAssetIds]);
    const loadedAssetIdSet = useMemo(() => new Set(loadedAssetIds), [loadedAssetIds]);
    const primaryResult = useMemo(() => {
        if (currentResultId) {
            return results.find((item) => item.id === currentResultId) || results[0] || null;
        }
        return results[0] || null;
    }, [currentResultId, results]);
    const visibleKnowledgeReferences = liveKnowledgeReferences.length
        ? liveKnowledgeReferences
        : mediaContext?.knowledgeReferences || [];
    const activeThread = useMemo(
        () => chatThreads.find((thread) => thread.id === activeThreadId) || null,
        [activeThreadId, chatThreads]
    );
    const routedPrompt = useMemo(
        () =>
            classifyMediaPromptRoute({
                prompt: composer,
                currentMode: mode,
                hasReferenceFile: Boolean(referenceFile),
                hasVisualAttachments: attachmentFiles.length > 0,
            }),
        [attachmentFiles.length, composer, mode, referenceFile]
    );
    const effectiveAction = interactionMode === "auto"
        ? routedPrompt.action
        : interactionMode === "chat"
            ? "chat"
            : "generate";
    const effectiveMode = interactionMode === "auto"
        ? routedPrompt.action === "generate"
            ? routedPrompt.mode
            : "text_to_image"
        : mode;
    const effectiveModeMeta = useMemo(() => getModeMeta(effectiveMode), [effectiveMode]);
    const EffectiveModeIcon = effectiveModeMeta.icon;
    const displayedMode: MediaMode = interactionMode === "auto" && !composer.trim() ? "text_to_image" : effectiveMode;
    const displayedModeMeta = useMemo(() => getModeMeta(displayedMode), [displayedMode]);
    const DisplayedModeIcon = displayedModeMeta.icon;
    const composerPlaceholder = useMemo(() => {
        if (interactionMode === "auto") {
            return "Describe a visual or ask about institute data...";
        }
        if (interactionMode === "chat") {
            return "Ask Copilot...";
        }
        switch (effectiveMode) {
            case "text_to_image":
                return "Describe the image...";
            case "text_to_video":
                return "Describe the video...";
            case "image_from_reference":
                return "Describe the transformation...";
            case "video_from_reference":
                return "Describe the motion output...";
        }
    }, [effectiveMode, interactionMode]);
    const hasVisualAttachments = attachmentFiles.length > 0;
    const conversationTurns = useMemo(
        () => buildConversationTurns(assistantMessages),
        [assistantMessages]
    );
    const knowledgeSourceBreakdown = useMemo(() => {
        const sourceCounts = mediaContext?.indexSummary?.sourceCounts || {};
        return [
            { label: "Libraries", value: Number(sourceCounts.BOOK || mediaContext?.availableBookCount || 0) },
            { label: "Documents", value: Number(sourceCounts.DOCUMENT || mediaContext?.availableDocumentCount || 0) },
            { label: "Members", value: Number(sourceCounts.MEMBER || mediaContext?.availableMemberCount || 0) },
            { label: "Students", value: Number(sourceCounts.STUDENT || mediaContext?.availableStudentCount || 0) },
            { label: "Media", value: Number(sourceCounts.GENERATED_MEDIA || mediaContext?.availableGeneratedMediaCount || 0) },
            { label: "Schedules", value: Number(sourceCounts.MEDIA_SCHEDULE || mediaContext?.availableScheduleCount || 0) },
            { label: "Whiteboards", value: Number(sourceCounts.WHITEBOARD || mediaContext?.availableWhiteboardCount || 0) },
        ].filter((item) => item.value > 0);
    }, [mediaContext]);
    const quotaBlocked = Boolean(
        usageState?.blocked &&
        usageState?.blockedUntil &&
        new Date(usageState.blockedUntil).getTime() > Date.now()
    );
    const sidebarThreads = useMemo(
        () =>
            chatThreads
                .slice()
                .sort(
                    (left, right) =>
                        new Date(right.updatedAt).getTime() -
                        new Date(left.updatedAt).getTime()
                ),
        [chatThreads]
    );

    const handleAttachmentSelect = (files: FileList | null) => {
        if (!files?.length) return;
        setAttachmentFiles((current) => {
            const next = [...current];
            for (const file of Array.from(files)) {
                if (!file.type.startsWith("image/")) continue;
                const duplicate = next.some(
                    (item) =>
                        item.name === file.name &&
                        item.size === file.size &&
                        item.lastModified === file.lastModified
                );
                if (!duplicate) {
                    next.push(file);
                }
                if (next.length >= 6) break;
            }
            return next.slice(0, 6);
        });
    };

    const removeAttachment = (index: number) => {
        setAttachmentFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
    };

    useEffect(() => {
        if (typeof window === "undefined") return;
        const rawThreads = window.localStorage.getItem(ASSISTANT_THREADS_STORAGE_KEY);
        const rawActiveThread = window.localStorage.getItem(ASSISTANT_ACTIVE_THREAD_STORAGE_KEY);
        const rawSidebarCollapsed = window.localStorage.getItem(
            MEDIA_SIDEBAR_COLLAPSED_STORAGE_KEY
        );

        try {
            const parsedThreads = normalizeChatThreads(rawThreads ? JSON.parse(rawThreads) : []);
            if (parsedThreads.length > 0) {
                setChatThreads(parsedThreads);
                const initialThread =
                    parsedThreads.find((thread) => thread.id === rawActiveThread) || parsedThreads[0];
                setActiveThreadId(initialThread.id);
                setAssistantMessages(initialThread.messages);
            }
            setIsSidebarCollapsed(rawSidebarCollapsed === "1");
        } catch {
            window.localStorage.removeItem(ASSISTANT_THREADS_STORAGE_KEY);
            window.localStorage.removeItem(ASSISTANT_ACTIVE_THREAD_STORAGE_KEY);
        } finally {
            setThreadsHydrated(true);
        }
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") return;
        window.localStorage.setItem(
            MEDIA_SIDEBAR_COLLAPSED_STORAGE_KEY,
            isSidebarCollapsed ? "1" : "0"
        );
    }, [isSidebarCollapsed]);

    useEffect(() => {
        if (!threadsHydrated || !activeThreadId) return;
        setChatThreads((current) => {
            const hasActive = current.some((thread) => thread.id === activeThreadId);
            if (!hasActive) return current;

            return current.map((thread) =>
                thread.id === activeThreadId
                    ? {
                          ...thread,
                          title: buildThreadTitle(assistantMessages),
                          updatedAt: new Date().toISOString(),
                          messages: assistantMessages,
                      }
                    : thread
            );
        });
    }, [assistantMessages, activeThreadId, threadsHydrated]);

    useEffect(() => {
        if (typeof window === "undefined" || !threadsHydrated) return;
        if (!chatThreads.length) return;
        window.localStorage.setItem(
            ASSISTANT_THREADS_STORAGE_KEY,
            JSON.stringify(chatThreads)
        );
        if (activeThreadId) {
            window.localStorage.setItem(ASSISTANT_ACTIVE_THREAD_STORAGE_KEY, activeThreadId);
        }
    }, [chatThreads, activeThreadId, threadsHydrated]);

    useEffect(() => {
        if (!loading || !activeAction) {
            setStageIndex(0);
            return;
        }

        const stages = ACTION_STAGES[activeAction];
        const timer = window.setInterval(() => {
            setStageIndex((current) => (current + 1) % stages.length);
        }, 1700);

        return () => window.clearInterval(timer);
    }, [activeAction, loading]);

    useEffect(() => {
        if (!threadsHydrated || chatThreads.length > 0) return;

        const thread = buildNewThread(mediaContext?.organizationName);
        setChatThreads([thread]);
        setActiveThreadId(thread.id);
        setAssistantMessages(thread.messages);
    }, [chatThreads.length, mediaContext?.organizationName, threadsHydrated]);

    useEffect(() => {
        const element = messageListRef.current;
        if (!element) return;
        element.scrollTop = element.scrollHeight;
    }, [assistantMessages, activeStage?.label, loading]);

    useEffect(() => {
        if (isContextExpanded || typeof window === "undefined") return;

        const behavior = hasAlignedInitialComposerViewRef.current ? "smooth" : "auto";
        hasAlignedInitialComposerViewRef.current = true;

        const frame = window.requestAnimationFrame(() => {
            composerPanelRef.current?.scrollIntoView({
                behavior,
                block: "nearest",
            });
        });

        return () => window.cancelAnimationFrame(frame);
    }, [isContextExpanded]);

    const openThread = (threadId: string) => {
        const thread = chatThreads.find((item) => item.id === threadId);
        if (!thread) return;
        setActiveThreadId(thread.id);
        setAssistantMessages(thread.messages);
        setInteractionMode("auto");
        setReferenceFile(null);
        setAttachmentFiles([]);
        setLiveKnowledgeReferences([]);
        setSuggestedPrompt("");
        setIsContextExpanded(false);
    };

    const handleCreateThread = () => {
        const nextThread = buildNewThread(mediaContext?.organizationName);
        setChatThreads((current) => [nextThread, ...current]);
        setActiveThreadId(nextThread.id);
        setAssistantMessages(nextThread.messages);
        setMode("text_to_image");
        setInteractionMode("auto");
        setComposer("");
        setReferenceFile(null);
        setAttachmentFiles([]);
        setLiveKnowledgeReferences([]);
        setSuggestedPrompt("");
        setIsContextExpanded(false);
    };

    const selectResult = (resultId: string, options?: { scrollToPreview?: boolean }) => {
        if (options?.scrollToPreview) {
            pendingPreviewFocusIdRef.current = resultId;
        }
        setCurrentResultId(resultId);
    };

    const clearBrokenAsset = (assetId: string) => {
        setBrokenAssetIds((current) => current.filter((id) => id !== assetId));
    };

    const markAssetBroken = (assetId: string) => {
        setBrokenAssetIds((current) => (current.includes(assetId) ? current : [...current, assetId]));
    };

    const markAssetLoaded = (assetId: string) => {
        setLoadedAssetIds((current) => (current.includes(assetId) ? current : [...current, assetId]));
    };

    const loadSavedMediaPage = async (options?: { offset?: number; append?: boolean }) => {
        const offset = Math.max(0, Number(options?.offset || 0));
        const append = Boolean(options?.append);

        if (append) {
            setLoadingMoreHistory(true);
        }

        try {
            const response = await fetch(
                `/api/content-studio/media-generate?historyOnly=1&limit=24&offset=${offset}`,
                {
                    cache: "no-store",
                }
            );
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Saved history could not be loaded.");
            }

            const nextItems = filterPreviewableMediaResults(
                Array.isArray(data.savedMedia) ? (data.savedMedia as MediaResult[]) : []
            );
            setResults((current) => {
                if (!append) return nextItems;
                const seen = new Set(current.map((item) => item.id));
                return [...current, ...nextItems.filter((item) => !seen.has(item.id))];
            });
            setSavedMediaPageInfo({
                total:
                    typeof data.savedMediaPageInfo?.total === "number"
                        ? data.savedMediaPageInfo.total
                        : null,
                offset: Number(data.savedMediaPageInfo?.offset || offset),
                limit: Number(data.savedMediaPageInfo?.limit || 24),
                hasMore: Boolean(data.savedMediaPageInfo?.hasMore),
            });
            setCurrentResultId((current) => current || nextItems[0]?.id || null);
        } finally {
            if (append) {
                setLoadingMoreHistory(false);
            }
        }
    };

    const loadMediaContext = async () => {
        setMediaContextLoading(true);
        try {
            const response = await fetch("/api/content-studio/media-generate", {
                cache: "no-store",
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to load media context.");
            }

            const nextContext: MediaContextState = {
                organizationLogoUrl: data.organizationLogoUrl || null,
                organizationName: data.organizationName || null,
                organizationSummary: data.organizationSummary || "",
                organizationContextApplied: Boolean(data.organizationContextApplied),
                availableBookCount: Number(data.availableBookCount || 0),
                availableDocumentCount: Number(data.availableDocumentCount || 0),
                availableMemberCount: Number(data.availableMemberCount || 0),
                availableStudentCount: Number(data.availableStudentCount || 0),
                availableGeneratedMediaCount: Number(data.availableGeneratedMediaCount || 0),
                availableScheduleCount: Number(data.availableScheduleCount || 0),
                availableWhiteboardCount: Number(data.availableWhiteboardCount || 0),
                totalIndexedItems: Number(data.totalIndexedItems || 0),
                knowledgeReferences: Array.isArray(data.knowledgeReferences) ? data.knowledgeReferences : [],
                indexSummary: data.indexSummary || null,
            };

            setMediaContext(nextContext);
            const nextSavedMedia = filterPreviewableMediaResults(
                Array.isArray(data.savedMedia) ? data.savedMedia : []
            );
            setResults(nextSavedMedia);
            setSavedMediaPageInfo({
                total:
                    typeof data.savedMediaPageInfo?.total === "number"
                        ? data.savedMediaPageInfo.total
                        : null,
                offset: Number(data.savedMediaPageInfo?.offset || 0),
                limit: Number(data.savedMediaPageInfo?.limit || 24),
                hasMore: Boolean(data.savedMediaPageInfo?.hasMore),
            });
            setBrokenAssetIds([]);
            setLoadedAssetIds([]);
            setUsageState(data.usage || null);
            setCurrentResultId((current) => current || nextSavedMedia[0]?.id || null);
            if (Array.isArray(data.warnings) && data.warnings.length) {
                toast((data.warnings as string[]).join(" "), { icon: "⚠️" });
            }
        } catch (error: any) {
            console.error(error);
            setMediaContext(null);
            toast.error(error.message || "Failed to load media context.");
        } finally {
            setMediaContextLoading(false);
        }
    };

    useEffect(() => {
        if (!hasAccess) return;
        void loadMediaContext();
    }, [hasAccess]);

    // A returning visit can already have a real conversation (restored from
    // localStorage) or generated media (loaded from the server) behind the
    // minimized composer. Once both have settled, jump straight past the
    // "new session" welcome screen instead of making the user re-open it.
    useEffect(() => {
        if (hasAutoExpandedRef.current) return;
        if (!threadsHydrated || mediaContextLoading) return;
        hasAutoExpandedRef.current = true;
        if (assistantMessages.length > 1 || results.length > 0) {
            setIsExpanded(true);
        }
    }, [threadsHydrated, mediaContextLoading, assistantMessages.length, results.length]);

    useEffect(() => {
        const element = galleryScrollRef.current;
        if (!element) return;

        const handleScroll = () => {
            if (loadingMoreHistory || !savedMediaPageInfo.hasMore) return;
            if (element.scrollTop + element.clientHeight < element.scrollHeight - 320) return;
            void loadSavedMediaPage({
                offset: results.length,
                append: true,
            }).catch((error) => {
                console.error(error);
                toast.error(
                    error instanceof Error ? error.message : "Older media history could not be loaded."
                );
            });
        };

        element.addEventListener("scroll", handleScroll, { passive: true });
        return () => element.removeEventListener("scroll", handleScroll);
    }, [loadingMoreHistory, results.length, savedMediaPageInfo.hasMore]);

    useEffect(() => {
        if (!primaryResult?.id) return;
        if (pendingPreviewFocusIdRef.current !== primaryResult.id) return;

        const frame = window.requestAnimationFrame(() => {
            galleryScrollRef.current?.scrollTo({
                top: 0,
                behavior: "smooth",
            });
            pendingPreviewFocusIdRef.current = null;
        });

        return () => window.cancelAnimationFrame(frame);
    }, [primaryResult?.id]);

    const handleAskAssistant = async (messageOverride?: string) => {
        const message = String(messageOverride ?? composer).trim();
        if (!message) {
            toast.error("Ask something or paste a creative brief first.");
            return;
        }
        if (quotaBlocked) {
            toast.error(
                usageState?.blockedUntil
                    ? `Gemini cooldown active till ${formatDateTime(usageState.blockedUntil)}.`
                    : "Gemini cooldown is active right now."
            );
            return;
        }

        setComposer("");
        setIsContextExpanded(false);

        const userMessage: AssistantMessage = {
            id: createId(),
            role: "user",
            kind: "chat",
            createdAt: new Date().toISOString(),
            content: message,
        };

        setAssistantMessages((prev) => [...prev, userMessage]);
        setLoading(true);
        setActiveAction("assistant");
        setSuggestedPrompt("");
        
        abortControllerRef.current = new AbortController();

        try {
            const response = await fetch("/api/content-studio/media-assistant", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                signal: abortControllerRef.current.signal,
                body: JSON.stringify({
                    mode: effectiveMode,
                    message,
                    conversation: assistantMessages
                        .slice(-8)
                        .map((entry) => ({ role: entry.role, content: entry.content })),
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setUsageState(data.usage || null);
                throw new Error(data.error || "Failed to talk to the media assistant.");
            }
            setUsageState(data.usage || null);

            const assistantMessage: AssistantMessage = {
                id: createId(),
                role: "assistant",
                kind: "chat",
                createdAt: new Date().toISOString(),
                content: String(data.reply || ""),
                knowledgeReferences: Array.isArray(data.knowledgeReferences) ? data.knowledgeReferences : [],
                suggestedPrompt: String(data.suggestedPrompt || ""),
                answerMode: data.answerMode === "clarify" ? "clarify" : "answer",
                clarificationQuestions: Array.isArray(data.clarificationQuestions)
                    ? data.clarificationQuestions
                          .map((item: unknown) => String(item || "").trim())
                          .filter(Boolean)
                    : [],
                sections: Array.isArray(data.sections)
                    ? data.sections
                          .map((section: any) => ({
                              title: String(section?.title || "").trim(),
                              body: String(section?.body || "").trim(),
                              tone: section?.tone,
                          }))
                          .filter((section: AssistantSection) => section.title && section.body)
                    : [],
            };

            setAssistantMessages((prev) => [...prev, assistantMessage]);
            setLiveKnowledgeReferences(assistantMessage.knowledgeReferences || []);
            setSuggestedPrompt(assistantMessage.suggestedPrompt || "");
            setMediaContext((current) =>
                current
                    ? {
                          ...current,
                          availableBookCount: Number(data.availableBookCount || current.availableBookCount || 0),
                          availableDocumentCount: Number(data.availableDocumentCount || current.availableDocumentCount || 0),
                          availableMemberCount: Number(data.availableMemberCount || current.availableMemberCount || 0),
                          availableStudentCount: Number(data.availableStudentCount || current.availableStudentCount || 0),
                          availableGeneratedMediaCount: Number(
                              data.availableGeneratedMediaCount || current.availableGeneratedMediaCount || 0
                          ),
                          availableScheduleCount: Number(data.availableScheduleCount || current.availableScheduleCount || 0),
                          availableWhiteboardCount: Number(data.availableWhiteboardCount || current.availableWhiteboardCount || 0),
                          totalIndexedItems: Number(data.totalIndexedItems || current.totalIndexedItems || 0),
                          indexSummary: data.indexSummary || current.indexSummary || null,
                      }
                    : current
            );
            setComposer("");
        } catch (error: any) {
            if (error.name === "AbortError") {
                toast.success("Chat stopped.");
                return;
            }
            console.error(error);
            toast.error(error.message || "Failed to talk to the media assistant.");
            setAssistantMessages((prev) => [
                ...prev,
                {
                    id: createId(),
                    role: "assistant",
                    kind: "chat",
                    createdAt: new Date().toISOString(),
                    content: error.message || "I could not answer that right now. Please try again.",
                },
            ]);
        } finally {
            setLoading(false);
            setActiveAction(null);
        }
    };

    const handleGenerate = async (options?: {
        modeOverride?: MediaMode;
        promptOverride?: string;
    }) => {
        const prompt = String(options?.promptOverride ?? composer).trim();
        const nextMode = options?.modeOverride ?? effectiveMode;
        const nextNeedsReference =
            nextMode === "image_from_reference" || nextMode === "video_from_reference";
        if (!prompt) {
            toast.error("Generation brief is required.");
            return;
        }
        if (nextNeedsReference && !referenceFile) {
            toast.error("Reference file is required for this mode.");
            return;
        }
        if (quotaBlocked) {
            toast.error(
                usageState?.blockedUntil
                    ? `Gemini cooldown active till ${formatDateTime(usageState.blockedUntil)}.`
                    : "Gemini cooldown is active right now."
            );
            return;
        }

        setComposer("");
        setIsContextExpanded(false);

        const userMessage: AssistantMessage = {
            id: createId(),
            role: "user",
            kind: "generation",
            createdAt: new Date().toISOString(),
            content: prompt,
        };

        setAssistantMessages((prev) => [...prev, userMessage]);
        setLoading(true);
        setActiveAction("generation");
        
        abortControllerRef.current = new AbortController();

        try {
            const formData = new FormData();
            formData.append("mode", nextMode);
            formData.append("prompt", prompt);
            formData.append("durationSec", String(durationSec));
            formData.append("imageModel", imageModel);
            if (referenceFile) {
                formData.append("referenceFile", referenceFile);
                formData.append("referenceName", referenceFile.name);
            }
            attachmentFiles.forEach((file) => {
                formData.append("attachmentFiles", file);
            });

            const response = await fetch("/api/content-studio/media-generate", {
                method: "POST",
                signal: abortControllerRef.current.signal,
                body: formData,
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setUsageState(data.usage || null);
                throw new Error(data.error || "Generation failed");
            }
            setUsageState(data.usage || null);
            const resolvedMode = String(data.mode || nextMode) as MediaMode;

            const next: MediaResult = {
                id: String(data.id || createId()),
                mode: resolvedMode,
                status: data.status,
                type: data.type,
                prompt: data.prompt,
                effectivePrompt: data.effectivePrompt,
                style: data.style,
                aspectRatio: data.aspectRatio,
                durationSec: data.durationSec,
                referenceName: data.referenceName,
                organizationLogoUrl: data.organizationLogoUrl || null,
                organizationName: data.organizationName,
                organizationSummary: data.organizationSummary,
                institutionContextApplied: Boolean(data.institutionContextApplied),
                knowledgeReferences: Array.isArray(data.knowledgeReferences) ? data.knowledgeReferences : [],
                assetUrl: data.assetUrl,
                storyboard: Array.isArray(data.storyboard) ? data.storyboard : [],
                note: data.note,
                createdAt: data.createdAt || new Date().toISOString(),
                imageModel: data.imageModel,
                imageModelLabel: data.imageModelLabel,
            };

            if (isPreviewableMediaResult(next)) {
                setResults((prev) => [next, ...prev.filter((item) => item.id !== next.id)]);
                clearBrokenAsset(next.id);
                selectResult(next.id, { scrollToPreview: true });
            } else {
                setCurrentResultId((current) =>
                    current && results.some((item) => item.id === current) ? current : null
                );
            }
            if (mode !== resolvedMode) {
                setMode(resolvedMode);
            }
            setLiveKnowledgeReferences(next.knowledgeReferences || []);
            setAttachmentFiles([]);
            setReferenceFile(null);
            setMediaContext((current) =>
                current
                    ? {
                          ...current,
                          availableBookCount: Number(data.availableBookCount || current.availableBookCount || 0),
                          availableDocumentCount: Number(data.availableDocumentCount || current.availableDocumentCount || 0),
                          availableMemberCount: Number(data.availableMemberCount || current.availableMemberCount || 0),
                          availableStudentCount: Number(data.availableStudentCount || current.availableStudentCount || 0),
                          availableGeneratedMediaCount: Number(
                              data.availableGeneratedMediaCount || current.availableGeneratedMediaCount || 0
                          ),
                          availableScheduleCount: Number(data.availableScheduleCount || current.availableScheduleCount || 0),
                          availableWhiteboardCount: Number(data.availableWhiteboardCount || current.availableWhiteboardCount || 0),
                          totalIndexedItems: Number(data.totalIndexedItems || current.totalIndexedItems || 0),
                          indexSummary: data.indexSummary || current.indexSummary || null,
                      }
                    : current
            );
            setAssistantMessages((prev) => [
                ...prev,
                {
                    id: createId(),
                    role: "assistant",
                    kind: "generation",
                    createdAt: new Date().toISOString(),
                    linkedResultId: next.id,
                    content:
                        next.type === "video"
                            ? "Video generated and saved."
                            : next.type === "image"
                                ? "Image generated and saved."
                                : "Video plan saved.",
                    knowledgeReferences: next.knowledgeReferences,
                },
            ]);
            setComposer("");
            toast.success(
                next.type === "image"
                    ? "Image generated and saved"
                    : next.type === "video"
                        ? "Video generated and saved"
                        : "Video plan saved"
            );
        } catch (error: any) {
            if (error.name === "AbortError") {
                toast.success("Generation stopped.");
                return;
            }
            console.error(error);
            toast.error(error.message || "Something went wrong.");
            setAssistantMessages((prev) => [
                ...prev,
                {
                    id: createId(),
                    role: "assistant",
                    kind: "generation",
                    createdAt: new Date().toISOString(),
                    content: error.message || "Generation failed. Please look at the logs or try again.",
                },
            ]);
        } finally {
            setLoading(false);
            setActiveAction(null);
        }
    };

    const handleSubmitComposer = async () => {
        const prompt = composer.trim();
        if (!prompt) {
            toast.error("Write a prompt or ask a question first.");
            return;
        }

        setIsExpanded(true);

        if (interactionMode === "chat") {
            await handleAskAssistant(prompt);
            return;
        }

        if (interactionMode === "generate") {
            await handleGenerate({
                promptOverride: prompt,
                modeOverride: mode,
            });
            return;
        }

        if (routedPrompt.action === "generate") {
            if (mode !== routedPrompt.mode) {
                setMode(routedPrompt.mode);
            }
            await handleGenerate({
                promptOverride: prompt,
                modeOverride: routedPrompt.mode,
            });
            return;
        }

        await handleAskAssistant(prompt);
    };

    const workspaceStatusTitle = quotaBlocked
        ? "Cooldown active"
        : loading
            ? activeStage?.label || "Working"
            : "Ready to generate";
    const activeLaneTitle = activeThread?.title || "Fresh creative lane";
    const activeLaneDetail = needsReference
        ? referenceFile
            ? "Reference attached and ready."
            : "Attach a reference before generating."
        : selectedMode.hint;
    const usageSummary = usageState
        ? `Daily ${usageState.usagePercent}% · Hour ${usageState.hourlyPercent}%`
        : "Loading usage telemetry";
    const totalIndexedItems =
        mediaContext?.totalIndexedItems || mediaContext?.indexSummary?.totalIndexedItems || 0;

    if (!hasAccess) {
        return (
            <PageShell width="workspace" className="py-6">
                <EmptyState
                    icon={Sparkles}
                    title="Media Studio Access Required"
                    description="Ask your workspace admin to grant media-studio access to generate visuals and campaign media."
                    size="lg"
                />
            </PageShell>
        );
    }


    return (
        <div className="media-studio-root relative flex h-[calc(100dvh-68px)] w-full overflow-hidden">
            {publishConfig && <SocialPublishModal config={publishConfig} onClose={() => setPublishConfig(null)} />}

            {/* ─── MINIMIZED: centred composer ─── */}
            <div className={`absolute inset-0 flex flex-col transition-all duration-500 ease-in-out ${isExpanded ? "pointer-events-none scale-[0.97] opacity-0" : "scale-100 opacity-100"}`}>
                <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_60%_0%,rgba(186,230,255,0.28)_0%,transparent_65%),radial-gradient(ellipse_at_20%_100%,rgba(196,181,253,0.18)_0%,transparent_60%),linear-gradient(180deg,#f8fbff,#ffffff)] px-4">
                    {/* Ambient glow orbs */}
                    <div className="pointer-events-none absolute left-[15%] top-[18%] h-80 w-80 rounded-full bg-marigold-200/20 blur-3xl" />
                    <div className="pointer-events-none absolute right-[12%] bottom-[20%] h-72 w-72 rounded-full bg-violet-200/15 blur-3xl" />

                    {/* Institute badge */}
                    <div className="mb-10 flex flex-col items-center gap-4">
                        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[22px] border border-marigold-100 bg-white shadow-[0_8px_32px_-12px_rgba(193,134,31,0.3)]">
                            {mediaContext?.organizationLogoUrl ? (
                                <img src={mediaContext.organizationLogoUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <Sparkles className="h-7 w-7 text-marigold-500" />
                            )}
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-marigold-600">Institute Suite · Creative</p>
                            <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900">
                                {mediaContext?.organizationName ? `${mediaContext.organizationName} — Media Studio` : "Media Studio"}
                            </h1>
                            <p className="mt-1.5 text-sm text-slate-500">Generate images and videos from a single creative desk.</p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                            {mediaContext?.organizationContextApplied ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Institute context ready
                                </span>
                            ) : null}
                            {usageState ? (
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm">
                                    Daily {usageState.usagePercent}% · Hour {usageState.hourlyPercent}%
                                </span>
                            ) : null}
                            {mediaContext?.totalIndexedItems ? (
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm">
                                    {mediaContext.totalIndexedItems} items indexed
                                </span>
                            ) : null}
                        </div>
                    </div>

                    {/* Composer card */}
                    <div className="w-full max-w-2xl">
                        <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-[0_24px_80px_-32px_rgba(15,23,42,0.18),0_0_0_1px_rgba(226,232,240,0.5)]">
                            <textarea
                                value={composer}
                                onChange={(e) => setComposer(e.target.value)}
                                onFocus={() => setIsContextExpanded(false)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        if (composer.trim()) void handleSubmitComposer();
                                    }
                                }}
                                className="min-h-[96px] w-full resize-none border-0 bg-transparent px-6 pt-6 pb-3 text-[15px] leading-relaxed text-slate-950 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                                placeholder={composerPlaceholder}
                            />
                            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative">
                                        <select
                                            value={interactionMode === "auto" ? displayedMode : mode}
                                            onChange={(e) => {
                                                setMode(e.target.value as MediaMode);
                                                setInteractionMode("generate");
                                            }}
                                            className="h-9 appearance-none rounded-2xl border border-slate-200 bg-slate-50 pl-8 pr-7 text-[11px] font-semibold text-slate-700 outline-none focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100 cursor-pointer"
                                        >
                                            {MODE_META.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                                        </select>
                                        <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500">
                                            <Wand2 className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                                            <ChevronDown className="h-3 w-3" />
                                        </div>
                                    </div>
                                    {[
                                        { id: "auto", label: "Auto" },
                                        { id: "generate", label: "Create" },
                                        { id: "chat", label: "Ask AI" },
                                    ].map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => setInteractionMode(item.id as MediaInteractionMode)}
                                            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition border ${
                                                interactionMode === item.id
                                                    ? "border-marigold-200 bg-marigold-50 text-marigold-700"
                                                    : "border-transparent text-slate-500 hover:text-slate-700"
                                            }`}
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void handleSubmitComposer()}
                                    disabled={!composer.trim() || quotaBlocked}
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-slate-800 disabled:opacity-35"
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {/* Quick suggestion chips */}
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                            {[
                                "Create an admission poster",
                                "Design a social media post",
                                "Make a promotional banner",
                                "Ask about institute data",
                            ].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setComposer(s)}
                                    className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur-sm transition hover:border-marigold-200 hover:bg-white hover:text-marigold-700"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>

                        {/* Nav links */}
                        <div className="mt-6 flex justify-center gap-3">
                            <Link href="/content-studio" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:border-marigold-200 hover:text-marigold-700">
                                Tool Hub
                            </Link>
                            <Link href="/content-studio/media/scheduler" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:border-marigold-200 hover:text-marigold-700">
                                Scheduler
                            </Link>
                            <Link href="/content-studio/media/gallery" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:border-marigold-200 hover:text-marigold-700">
                                Gallery <ArrowUpRight className="h-3 w-3" />
                            </Link>
                            {chatThreads.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setIsExpanded(true)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-marigold-200 bg-marigold-50 px-3 py-1.5 text-[11px] font-semibold text-marigold-700 shadow-sm transition hover:bg-marigold-100"
                                >
                                    <History className="h-3 w-3" /> {chatThreads.length} saved chats
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ─── EXPANDED: full 3-panel layout ─── */}
            <div className={`absolute inset-0 flex flex-col transition-all duration-500 ease-in-out ${isExpanded ? "scale-100 opacity-100" : "pointer-events-none scale-[1.015] opacity-0"}`}>
                <PageShell width="editor" className="media-studio-page flex min-h-0 flex-1 flex-col py-3">
                    <section className="media-studio-hero workspace-strip-compact mb-3 rounded-[28px] border border-marigold-100/80 px-4 shadow-[0_24px_60px_-44px_rgba(193,134,31,0.38)]">
                        <div className="workspace-compact-bar">
                            <div className="workspace-compact-primary">
                                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-[18px] border border-marigold-100 bg-white shadow-sm">
                                    {mediaContext?.organizationLogoUrl ? (
                                        <img src={mediaContext.organizationLogoUrl} alt={mediaContext.organizationName || "Institute logo"} className="h-full w-full object-cover" />
                                    ) : (
                                        <Building2 className="h-5 w-5 text-marigold-500" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="workspace-compact-heading">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-marigold-700">Institute Suite · Creative</p>
                                            <h1 className="workspace-compact-title mt-1">Media Studio</h1>
                                        </div>
                                        <div className="workspace-compact-statuses">
                                            <Link href="/content-studio" className="workspace-review-mini-btn inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">Tool Hub</Link>
                                            <Link href="/content-studio/media/scheduler" className="workspace-review-mini-btn inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">Scheduler</Link>
                                            <Link href="/content-studio/media/gallery" className="workspace-review-mini-btn inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">Gallery <ArrowUpRight className="h-3.5 w-3.5" /></Link>
                                        </div>
                                    </div>
                                    <p className="workspace-compact-subtitle max-w-4xl">Generate images and videos from a single creative desk.</p>
                                </div>
                            </div>
                            <div className="workspace-compact-metrics justify-start xl:justify-end">
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm">{workspaceStatusTitle}</span>
                                <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm">{usageSummary}</span>
                                <button type="button" onClick={() => setIsContextExpanded((c) => !c)} className="workspace-review-mini-btn rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-marigold-200 hover:bg-marigold-50 hover:text-marigold-700">
                                    {isContextExpanded ? "Hide context" : "Show context"}
                                </button>
                            </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold shadow-sm ${interactionMode === "auto" ? displayedModeMeta.toneClass : selectedMode.toneClass}`}>
                                {interactionMode === "auto" ? <DisplayedModeIcon className="h-3.5 w-3.5" /> : <SelectedModeIcon className="h-3.5 w-3.5" />}
                                {interactionMode === "auto" ? displayedModeMeta.label : selectedMode.label}
                            </span>
                            <span className="max-w-[320px] truncate rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm">Lane: {activeLaneTitle}</span>
                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm">{chatThreads.length} saved chats</span>
                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm">{results.length} loaded outputs</span>
                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm">{totalIndexedItems} indexed items</span>
                            {mediaContext?.organizationContextApplied ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700 shadow-sm">Institute context ready</span>
                            ) : null}
                        </div>
                    </section>

                    {isContextExpanded ? (
                        <section className="mb-3 rounded-[24px] border border-slate-200/80 bg-white/92 p-3 shadow-[0_18px_50px_-40px_rgba(15,23,42,0.24)]">
                            <div className="grid gap-3 xl:grid-cols-[minmax(0,1.15fr)_0.85fr_auto]">
                                <div className="rounded-[20px] border border-slate-200 bg-slate-50/80 p-3.5">
                                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                        <BrainCircuit className="h-3.5 w-3.5 text-marigold-500" /> Retrieval Snapshot
                                    </div>
                                    <p className="mt-2 text-sm font-semibold text-slate-900">{summarizeKnowledgeRefs(visibleKnowledgeReferences)}</p>
                                    <p className="mt-1 text-[12px] leading-relaxed text-slate-500">Deeper knowledge pulled only when the prompt needs it.</p>
                                    {knowledgeSourceBreakdown.length ? (
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {knowledgeSourceBreakdown.map((item) => (
                                                <span key={item.label} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600">
                                                    {item.label} · {item.value}
                                                </span>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                                <div className="rounded-[20px] border border-slate-200 bg-slate-50/80 p-3.5">
                                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Request Health
                                    </div>
                                    <p className="mt-2 text-sm font-semibold text-slate-900">
                                        {usageState?.warnings?.[0] || (mediaContext?.indexSummary?.lastSyncedAt ? `Last sync ${formatDateTime(mediaContext.indexSummary.lastSyncedAt)}` : "No current warnings")}
                                    </p>
                                    <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                                        {usageState ? `Reset ${formatDateTime(usageState.nextResetAt)} · ${usageState.remainingWeightedUsage} remaining` : "Usage appears after the first response."}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-start gap-2 xl:flex-col xl:justify-between">
                                    <button type="button" onClick={handleCreateThread} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-marigold-200 hover:text-marigold-700">
                                        <Plus className="h-3.5 w-3.5" /> New chat
                                    </button>
                                    <button type="button" onClick={() => void loadMediaContext()} disabled={mediaContextLoading} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-marigold-200 hover:text-marigold-700 disabled:cursor-not-allowed disabled:opacity-60">
                                        <RefreshCcw className={`h-3.5 w-3.5 ${mediaContextLoading ? "animate-spin" : ""}`} /> Refresh overview
                                    </button>
                                </div>
                            </div>
                        </section>
                    ) : null}

                    <div className={`media-studio-shell min-h-0 flex-1 overflow-hidden rounded-[34px] border border-marigold-100/80 bg-white/90 shadow-[0_30px_80px_-52px_rgba(15,23,42,0.34)] xl:grid ${isSidebarCollapsed ? "xl:grid-cols-[76px_minmax(560px,1fr)_360px] 2xl:grid-cols-[82px_minmax(640px,1fr)_390px]" : "xl:grid-cols-[260px_minmax(560px,1fr)_360px] 2xl:grid-cols-[280px_minmax(640px,1fr)_390px]"}`}>

                        {/* ── Sidebar ── */}
                        <aside className="media-studio-sidebar hidden min-h-0 border-r border-slate-100 bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_100%)] xl:flex xl:flex-col">
                            <div className={`shrink-0 border-b border-slate-100 ${isSidebarCollapsed ? "px-2.5 py-3" : "px-4 py-4"}`}>
                                <div className={`flex items-center gap-2 ${isSidebarCollapsed ? "flex-col justify-center" : "justify-between"}`}>
                                    {!isSidebarCollapsed && (
                                        <div>
                                            <p className="text-[9px] font-bold uppercase tracking-[0.28em] text-slate-400">Creative Chats</p>
                                            <p className="mt-1 text-sm font-bold text-slate-900">{chatThreads.length} conversation{chatThreads.length === 1 ? "" : "s"}</p>
                                        </div>
                                    )}
                                    <div className={`flex items-center gap-1.5 ${isSidebarCollapsed ? "flex-col" : ""}`}>
                                        <button type="button" onClick={handleCreateThread} title="New chat"
                                            className={`inline-flex items-center justify-center rounded-xl border border-marigold-200 bg-marigold-50 text-marigold-700 transition hover:bg-marigold-100 ${isSidebarCollapsed ? "h-10 w-10" : "gap-1.5 px-3 py-2 text-[11px] font-semibold"}`}>
                                            <Plus className="h-3.5 w-3.5" />
                                            {!isSidebarCollapsed && "New chat"}
                                        </button>
                                        <button type="button" onClick={() => setIsSidebarCollapsed((c) => !c)} title={isSidebarCollapsed ? "Expand" : "Collapse"}
                                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-marigold-200 hover:text-marigold-600">
                                            {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto px-2.5 py-3">
                                <div className="space-y-1">
                                    {sidebarThreads.map((thread) => {
                                        const latestMsg = [...thread.messages].reverse().find((m) => m.role === "user" || m.role === "assistant");
                                        const isActive = thread.id === activeThreadId;
                                        const initial = thread.title.trim().charAt(0).toUpperCase() || "C";
                                        const avatarHue = thread.id.charCodeAt(0) % 6;
                                        const avatarColors = [
                                            "bg-marigold-100 text-marigold-700",
                                            "bg-violet-100 text-violet-700",
                                            "bg-emerald-100 text-emerald-700",
                                            "bg-amber-100 text-amber-700",
                                            "bg-rose-100 text-rose-700",
                                            "bg-marigold-100 text-marigold-700",
                                        ];
                                        const avatarClass = avatarColors[avatarHue];

                                        if (isSidebarCollapsed) {
                                            return (
                                                <button key={thread.id} type="button" onClick={() => openThread(thread.id)} title={thread.title}
                                                    className={`mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-bold transition ${isActive ? "bg-marigold-100 text-marigold-700 shadow-[0_8px_20px_-12px_rgba(193,134,31,0.5)]" : `${avatarClass} opacity-70 hover:opacity-100`}`}>
                                                    {initial}
                                                </button>
                                            );
                                        }

                                        return (
                                            <button key={thread.id} type="button" onClick={() => openThread(thread.id)}
                                                className={`group w-full rounded-[18px] px-3 py-2.5 text-left transition-all ${isActive ? "bg-[linear-gradient(135deg,#fbf3e3,#f8fbff)] shadow-[0_4px_20px_-8px_rgba(193,134,31,0.3)] ring-1 ring-marigold-200/70" : "hover:bg-slate-50"}`}>
                                                <div className="flex items-center gap-3">
                                                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold transition ${isActive ? "bg-marigold-600 text-white shadow-sm" : `${avatarClass}`}`}>
                                                        {initial}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className={`truncate text-[12.5px] font-semibold ${isActive ? "text-marigold-900" : "text-slate-800"}`}>{thread.title}</p>
                                                            <span className="shrink-0 text-[10px] font-medium text-slate-400">{formatDateTime(thread.updatedAt)}</span>
                                                        </div>
                                                        <p className="mt-0.5 line-clamp-1 text-[11px] leading-relaxed text-slate-400">
                                                            {latestMsg?.content || "New conversation"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </aside>

                        {/* ── Chat panel ── */}
                        <div className="media-studio-chat flex min-h-0 min-w-0 flex-col overflow-hidden border-b border-slate-200/70 xl:border-b-0">
                            <div className="media-studio-chat-header border-b border-slate-100 bg-white/95 px-4 py-2 backdrop-blur md:px-5">
                                <div className="flex items-center justify-between gap-2">
                                    {/* Mode switcher */}
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
                                            {[{ id: "auto", label: "Auto" }, { id: "generate", label: "Create" }, { id: "chat", label: "Ask AI" }].map((item) => (
                                                <button key={item.id} type="button" onClick={() => setInteractionMode(item.id as MediaInteractionMode)}
                                                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition ${interactionMode === item.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}>
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold ${displayedModeMeta.toneClass}`}>
                                            <DisplayedModeIcon className="h-3 w-3" /> {displayedModeMeta.label}
                                        </span>
                                        <span className={`hidden rounded-full border px-2 py-1 text-[10px] font-medium sm:inline ${effectiveAction === "generate" ? "border-marigold-200 bg-marigold-50 text-marigold-700" : "border-slate-200 bg-white text-slate-500"}`}>
                                            {interactionMode === "auto" ? routedPrompt.label : interactionMode === "generate" ? "Generate" : "Chat"}
                                        </span>
                                        {(effectiveMode === "image_from_reference" || effectiveMode === "video_from_reference") ? (
                                            <span className={`rounded-full border px-2 py-1 text-[10px] font-medium ${referenceFile ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
                                                {referenceFile ? "Ref ✓" : "Ref needed"}
                                            </span>
                                        ) : null}
                                    </div>
                                    {/* Right actions */}
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        {usageState ? (
                                            <span className="hidden rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-500 md:inline">
                                                {usageState.usagePercent}%·{usageState.hourlyPercent}%
                                            </span>
                                        ) : null}
                                        <button type="button" onClick={handleCreateThread} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-marigold-200 hover:text-marigold-700">+ New</button>
                                        <button type="button" onClick={() => setIsExpanded(false)} title="Minimize"
                                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-marigold-200 hover:bg-marigold-50 hover:text-marigold-600">
                                            <Minus className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                                {/* Lane label */}
                                <p className="mt-0.5 truncate text-[10px] text-slate-400">
                                    {activeThread?.title ? <span className="font-medium text-slate-500">{activeThread.title}</span> : null}
                                    {activeThread?.title ? " · " : ""}
                                    {interactionMode === "auto" ? routedPrompt.reason : interactionMode === "generate" ? "Generation lane" : "Chat lane"}
                                </p>
                            </div>

                            <div ref={messageListRef} className="media-studio-messages min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-6 md:px-6">
                                {!conversationTurns.length ? (
                                    <div className="rounded-[30px] border border-dashed border-marigold-200 bg-[linear-gradient(180deg,#f8fbff,#ffffff)] p-8 text-center shadow-[0_18px_60px_-40px_rgba(193,134,31,0.32)]">
                                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-marigold-100 text-marigold-700 shadow-inner">
                                            <Bot className="h-7 w-7" />
                                        </div>
                                        <h3 className="mt-5 text-xl font-semibold tracking-tight text-slate-950">Start creating</h3>
                                        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-500">Generate visuals or ask about your workspace.</p>
                                    </div>
                                ) : null}
                                {conversationTurns.map((turn, turnIndex) => {
                                    const isPendingTurn = loading && activeStage && turn.user && turnIndex === conversationTurns.length - 1;
                                    return (
                                        <div key={turn.id} className="media-studio-turn animate-in fade-in slide-in-from-bottom-2 space-y-4 duration-300">
                                            {turn.user ? (
                                                <div className="media-studio-message-bubble media-studio-message-user px-5 py-4">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-marigold-700">
                                                            <Send className="h-3.5 w-3.5 text-marigold-500" />
                                                            {turn.user.kind === "generation" ? "Your Brief" : "You"}
                                                        </div>
                                                        <span className="text-[11px] font-medium text-slate-400">{formatSavedAt(turn.user.createdAt)}</span>
                                                    </div>
                                                    <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900">{turn.user.content}</p>
                                                </div>
                                            ) : null}
                                            <div className="space-y-4">
                                                {turn.responses.map((message) => {
                                                    const linkedResult = message.linkedResultId ? results.find((item) => item.id === message.linkedResultId) || null : null;
                                                    return (
                                                        <div key={message.id} className="media-studio-message-bubble media-studio-message-assistant px-5 py-4">
                                                            <div className="flex items-center justify-between gap-3">
                                                                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-marigold-500">
                                                                    <Bot className="h-3.5 w-3.5 text-marigold-400" />
                                                                    {message.kind === "generation" ? "Creative Output" : "AI Copilot"}
                                                                    {message.answerMode === "clarify" ? (
                                                                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] tracking-[0.16em] text-amber-700">Needs clarity</span>
                                                                    ) : null}
                                                                </div>
                                                                <span className="text-[11px] font-medium text-slate-400">{formatSavedAt(message.createdAt)}</span>
                                                            </div>
                                                            <div className="media-studio-response-text mt-3 rounded-[18px] border border-slate-100 bg-[linear-gradient(180deg,#ffffff,#f8fbff)] px-4 py-3 shadow-sm">
                                                                <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed text-slate-700">{message.content}</p>
                                                            </div>
                                                            {message.sections?.length ? (
                                                                <div className="mt-4 grid gap-3 md:grid-cols-2">
                                                                    {message.sections.map((section) => (
                                                                        <div key={`${message.id}_${section.title}`} className={`rounded-[18px] border px-4 py-3 shadow-sm ${getAssistantSectionTone(section.tone)}`}>
                                                                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{section.title}</p>
                                                                            <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-700">{section.body}</p>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            ) : null}
                                                            {message.clarificationQuestions?.length ? (
                                                                <div className="mt-4 rounded-[18px] border border-amber-100 bg-amber-50/75 p-3">
                                                                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                                                                        <MessagesSquare className="h-3.5 w-3.5" /> Clarify this
                                                                    </div>
                                                                    <p className="mt-2 text-[12px] leading-relaxed text-amber-900">Pick a clarification:</p>
                                                                    <div className="mt-3 flex flex-wrap gap-2">
                                                                        {message.clarificationQuestions.map((question) => (
                                                                            <button key={`${message.id}_${question}`} type="button" onClick={() => setComposer(question)}
                                                                                className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-left text-[11px] font-semibold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100">
                                                                                {question}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            ) : null}
                                                            {linkedResult ? (
                                                                <div className="mt-4 overflow-hidden rounded-[22px] border border-slate-200 bg-slate-50/70 shadow-sm">
                                                                    <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-2.5">
                                                                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                                                                            {linkedResult.type === "video" ? <Video className="h-3.5 w-3.5 text-violet-500" /> : <ImageIcon className="h-3.5 w-3.5 text-marigold-500" />}
                                                                            Media Preview
                                                                        </div>
                                                                        <button type="button" onClick={() => selectResult(linkedResult.id, { scrollToPreview: true })} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-semibold text-slate-600 transition hover:border-marigold-200 hover:text-marigold-700">Open in gallery</button>
                                                                    </div>
                                                                    <div className="px-4 py-4">
                                                                        {linkedResult.type === "image" && linkedResult.assetUrl && !brokenAssetIdSet.has(linkedResult.id) ? (
                                                                            <img src={buildGalleryAssetUrl(linkedResult)} alt={linkedResult.prompt} loading="lazy" decoding="async" onLoad={() => clearBrokenAsset(linkedResult.id)} onError={() => markAssetBroken(linkedResult.id)} className="max-h-[360px] w-full rounded-[18px] border border-slate-200 bg-white object-contain" />
                                                                        ) : null}
                                                                        {linkedResult.type === "video" && linkedResult.assetUrl ? (
                                                                            <video src={buildGalleryAssetUrl(linkedResult)} controls className="max-h-[360px] w-full rounded-[18px] border border-slate-200 bg-black" />
                                                                        ) : null}
                                                                        {!linkedResult.assetUrl || (linkedResult.type === "image" && brokenAssetIdSet.has(linkedResult.id)) ? (
                                                                            <div className="flex h-[180px] items-center justify-center rounded-[18px] border border-dashed border-slate-300 bg-white text-slate-400">
                                                                                <div className="text-center"><ImageIcon className="mx-auto mb-2 h-7 w-7 opacity-50" /><p className="text-xs font-medium">Preview loading or unavailable</p></div>
                                                                            </div>
                                                                        ) : null}
                                                                        <div className="mt-3 flex flex-wrap items-center gap-2">
                                                                            <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${resultStatusTone(linkedResult.status)}`}>
                                                                                {linkedResult.type === "video_plan" ? "Plan" : linkedResult.type === "video" ? "Video" : "Image"}
                                                                            </span>
                                                                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-semibold text-slate-500">{linkedResult.imageModelLabel || selectedMode.label}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : null}
                                                            {message.knowledgeReferences?.length ? (
                                                                <div className="mt-4 rounded-[18px] border border-slate-100 bg-slate-50/80 p-3">
                                                                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.24em] text-slate-400">Retrieved for this step</p>
                                                                    <div className="space-y-1.5">
                                                                        {message.knowledgeReferences.slice(0, 3).map((ref, i) => (
                                                                            <div key={i} className="rounded-xl border border-white bg-white/70 px-3 py-2 text-[11px] text-slate-600 shadow-sm">
                                                                                {formatKnowledgeType(ref.type)} · {ref.title}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            ) : null}
                                                            {message.suggestedPrompt ? (
                                                                <button type="button" onClick={() => setComposer(message.suggestedPrompt || "")} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-marigold-50 px-3 py-2 text-xs font-semibold text-marigold-700 transition hover:bg-marigold-100">
                                                                    <Sparkles className="h-3.5 w-3.5" /> Use suggestion
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                    );
                                                })}
                                                {isPendingTurn && activeStage ? (
                                                    <div className="media-studio-message-bubble media-studio-message-assistant px-5 py-4">
                                                        <div className="flex items-center gap-4">
                                                            <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-white shadow-inner">
                                                                <span className="absolute inset-0 rounded-full border border-white/10" />
                                                                <span className="absolute inset-1 rounded-full border border-marigold-300/40 animate-ping" />
                                                                <LoaderCircle className="relative h-4 w-4 animate-spin" />
                                                            </div>
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-marigold-500">
                                                                    <Bot className="h-3.5 w-3.5 text-marigold-400" />
                                                                    {activeAction === "generation" ? "Generating Reply" : "Thinking"}
                                                                </div>
                                                                <p className="mt-1 text-sm font-semibold text-slate-900">{activeStage.label}</p>
                                                                <p className="text-xs text-slate-500">{activeStage.detail}</p>
                                                                <div className="mt-3 grid grid-cols-4 gap-2">
                                                                    {activeStages.map((stage, index) => (
                                                                        <div key={stage.label} className={`h-1.5 rounded-full transition-all ${index <= stageIndex ? "bg-marigold-500" : "bg-slate-200"}`} />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    );
                                })}
                                <div className="h-4" />
                            </div>

                            <div ref={composerPanelRef} className="media-studio-composer relative z-20 shrink-0 border-t border-slate-100 bg-white/96 px-3 py-2.5 shadow-[0_-12px_32px_-20px_rgba(15,23,42,0.14)] backdrop-blur-xl md:px-4">
                                <div className="space-y-2">
                                    {suggestedPrompt ? (
                                        <div className="flex items-center justify-between gap-2 rounded-2xl border border-marigold-100 bg-marigold-50/60 px-3 py-2">
                                            <p className="min-w-0 truncate text-[11px] text-slate-600"><span className="font-bold text-marigold-600">Suggestion: </span>{suggestedPrompt}</p>
                                            <button type="button" onClick={() => { setComposer(suggestedPrompt); setInteractionMode("generate"); }} className="shrink-0 rounded-full border border-marigold-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-marigold-700 transition hover:bg-marigold-50">Use</button>
                                        </div>
                                    ) : null}

                                    {/* Attachments row — only when present */}
                                    {(attachmentFiles.length > 0 || referenceFile || needsReference) && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {needsReference && (
                                                <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100">
                                                    <Upload className="h-3 w-3" />
                                                    <span>{referenceFile ? referenceFile.name.slice(0, 20) : "Attach Ref"}</span>
                                                    <input type="file" accept={effectiveMode === "image_from_reference" ? "image/*" : "image/*,video/*"} onChange={(e) => setReferenceFile(e.target.files?.[0] || null)} className="hidden" />
                                                </label>
                                            )}
                                            {attachmentFiles.map((file, index) => (
                                                <span key={`${file.name}-${file.lastModified}-${index}`} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600">
                                                    <ImageIcon className="h-3 w-3 text-marigold-600" />
                                                    <span className="max-w-[140px] truncate">{file.name}</span>
                                                    <button type="button" onClick={() => removeAttachment(index)} className="text-slate-400 hover:text-red-500"><X className="h-3 w-3" /></button>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Textarea + controls row */}
                                    <div className="flex items-end gap-2">
                                        <div className="relative flex-1 overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_2px_12px_-6px_rgba(15,23,42,0.1)] transition-all focus-within:border-marigold-300 focus-within:ring-2 focus-within:ring-marigold-100">
                                            <textarea
                                                value={composer}
                                                onFocus={() => setIsContextExpanded(false)}
                                                onChange={(e) => setComposer(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter" && !e.shiftKey) {
                                                        e.preventDefault();
                                                        if (composer.trim()) void handleSubmitComposer();
                                                    }
                                                }}
                                                className="min-h-[52px] max-h-[160px] w-full resize-none border-0 bg-transparent px-4 py-3 text-[13px] leading-relaxed text-slate-950 placeholder:text-slate-400 focus:ring-0"
                                                placeholder={composerPlaceholder}
                                            />
                                        </div>
                                        {/* Right side controls */}
                                        <div className="flex shrink-0 flex-col items-end gap-1.5 pb-0.5">
                                            {loading ? (
                                                <button type="button" onClick={() => { if (abortControllerRef.current) { abortControllerRef.current.abort(); abortControllerRef.current = null; } setLoading(false); setActiveAction(null); }} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-900 bg-slate-900 shadow transition hover:bg-slate-800">
                                                    <Square className="h-3 w-3 fill-white text-white" />
                                                </button>
                                            ) : (
                                                <button type="button" onClick={() => void handleSubmitComposer()} disabled={!composer.trim() || quotaBlocked} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white shadow transition hover:bg-slate-800 disabled:opacity-40">
                                                    <ArrowUp className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bottom bar: selectors + attach + hint */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <label className="flex cursor-pointer items-center gap-1 rounded-full border border-marigold-100 bg-marigold-50 px-2.5 py-1 text-[10px] font-semibold text-marigold-600 transition hover:bg-marigold-100">
                                                <ImageIcon className="h-3 w-3" /> Photos
                                                <input type="file" accept="image/*" multiple className="hidden" onChange={(event) => { handleAttachmentSelect(event.target.files); event.currentTarget.value = ""; }} />
                                            </label>
                                            {effectiveAction === "generate" && (effectiveMode === "text_to_image" || effectiveMode === "image_from_reference") ? (
                                                <div className="relative">
                                                    <select value={imageModel} onChange={(e) => setImageModel(e.target.value as ImageModelSelection)} className="h-7 appearance-none rounded-full border border-slate-200 bg-white pl-2 pr-6 text-[10px] font-semibold text-slate-600 outline-none focus:border-marigold-300 cursor-pointer">
                                                        <option value="nexen_2">Nexen 2</option>
                                                        <option value="nexen">Nexen</option>
                                                        <option value="auto">Auto</option>
                                                    </select>
                                                    <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400"><ChevronDown className="h-3 w-3" /></div>
                                                </div>
                                            ) : null}
                                            <div className="relative">
                                                <select value={interactionMode === "auto" ? displayedMode : mode} onChange={(e) => { setMode(e.target.value as MediaMode); setInteractionMode("generate"); }} className="h-7 appearance-none rounded-full border border-slate-200 bg-white pl-2 pr-6 text-[10px] font-semibold text-slate-600 outline-none focus:border-marigold-300 cursor-pointer">
                                                    {MODE_META.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                                                </select>
                                                <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400"><ChevronDown className="h-3 w-3" /></div>
                                            </div>
                                        </div>
                                        <span className="shrink-0 text-[10px] text-slate-400">
                                            {quotaBlocked ? "Cooldown active" : loading ? (activeStage?.detail || "Working…") : <>↵ to {effectiveAction === "generate" ? "generate" : "send"}</>}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ── Output Gallery ── */}
                        <div className="media-studio-gallery flex min-h-0 flex-col bg-[linear-gradient(180deg,#f8fbff,#ffffff)] xl:border-l xl:border-slate-100">
                            <div className="flex h-16 items-center justify-between border-b border-slate-100 bg-white/72 px-5 backdrop-blur-md">
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">Output Gallery</span>
                                    <p className="mt-1 text-[11px] text-slate-400">Preview · History</p>
                                </div>
                                <div className="flex gap-2">
                                    <span className="tool-chip bg-white shadow-sm"><History className="mr-1 h-3.5 w-3.5" /> {results.length}</span>
                                    <button type="button" onClick={() => void loadMediaContext()} disabled={mediaContextLoading} className="tool-chip cursor-pointer bg-white shadow-sm transition hover:bg-marigold-50 disabled:cursor-not-allowed disabled:opacity-60">
                                        <RefreshCcw className={`h-3.5 w-3.5 ${mediaContextLoading ? "animate-spin" : ""}`} />
                                    </button>
                                </div>
                            </div>
                            <div ref={galleryScrollRef} className="media-studio-gallery-scroll flex-1 overflow-y-auto">
                                <div className="border-b border-slate-100 bg-[linear-gradient(180deg,#f8fbff,#ffffff)] p-5 pb-5 shadow-sm">
                                    <div className="mb-3 flex items-center justify-between gap-3">
                                        <h3 className="text-[10px] font-bold uppercase tracking-[0.24em] text-marigold-400">Active Preview</h3>
                                        {primaryResult ? (
                                            <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${resultStatusTone(primaryResult.status)}`}>
                                                {primaryResult.type === "video_plan" ? "Plan" : primaryResult.type === "video" ? "Video" : "Image"}
                                            </span>
                                        ) : null}
                                    </div>
                                    {!primaryResult ? (
                                        <div className="flex h-[240px] items-center justify-center rounded-[24px] border border-dashed border-slate-300 bg-white/50 text-slate-400 shadow-sm">
                                            <div className="text-center"><ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" /><p className="text-xs">Outputs appear here</p></div>
                                        </div>
                                    ) : (
                                        <div className="rounded-[24px] border border-slate-200/80 bg-white p-2 shadow-sm">
                                            {primaryResult.type === "image" && primaryResult.assetUrl && !brokenAssetIdSet.has(primaryResult.id) ? (
                                                <img src={buildGalleryAssetUrl(primaryResult)} alt="Output" loading="eager" decoding="async" onLoad={() => clearBrokenAsset(primaryResult.id)} onError={() => markAssetBroken(primaryResult.id)} className="w-full rounded-[18px] bg-slate-100 object-cover" />
                                            ) : null}
                                            {primaryResult.type === "video" && primaryResult.assetUrl ? (
                                                <video src={buildGalleryAssetUrl(primaryResult)} controls className="w-full rounded-[18px] bg-black" />
                                            ) : null}
                                            {((primaryResult.type === "image" && (!primaryResult.assetUrl || brokenAssetIdSet.has(primaryResult.id))) || (primaryResult.type !== "image" && !primaryResult.assetUrl)) && (
                                                <div className="flex h-[240px] items-center justify-center rounded-[18px] border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                                                    <div className="text-center"><ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" /><p className="text-xs font-medium">Asset preview unavailable</p><p className="mt-1 text-[11px] text-slate-400">Refresh history to reload this output.</p></div>
                                                </div>
                                            )}
                                            <div className="mt-3 px-2 pb-1">
                                                <p className="line-clamp-2 text-[13px] font-medium text-slate-800">{primaryResult.prompt}</p>
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500">{primaryResult.imageModelLabel || effectiveModeMeta.label}</span>
                                                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500">{formatSavedAt(primaryResult.createdAt)}</span>
                                                </div>
                                                <AssetActionsBar asset={primaryResult} onPublish={setPublishConfig} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="p-5 pb-10">
                                    {results.length > 0 ? (
                                        <div>
                                            <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">Shared History</h3>
                                            <div className="grid grid-cols-2 gap-3">
                                                {results.map((r) => (
                                                    <button key={r.id} type="button" onClick={() => selectResult(r.id, { scrollToPreview: true })}
                                                        className={`group relative aspect-square w-full overflow-hidden rounded-[20px] border transition ${primaryResult?.id === r.id ? "border-marigold-400 ring-2 ring-marigold-100" : "border-slate-200 hover:border-slate-300"}`}>
                                                        {r.type === "image" && r.assetUrl && !brokenAssetIdSet.has(r.id) ? (
                                                            <>
                                                                {!loadedAssetIdSet.has(r.id) ? <div className="skeleton absolute inset-0" /> : null}
                                                                <img src={buildGalleryAssetUrl(r)} className={`h-full w-full object-cover transition duration-500 ${loadedAssetIdSet.has(r.id) ? "scale-100 opacity-100" : "scale-[1.02] opacity-0"}`} alt="" loading="lazy" decoding="async" onLoad={() => { clearBrokenAsset(r.id); markAssetLoaded(r.id); }} onError={() => markAssetBroken(r.id)} />
                                                            </>
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                                                                {r.type === "video" ? <Video className="h-6 w-6" /> : <ImageIcon className="h-6 w-6" />}
                                                            </div>
                                                        )}
                                                        <div className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-white">
                                                            {r.type === "video_plan" ? "Plan" : r.type === "video" ? "Video" : "Image"}
                                                        </div>
                                                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 p-2 opacity-0 transition-opacity group-hover:opacity-100">
                                                            <p className="truncate text-[10px] font-medium text-white">{r.prompt}</p>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                            {loadingMoreHistory ? (
                                                <div className="mt-4 grid grid-cols-2 gap-3">
                                                    {Array.from({ length: 4 }).map((_, index) => (
                                                        <div key={index} className="aspect-square overflow-hidden rounded-[20px] border border-slate-200 bg-white p-2"><div className="skeleton h-full w-full rounded-[16px]" /></div>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                    </div>
                </PageShell>
            </div>
        </div>
    );
}
