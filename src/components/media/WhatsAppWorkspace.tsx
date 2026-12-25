"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    Activity,
    CheckCheck,
    CheckCircle2,
    Loader2,
    MessageCircle,
    MessagesSquare,
    Paperclip,
    Send,
    Smartphone,
    X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
    OrganizationAssetPicker,
    type OrganizationAsset,
} from "@/components/media/OrganizationAssetPicker";
import { humanize } from "@/lib/utils";

type WhatsAppPublicConfig = {
    ready: boolean;
    appId?: string;
    configId?: string;
    graphApiVersion: string;
    webhookUrl?: string;
    webhookVerifyTokenConfigured: boolean;
    redirectUri?: string;
    reason?: string;
};

type WhatsAppTemplateSummary = {
    id: string;
    name: string;
    language: string;
    status: string;
    category: string;
    qualityScore?: string;
    bodyPreview?: string;
};

type WhatsAppConversationSummary = {
    id: string;
    waId: string;
    profileName?: string;
    lastMessageText?: string;
    lastDirection?: string;
    lastMessageAt?: string;
    unreadCount: number;
};

type WhatsAppMessageSummary = {
    id: string;
    wamid?: string;
    direction: string;
    type: string;
    status?: string;
    textBody?: string;
    fromWaId?: string;
    toWaId?: string;
    createdAt: string;
    metaTimestamp?: string;
};

type WhatsAppCampaignSummary = {
    id: string;
    name: string;
    templateName: string;
    templateLanguage: string;
    status: string;
    sentCount: number;
    deliveredCount: number;
    readCount: number;
    failedCount: number;
    createdAt: string;
    lastRunAt?: string;
    lastError?: string;
};

type WhatsAppDashboard = {
    connected: boolean;
    connection?: {
        id: string;
        businessId?: string;
        wabaId: string;
        phoneNumberId: string;
        displayPhoneNumber?: string;
        verifiedName?: string;
        accountName?: string;
    };
    templates: WhatsAppTemplateSummary[];
    conversations: WhatsAppConversationSummary[];
    campaigns: WhatsAppCampaignSummary[];
    warning?: string;
};

type WhatsAppConversationPayload = {
    conversation: WhatsAppConversationSummary;
    messages: WhatsAppMessageSummary[];
};

type EmbeddedSignupInfo = {
    phoneNumberId?: string;
    wabaId?: string;
    businessId?: string;
    appScopedUserId?: string;
};

declare global {
    interface Window {
        FB?: any;
        fbAsyncInit?: () => void;
    }
}

let metaSdkPromise: Promise<void> | null = null;

function loadMetaSdk(appId: string, graphApiVersion: string) {
    if (typeof window === "undefined") return Promise.reject(new Error("Window is not available."));
    if (window.FB) {
        window.FB.init({
            appId,
            cookie: true,
            xfbml: false,
            version: graphApiVersion,
        });
        return Promise.resolve();
    }

    if (!metaSdkPromise) {
        metaSdkPromise = new Promise<void>((resolve, reject) => {
            window.fbAsyncInit = () => {
                try {
                    window.FB?.init({
                        appId,
                        cookie: true,
                        xfbml: false,
                        version: graphApiVersion,
                    });
                    resolve();
                } catch (error) {
                    reject(error);
                }
            };

            const existing = document.getElementById("facebook-jssdk");
            if (existing) return;

            const script = document.createElement("script");
            script.id = "facebook-jssdk";
            script.async = true;
            script.defer = true;
            script.crossOrigin = "anonymous";
            script.src = "https://connect.facebook.net/en_US/sdk.js";
            script.onerror = () => reject(new Error("Failed to load Meta SDK."));
            document.body.appendChild(script);
        });
    }

    return metaSdkPromise;
}

function formatDateTime(value: string | undefined) {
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

function normalizeEmbeddedSignupData(raw: unknown): EmbeddedSignupInfo | null {
    const parseCandidate = (candidate: any): EmbeddedSignupInfo | null => {
        if (!candidate || typeof candidate !== "object") return null;

        const phoneNumberId = String(
            candidate.phone_number_id ||
            candidate.phoneNumberId ||
            candidate.phone_number?.id ||
            candidate.phone?.id ||
            ""
        ).trim();
        const wabaId = String(
            candidate.waba_id ||
            candidate.wabaId ||
            candidate.business_account_id ||
            candidate.whatsapp_business_account?.id ||
            ""
        ).trim();
        const businessId = String(
            candidate.business_id ||
            candidate.businessId ||
            candidate.business?.id ||
            ""
        ).trim();
        const appScopedUserId = String(
            candidate.app_scoped_user_id ||
            candidate.appScopedUserId ||
            candidate.user_id ||
            candidate.userId ||
            ""
        ).trim();

        if (!phoneNumberId && !wabaId && !businessId && !appScopedUserId) return null;
        return {
            phoneNumberId: phoneNumberId || undefined,
            wabaId: wabaId || undefined,
            businessId: businessId || undefined,
            appScopedUserId: appScopedUserId || undefined,
        };
    };

    let parsed: any = raw;
    if (typeof parsed === "string") {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return null;
        }
    }

    return (
        parseCandidate(parsed) ||
        parseCandidate(parsed?.data) ||
        parseCandidate(parsed?.payload) ||
        parseCandidate(parsed?.sessionInfo) ||
        parseCandidate(parsed?.response) ||
        null
    );
}

function campaignTone(status: string) {
    if (status === "completed") return "bg-emerald-100 text-emerald-700";
    if (status === "partial") return "bg-amber-100 text-amber-700";
    if (status === "failed") return "bg-rose-100 text-rose-700";
    if (status === "running") return "bg-marigold-100 text-marigold-700";
    return "bg-slate-100 text-slate-700";
}

function formatNumberCompact(value: number) {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value.toString();
}

export function WhatsAppWorkspace() {
    const { data: session } = useSession();
    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];

    const hasAccess =
        role === "SYSTEM_ADMIN" ||
        role === "ORG_ADMIN" ||
        allowedTools.includes("media-studio");

    const [config, setConfig] = useState<WhatsAppPublicConfig | null>(null);
    const [dashboard, setDashboard] = useState<WhatsAppDashboard | null>(null);
    const [loading, setLoading] = useState(false);
    const [action, setAction] = useState<"connect" | "disconnect" | "send" | "campaign" | null>(null);
    const [selectedConversationId, setSelectedConversationId] = useState("");
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [messages, setMessages] = useState<WhatsAppMessageSummary[]>([]);
    const [signupInfo, setSignupInfo] = useState<EmbeddedSignupInfo>({});
    const signupInfoRef = useRef<EmbeddedSignupInfo>({});

    const [textRecipient, setTextRecipient] = useState("");
    const [textBody, setTextBody] = useState("");
    const [selectedAsset, setSelectedAsset] = useState<OrganizationAsset | null>(null);
    const [assetPickerOpen, setAssetPickerOpen] = useState(false);
    const [campaignName, setCampaignName] = useState("");
    const [campaignTemplate, setCampaignTemplate] = useState("");
    const [campaignLanguage, setCampaignLanguage] = useState("en");
    const [campaignRecipients, setCampaignRecipients] = useState("");
    const [campaignVariables, setCampaignVariables] = useState("");

    const selectedConversation = dashboard?.conversations.find((item) => item.id === selectedConversationId) || null;

    const loadConfig = async () => {
        const response = await fetch("/api/whatsapp/config", { cache: "no-store" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || "Failed to load WhatsApp config.");
        }
        setConfig(data as WhatsAppPublicConfig);
        return data as WhatsAppPublicConfig;
    };

    const loadDashboard = async () => {
        setLoading(true);
        try {
            const response = await fetch("/api/whatsapp/dashboard", { cache: "no-store" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to load WhatsApp dashboard.");
            }
            const nextDashboard = data as WhatsAppDashboard;
            setDashboard(nextDashboard);
            if (!selectedConversationId && nextDashboard.conversations[0]?.id) {
                setSelectedConversationId(nextDashboard.conversations[0].id);
            }
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to load WhatsApp dashboard.");
        } finally {
            setLoading(false);
        }
    };

    const loadConversation = async (conversationId: string) => {
        if (!conversationId) {
            setMessages([]);
            return;
        }
        setMessagesLoading(true);
        try {
            const response = await fetch(`/api/whatsapp/conversations/${conversationId}`, {
                cache: "no-store",
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to load conversation.");
            }
            const payload = data as WhatsAppConversationPayload;
            setMessages(payload.messages || []);
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to load conversation.");
        } finally {
            setMessagesLoading(false);
        }
    };

    useEffect(() => {
        if (!hasAccess) return;
        void loadConfig();
        void loadDashboard();
    }, [hasAccess]);

    useEffect(() => {
        if (!hasAccess) return;
        void loadConversation(selectedConversationId);
    }, [hasAccess, selectedConversationId]);

    useEffect(() => {
        if (!hasAccess) return;
        const handleMessage = (event: MessageEvent) => {
            const info = normalizeEmbeddedSignupData(event.data);
            if (!info) return;
            signupInfoRef.current = {
                ...signupInfoRef.current,
                ...info,
            };
            setSignupInfo(signupInfoRef.current);
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [hasAccess]);

    useEffect(() => {
        if (selectedConversation?.waId) {
            // Replies always go to the conversation that is open.
            setTextRecipient(selectedConversation.waId);
        }
    }, [selectedConversation?.waId]);

    const handleEmbeddedSignup = async () => {
        setAction("connect");
        try {
            const resolvedConfig = config || await loadConfig();
            if (!resolvedConfig.ready || !resolvedConfig.appId || !resolvedConfig.configId) {
                throw new Error(resolvedConfig.reason || "Embedded Signup is not configured.");
            }

            signupInfoRef.current = {};
            setSignupInfo({});
            await loadMetaSdk(resolvedConfig.appId, resolvedConfig.graphApiVersion);

            const response = await new Promise<any>((resolve) => {
                window.FB.login(resolve, {
                    config_id: resolvedConfig.configId,
                    response_type: "code",
                    override_default_response_type: true,
                    extras: {
                        feature: "whatsapp_embedded_signup",
                        sessionInfoVersion: 3,
                        setup: {},
                    },
                });
            });

            const code = String(response?.authResponse?.code || "").trim();
            if (!code) {
                throw new Error("WhatsApp Embedded Signup did not return an authorization code.");
            }

            const info = signupInfoRef.current;
            if (!info.phoneNumberId || !info.wabaId) {
                throw new Error("Embedded Signup completed, but Meta did not return phone number details. Please finish the full phone onboarding flow in the popup and try again.");
            }

            const connectResponse = await fetch("/api/whatsapp/connect", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    code,
                    phoneNumberId: info.phoneNumberId,
                    wabaId: info.wabaId,
                    businessId: info.businessId,
                    appScopedUserId: info.appScopedUserId,
                }),
            });

            const data = await connectResponse.json().catch(() => ({}));
            if (!connectResponse.ok) {
                throw new Error(data.error || "Failed to connect WhatsApp.");
            }

            toast.success("WhatsApp business account connected.");
            await loadDashboard();
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to connect WhatsApp.");
        } finally {
            setAction(null);
        }
    };

    const handleDisconnect = async () => {
        setAction("disconnect");
        try {
            const response = await fetch("/api/whatsapp/connection", { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to disconnect WhatsApp.");
            }
            setDashboard({
                connected: false,
                templates: [],
                conversations: [],
                campaigns: [],
            });
            setSelectedConversationId("");
            setMessages([]);
            toast.success("WhatsApp account disconnected.");
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to disconnect WhatsApp.");
        } finally {
            setAction(null);
        }
    };

    const handleSendText = async () => {
        setAction("send");
        try {
            const response = await fetch("/api/whatsapp/messages/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type: selectedAsset ? "asset" : "text",
                    to: selectedConversation?.waId || textRecipient,
                    body: textBody,
                    caption: textBody,
                    assetKey: selectedAsset?.assetKey,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Failed to send WhatsApp message.");
            }
            setTextBody("");
            setSelectedAsset(null);
            setAssetPickerOpen(false);
            toast.success("WhatsApp message sent.");
            await loadDashboard();
            if (selectedConversationId) {
                await loadConversation(selectedConversationId);
            }
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to send WhatsApp message.");
        } finally {
            setAction(null);
        }
    };

    const handleSendCampaign = async () => {
        setAction("campaign");
        try {
            const response = await fetch("/api/whatsapp/campaigns", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: campaignName,
                    templateName: campaignTemplate,
                    languageCode: campaignLanguage,
                    recipients: campaignRecipients,
                    variables: campaignVariables,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "The messages could not be sent.");
            }
            toast.success("Messages sent.");
            setCampaignName("");
            setCampaignRecipients("");
            setCampaignVariables("");
            await loadDashboard();
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "The messages could not be sent.");
        } finally {
            setAction(null);
        }
    };

    useEffect(() => {
        if (!campaignTemplate && dashboard?.templates[0]) {
            setCampaignTemplate(dashboard.templates[0].name);
            setCampaignLanguage(dashboard.templates[0].language || "en");
        }
    }, [campaignTemplate, dashboard?.templates]);

    if (!hasAccess) {
        return (
            <EmptyState
                icon={MessagesSquare}
                title="You don't have WhatsApp yet"
                description="Ask your institute admin to switch it on for you."
                size="lg"
            />
        );
    }

    if (!loading && dashboard !== null && !dashboard.connected) {
        return (
            <div className="flex min-h-[520px] items-center justify-center py-10">
                <div className="w-full max-w-[460px] rounded-2xl border border-emerald-100 bg-white p-8 shadow-[0_40px_100px_-40px_rgba(15,23,42,0.18)]">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
                        <Smartphone className="h-6 w-6 text-emerald-600" />
                    </div>
                    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">
                        Connect WhatsApp Business
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Link your WhatsApp Business number to chat and send messages from here.
                    </p>
                    <ul className="mt-5 space-y-2">
                        {[
                            "Answer students and parents from one inbox",
                            "Send approved messages to many people at once",
                            "See how many were delivered and read",
                            "Uses the official WhatsApp Business service from Meta",
                        ].map((benefit) => (
                            <li key={benefit} className="flex items-center gap-2.5 text-sm text-slate-700">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                {benefit}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-6 space-y-3">
                        <button
                            type="button"
                            onClick={handleEmbeddedSignup}
                            disabled={action !== null || !config?.ready}
                            className="btn btn-primary w-full"
                        >
                            {action === "connect" ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <MessageCircle className="h-4 w-4" />
                            )}
                            {action === "connect" ? "Opening Meta…" : "Connect WhatsApp Business"}
                        </button>
                        {!config?.ready ? (
                            <p className="text-xs text-amber-700">
                                {config?.reason || "WhatsApp is not set up on Nexora yet. Contact Nexora support."}
                            </p>
                        ) : null}
                    </div>
                    {dashboard.warning ? (
                        <p className="mt-4 text-xs text-amber-700">{dashboard.warning}</p>
                    ) : null}
                </div>
            </div>
        );
    }

    return (
        <section className="space-y-6">
            <div className="surface flex flex-wrap items-center gap-4 p-5">
                <Smartphone className="h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
                <div className="min-w-0 flex-1 basis-56">
                    <h2 className="truncate text-lg font-bold text-ink">
                        {dashboard?.connection ? dashboard.connection.accountName || dashboard.connection.verifiedName || "Connected number" : "No number connected"}
                    </h2>
                    <p className="mt-0.5 text-sm text-ink-soft">
                        {dashboard?.connection?.displayPhoneNumber || (loading ? "Loading…" : config?.reason || "Connect your WhatsApp Business number to begin.")}
                    </p>
                    {dashboard?.warning ? <p className="mt-2 text-sm text-amber-700">{dashboard.warning}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="btn btn-secondary">
                        {loading ? "Refreshing…" : "Refresh"}
                    </button>
                    <button type="button" onClick={handleEmbeddedSignup} disabled={action !== null || (!dashboard?.connected && !config?.ready)} className={dashboard?.connected ? "btn btn-secondary" : "btn btn-primary"}>
                        {action === "connect" ? "Connecting…" : dashboard?.connected ? "Reconnect" : "Connect WhatsApp"}
                    </button>
                    {dashboard?.connected ? (
                        <button type="button" onClick={handleDisconnect} disabled={action !== null} className="btn btn-ghost">
                            {action === "disconnect" ? "Disconnecting…" : "Disconnect"}
                        </button>
                    ) : null}
                </div>
            </div>

            <div className="operations-metric-grid is-four !mb-0">
                {[
                    { label: "Conversations", value: dashboard?.conversations.length || 0 },
                    { label: "Unread messages", value: dashboard?.conversations.reduce((total, item) => total + item.unreadCount, 0) || 0 },
                    { label: "Approved messages", value: dashboard?.templates.filter((item) => item.status.toLowerCase() === "approved").length || 0 },
                    { label: "Sent to many", value: dashboard?.campaigns.length || 0 },
                ].map((item) => (
                    <article key={item.label}>
                        <span>{item.label}</span>
                        <strong>{formatNumberCompact(item.value)}</strong>
                    </article>
                ))}
            </div>

            <div className="grid gap-5 xl:grid-cols-[0.9fr,1.1fr]">
                <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                    <div className="flex items-center justify-between gap-3 mb-5">
                        <div>
                            <h3 className="text-lg font-bold text-slate-950">Conversations</h3>
                        </div>
                        <span className="rounded-full px-3 py-1 text-[11px] font-semibold bg-slate-100 text-slate-600">
                            {dashboard?.conversations.length || 0}
                        </span>
                    </div>

                    <div className="space-y-3 max-h-[470px] overflow-auto pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                        {!dashboard?.connected ? (
                            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                                <p className="text-lg font-semibold text-slate-900">WhatsApp not connected</p>
                                <p className="mt-2 text-sm text-slate-500">Connect a business number to get started.</p>
                            </div>
                        ) : dashboard.conversations.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                                <p className="text-lg font-semibold text-slate-900">No conversations yet</p>
                                <p className="mt-2 text-sm text-slate-500">Incoming messages will appear here.</p>
                            </div>
                        ) : (
                            dashboard.conversations.map((conversation) => (
                                <button
                                    key={conversation.id}
                                    type="button"
                                    onClick={() => setSelectedConversationId(conversation.id)}
                                    className={`w-full group text-left p-4 rounded-2xl border transition-all ${
                                        selectedConversationId === conversation.id 
                                            ? "border-emerald-300 bg-emerald-50 shadow-[0_10px_30px_rgba(16,185,129,0.1)]" 
                                            : "border-slate-200 bg-white hover:-translate-y-0.5 hover:shadow-md"
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-semibold text-slate-950 truncate">
                                                    {conversation.profileName || conversation.waId}
                                                </p>
                                                {conversation.unreadCount > 0 && (
                                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 truncate mt-1">{conversation.waId}</p>
                                            {conversation.lastMessageText && (
                                                <p className="text-sm text-slate-600 line-clamp-2 mt-3">{conversation.lastMessageText}</p>
                                            )}
                                        </div>
                                        <div className="text-right whitespace-nowrap">
                                            {conversation.unreadCount > 0 && (
                                                <span className="inline-flex px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                                                    {conversation.unreadCount} new
                                                </span>
                                            )}
                                            <p className="text-xs text-slate-400 mt-2">{formatDateTime(conversation.lastMessageAt).split(',')[0]}</p>
                                        </div>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                </article>

                <article className="rounded-2xl border border-slate-200 bg-[#efeae2] p-1 flex flex-col shadow-[0_24px_60px_rgba(15,23,42,0.08)] relative overflow-hidden h-[560px]">
                    <div className="relative z-10 bg-white/95 backdrop-blur-md rounded-t-[28px] border-b border-slate-200 p-4 shrink-0 flex items-center justify-between">
                        <div>
                            
                            <h3 className="mt-1 text-lg font-semibold text-slate-950">
                                {selectedConversation ? (selectedConversation.profileName || selectedConversation.waId) : "Choose a conversation"}
                            </h3>
                        </div>
                        {selectedConversation && (
                            <span className="rounded-full bg-emerald-100 text-emerald-700 px-3 py-1 text-xs font-semibold">Active</span>
                        )}
                    </div>

                    <div className="relative z-10 flex-1 overflow-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-300">
                         {!selectedConversation ? (
                            <div className="flex h-full items-center justify-center">
                                <div className="rounded-2xl bg-white/80 backdrop-blur px-6 py-4 text-center shadow-sm">
                                    <p className="text-sm font-medium text-slate-600">Choose a conversation to read and reply.</p>
                                </div>
                            </div>
                        ) : messagesLoading ? (
                            <div className="flex h-full items-center justify-center">
                                <div className="rounded-2xl bg-white/80 backdrop-blur px-6 py-4 text-center shadow-sm">
                                    <Activity className="h-5 w-5 text-emerald-600 animate-spin mx-auto mb-2" />
                                    <p className="text-sm font-medium text-slate-600">Loading messages…</p>
                                </div>
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex h-full items-center justify-center">
                                <div className="rounded-2xl bg-white/80 backdrop-blur px-6 py-4 text-center shadow-sm">
                                    <p className="text-sm font-medium text-slate-600">No messages yet.</p>
                                </div>
                            </div>
                        ) : (
                            messages.map((message) => {
                                const isOutbound = message.direction === "outbound";
                                return (
                                    <div key={message.id} className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[80%] rounded-[18px] px-4 py-2.5 shadow-sm text-[15px] leading-relaxed relative ${
                                            isOutbound 
                                                ? "bg-[#d9fdd3] text-[#111b21] rounded-tr-sm" 
                                                : "bg-white text-[#111b21] rounded-tl-sm"
                                        }`}>
                                            <p className="whitespace-pre-wrap break-words">{message.textBody || `This ${message.type} message can't be shown here.`}</p>
                                            <div className={`flex items-center gap-1 mt-1 justify-end ${isOutbound ? "text-[#667781]" : "text-[#667781]"}`}>
                                                <span className="text-[11px]">{formatDateTime(message.createdAt).split(',')[1]}</span>
                                                {isOutbound && (
                                                    <CheckCheck className={`h-3.5 w-3.5 ${message.status === 'read' ? 'text-[#53bdeb]' : ''}`} />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {selectedConversation && (
                        <div className="relative z-10 shrink-0 rounded-b-[28px] bg-slate-50 p-3">
                            {assetPickerOpen ? (
                                <div className="absolute bottom-[calc(100%+8px)] left-3 right-3 z-30 rounded-2xl bg-white p-3 shadow-[0_28px_80px_-28px_rgba(15,23,42,0.45)]">
                                    <div className="mb-2 flex items-center justify-between gap-3 px-1">
                                        <div>
                                            <p className="text-xs font-semibold text-slate-900">Documents &amp; media</p>
                                            <p className="mt-0.5 text-[11px] text-slate-500">Anything saved in Nexora</p>
                                        </div>
                                        <button type="button" onClick={() => setAssetPickerOpen(false)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <OrganizationAssetPicker
                                        compact
                                        value={selectedAsset?.assetKey}
                                        onSelect={(asset) => {
                                            setSelectedAsset(asset);
                                            if (asset) setAssetPickerOpen(false);
                                        }}
                                    />
                                </div>
                            ) : null}

                            {selectedAsset ? (
                                <div className="mb-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-700">
                                    <Paperclip className="h-3.5 w-3.5 text-emerald-600" />
                                    <span className="min-w-0 flex-1 truncate font-medium">{selectedAsset.name}</span>
                                    <span className="text-[11px] text-slate-400">{selectedAsset.extension}</span>
                                    <button type="button" onClick={() => setSelectedAsset(null)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ) : null}

                            <div className="flex items-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setAssetPickerOpen((current) => !current)}
                                    className="rounded-full bg-white p-3 text-slate-500 shadow-sm transition hover:text-emerald-700"
                                    title="Attach from Documents & media"
                                >
                                    <Paperclip className="h-5 w-5" />
                                </button>
                                <textarea
                                    value={textBody}
                                    onChange={(event) => setTextBody(event.target.value)}
                                    placeholder={selectedAsset ? "Add an optional caption" : "Type a message"}
                                    className="min-h-[44px] max-h-32 w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] shadow-sm outline-none"
                                    rows={1}
                                    onKeyDown={(e) => {
                                        if(e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            if(textBody.trim() || selectedAsset) handleSendText();
                                        }
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={handleSendText}
                                    disabled={(!textBody.trim() && !selectedAsset) || action !== null}
                                    className="shrink-0 rounded-full bg-[#00a884] p-3 text-white shadow-sm transition hover:bg-[#008f6f] disabled:opacity-50"
                                >
                                    <Send className="h-5 w-5" />
                                </button>
                            </div>
                            <p className="mt-2 px-2 text-[11px] text-slate-500">
                                WhatsApp allows free replies for 24 hours after their last message. After that, use an approved message.
                            </p>
                        </div>
                    )}
                </article>
            </div>

            <div className="grid gap-5 xl:grid-cols-[1.1fr,0.9fr]">
                <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                    <div className="flex items-center justify-between gap-3 mb-5">
                        <div>
                            
                            <h3 className="text-lg font-bold text-slate-950">Send to many people</h3>
                        </div>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2">
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                                <p className="text-sm font-semibold text-slate-900 mb-4">Message</p>
                                <div className="space-y-3">
                                    <input
                                        value={campaignName}
                                        onChange={(event) => setCampaignName(event.target.value)}
                                        placeholder="Name for your records"
                                        className="input bg-white"
                                        disabled={!dashboard?.connected}
                                    />
                                    <select
                                        value={campaignTemplate}
                                        onChange={(event) => setCampaignTemplate(event.target.value)}
                                        className="select bg-white"
                                        disabled={!dashboard?.connected}
                                    >
                                        <option value="">Choose an approved message</option>
                                        {dashboard?.templates.map((template) => (
                                            <option key={template.id} value={template.name}>
                                                {template.name} ({template.language})
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        value={campaignLanguage}
                                        onChange={(event) => setCampaignLanguage(event.target.value)}
                                        placeholder="Template language code"
                                        className="input bg-white hidden"
                                        disabled={!dashboard?.connected}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 h-full flex flex-col">
                                <p className="text-sm font-semibold text-slate-900 mb-4">People</p>
                                <div className="space-y-3 flex-1 flex flex-col">
                                    <textarea
                                        value={campaignRecipients}
                                        onChange={(event) => setCampaignRecipients(event.target.value)}
                                        placeholder="Phone numbers, one on each line"
                                        className="textarea bg-white flex-1 min-h-[100px]"
                                        disabled={!dashboard?.connected}
                                    />
                                    <textarea
                                        value={campaignVariables}
                                        onChange={(event) => setCampaignVariables(event.target.value)}
                                        placeholder="Words to fill in, for example: Class 11, 5 January (optional)"
                                        className="textarea bg-white min-h-[60px]"
                                        disabled={!dashboard?.connected}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="mt-5 flex justify-end">
                        <button
                            type="button"
                            onClick={() => void handleSendCampaign()}
                            disabled={!dashboard?.connected || action !== null || !campaignTemplate || !campaignRecipients}
                            className="btn btn-primary text-sm px-8"
                        >
                            {action === "campaign" ? "Sending…" : "Send"}
                        </button>
                    </div>
                </article>

                <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                    <div className="flex items-center justify-between gap-3 mb-5">
                        <div>
                            
                            <h3 className="text-lg font-bold text-slate-950">Sent before</h3>
                        </div>
                        <span className="status-badge">{dashboard?.campaigns.length || 0} run</span>
                    </div>

                    <div className="space-y-3 max-h-[350px] overflow-auto pr-1">
                        {dashboard?.campaigns.length ? (
                            dashboard.campaigns.map((campaign) => (
                                <div key={campaign.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-semibold text-slate-950">{campaign.name}</p>
                                            <p className="text-xs text-slate-500 mt-1">
                                                {campaign.templateName} · {campaign.templateLanguage}
                                            </p>
                                        </div>
                                        <span className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize ${campaignTone(campaign.status)}`}>
                                            {humanize(campaign.status)}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-2 mt-4 text-xs text-slate-600">
                                        <span className="tool-chip bg-white">Sent: {campaign.sentCount}</span>
                                        <span className="tool-chip bg-emerald-50 text-emerald-700 border-emerald-200">Read: {campaign.readCount}</span>
                                        <span className="tool-chip bg-white">Failed: {campaign.failedCount}</span>
                                    </div>
                                    {campaign.lastError && (
                                        <p className="text-xs text-amber-700 mt-2">{campaign.lastError}</p>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                                <p className="text-lg font-semibold text-slate-900">Nothing sent yet</p>
                                <p className="mt-2 text-sm text-slate-500">
                                    Messages to many people are listed here.
                                </p>
                            </div>
                        )}
                    </div>
                </article>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                <div className="flex items-center justify-between gap-3 mb-5">
                    <div>
                        
                        <h3 className="text-lg font-bold text-slate-950">Approved messages</h3>
                    </div>
                    <span className="status-badge">{dashboard?.templates.length || 0} in all</span>
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 max-h-[400px] overflow-auto pr-1">
                    {!dashboard?.connected ? (
                        <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                            <p className="text-sm font-semibold text-slate-900">Connect WhatsApp to see them</p>
                        </div>
                    ) : dashboard.templates.length === 0 ? (
                        <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                            <p className="text-sm font-semibold text-slate-900">No messages yet. Create them in Meta Business Manager.</p>
                        </div>
                    ) : (
                        dashboard.templates.map((template) => (
                            <div key={template.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-semibold text-slate-900 truncate">{template.name}</p>
                                    <span className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize ${campaignTone(template.status.toLowerCase())}`}>
                                        {humanize(template.status)}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <span className="tool-chip bg-white">{template.language}</span>
                                    <span className="tool-chip bg-white">{humanize(template.category)}</span>
                                    {template.qualityScore && <span className="tool-chip bg-white">Quality: {template.qualityScore}</span>}
                                </div>
                                {template.bodyPreview && (
                                    <p className="text-xs text-slate-600 mt-3 line-clamp-3 bg-white p-2 border border-slate-100 rounded-lg flex-1">{template.bodyPreview}</p>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </section>
    );
}
