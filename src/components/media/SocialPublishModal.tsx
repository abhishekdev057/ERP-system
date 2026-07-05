"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    CheckCircle2,
    Facebook,
    Instagram,
    Loader2,
    MessageCircle,
    Send,
    ShieldAlert,
    Sparkles,
    X,
    Youtube,
} from "lucide-react";
import toast from "react-hot-toast";

export interface PublishConfig {
    assetUrl: string | null;
    assetKey?: string;
    platform: string;
    action: string;
    prompt: string;
    type?: "image" | "video" | "video_plan";
}

interface SocialPublishModalProps {
    config: PublishConfig | null;
    onClose: () => void;
}

type Destination = "instagram" | "facebook" | "x" | "telegram" | "whatsapp" | "youtube";

const DESTINATIONS: Array<{
    id: Destination;
    label: string;
    detail: string;
    icon: typeof Instagram;
}> = [
    { id: "instagram", label: "Instagram", detail: "Feed or Reel", icon: Instagram },
    { id: "facebook", label: "Facebook", detail: "Page post", icon: Facebook },
    { id: "x", label: "X", detail: "Post", icon: Send },
    { id: "telegram", label: "Telegram", detail: "Group or channel", icon: Send },
    { id: "whatsapp", label: "WhatsApp", detail: "Contact", icon: MessageCircle },
    { id: "youtube", label: "YouTube", detail: "Video workspace", icon: Youtube },
];

const SOCIAL_DESTINATIONS = new Set<Destination>(["instagram", "facebook", "x"]);

function normalizeDestination(value: string): Destination {
    return DESTINATIONS.some((item) => item.id === value)
        ? (value as Destination)
        : "telegram";
}

function connectionEndpoint(destination: Destination) {
    if (SOCIAL_DESTINATIONS.has(destination)) return `/api/social/${destination}/dashboard`;
    if (destination === "telegram") return "/api/telegram/dashboard";
    if (destination === "whatsapp") return "/api/whatsapp/dashboard";
    return "/api/youtube/dashboard";
}

export function SocialPublishModal({ config, onClose }: SocialPublishModalProps) {
    const [destination, setDestination] = useState<Destination>(
        normalizeDestination(config?.platform || "telegram")
    );
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [target, setTarget] = useState("");
    const [youtubePrivacy, setYoutubePrivacy] = useState<"private" | "unlisted" | "public">("private");
    const [instagramAction, setInstagramAction] = useState<"feed" | "reel" | "story">(
        config?.action.toLowerCase().includes("story")
            ? "story"
            : config?.type === "video"
                ? "reel"
                : "feed"
    );
    const [generating, setGenerating] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [connectionLoading, setConnectionLoading] = useState(false);
    const [connected, setConnected] = useState<boolean | null>(null);
    const [connectionWarning, setConnectionWarning] = useState<string | null>(null);
    const [groundedSourceCount, setGroundedSourceCount] = useState(0);

    useEffect(() => {
        if (!config) return;
        setDestination(normalizeDestination(config.platform));
    }, [config]);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            setConnectionLoading(true);
            setConnectionWarning(null);
            try {
                const response = await fetch(connectionEndpoint(destination), { cache: "no-store" });
                const data = await response.json().catch(() => ({}));
                if (cancelled) return;
                setConnected(response.ok && Boolean(data.connected));
                setConnectionWarning(String(data.warning || "").trim() || null);
            } catch (error) {
                if (cancelled) return;
                console.error(error);
                setConnected(false);
                setConnectionWarning("Connection status could not be verified.");
            } finally {
                if (!cancelled) setConnectionLoading(false);
            }
        };
        void load();
        return () => {
            cancelled = true;
        };
    }, [destination]);

    const destinationMeta = useMemo(
        () => DESTINATIONS.find((item) => item.id === destination) || DESTINATIONS[0],
        [destination]
    );
    const isVideo = config?.type === "video";
    const canSubmit = Boolean(
        connected &&
        (description.trim() || title.trim() || config?.assetUrl || config?.assetKey) &&
        (destination !== "telegram" || target.trim()) &&
        (destination !== "whatsapp" || (target.trim() && config?.assetKey)) &&
        (destination !== "youtube" || (isVideo && config?.assetKey && title.trim()))
    );

    if (!config) return null;

    const handleGenerateCopy = async () => {
        setGenerating(true);
        try {
            const response = await fetch("/api/content-studio/media-assistant", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: `Create concise ${destinationMeta.label} copy for this saved organization asset. Keep organization claims grounded, do not invent facts, and return publish-ready text. Asset brief: ${config.prompt}`,
                    mode: "image_brand_strict",
                    conversation: [],
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.reply) throw new Error(data.error || "AI copy was unavailable.");
            setGroundedSourceCount(Array.isArray(data.knowledgeReferences) ? data.knowledgeReferences.length : 0);
            if (destination === "youtube") {
                const lines = String(data.reply).split("\n").filter(Boolean);
                setTitle(lines[0]?.slice(0, 100) || "");
                setDescription(lines.slice(1).join("\n").trim() || String(data.reply));
            } else {
                setDescription(String(data.reply));
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "AI copy could not be generated.");
        } finally {
            setGenerating(false);
        }
    };

    const handlePublish = async () => {
        if (!canSubmit) return;
        setPublishing(true);
        try {
            let endpoint = "";
            let body: Record<string, unknown> = {};

            if (SOCIAL_DESTINATIONS.has(destination)) {
                endpoint = `/api/social/${destination}/publish`;
                body = {
                    title,
                    text: description,
                    assetUrl: config.assetUrl || undefined,
                    action: destination === "instagram" ? instagramAction : "publish",
                };
            } else if (destination === "telegram") {
                endpoint = "/api/telegram/messages/send";
                body = {
                    connectionMode: "bot",
                    type: isVideo ? "video" : config.type === "image" ? "photo" : "document",
                    targets: target,
                    caption: description,
                    mediaUrl: config.assetUrl || undefined,
                    assetKey: config.assetKey,
                    pinTargets: true,
                };
            } else if (destination === "whatsapp") {
                endpoint = "/api/whatsapp/messages/send";
                body = {
                    type: "asset",
                    to: target,
                    caption: description,
                    assetKey: config.assetKey,
                };
            } else {
                endpoint = "/api/youtube/videos/upload";
                body = {
                    assetKey: config.assetKey,
                    title,
                    description,
                    privacyStatus: youtubePrivacy,
                };
            }

            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || `Could not publish to ${destinationMeta.label}.`);
            toast.success(`Sent through ${destinationMeta.label}.`);
            onClose();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Publish failed.");
        } finally {
            setPublishing(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5">
            <button type="button" aria-label="Close sharing" className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm" onClick={onClose} />
            <div className="relative grid max-h-[94vh] w-full max-w-6xl overflow-hidden rounded-[30px] border border-white/80 bg-white shadow-[0_40px_120px_-35px_rgba(15,23,42,0.65)] lg:grid-cols-[0.85fr_1.15fr]">
                <div className="flex min-h-0 flex-col border-b border-slate-200 bg-slate-50 lg:border-b-0 lg:border-r">
                    <div className="border-b border-slate-200 bg-white px-5 py-4">
                        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-marigold-600">Documents &amp; media</p>
                        <h2 className="mt-1 text-lg font-semibold text-slate-950">Share saved asset</h2>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-4">
                        <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-slate-900 shadow-sm">
                            {config.assetUrl ? (
                                isVideo ? (
                                    <video src={config.assetUrl} controls className="aspect-video h-full w-full object-contain" />
                                ) : (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={config.assetUrl} alt="Selected asset" className="aspect-[4/3] h-full w-full object-contain" />
                                )
                            ) : (
                                <div className="flex aspect-[4/3] items-center justify-center px-8 text-center text-sm text-slate-300">
                                    Document preview is generated securely when it is sent.
                                </div>
                            )}
                        </div>
                        <div className="mt-4 rounded-[20px] border border-slate-200 bg-white p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Asset brief</p>
                            <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-slate-700">{config.prompt}</p>
                            <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-emerald-700">
                                <CheckCircle2 className="h-4 w-4" /> Saved organization asset
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex min-h-0 flex-col bg-white">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">Destination &amp; copy</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">Capability-aware publishing</p>
                        </div>
                        <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {DESTINATIONS.map((item) => {
                                const Icon = item.icon;
                                const selected = destination === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setDestination(item.id)}
                                        className={`rounded-2xl border p-3 text-left transition ${selected ? "border-marigold-300 bg-marigold-50" : "border-slate-200 hover:border-slate-300"}`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <Icon className={`h-4 w-4 ${selected ? "text-marigold-600" : "text-slate-500"}`} />
                                            <span className="text-xs font-semibold text-slate-900">{item.label}</span>
                                        </div>
                                        <p className="mt-1 text-[10px] text-slate-500">{item.detail}</p>
                                    </button>
                                );
                            })}
                        </div>

                        <div className={`rounded-2xl border px-4 py-3 text-xs ${connected ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                            {connectionLoading
                                ? "Checking connection…"
                                : connected
                                    ? `${destinationMeta.label} is connected.`
                                    : `${destinationMeta.label} is not connected.`}
                            {connectionWarning ? <p className="mt-1 text-[11px] opacity-80">{connectionWarning}</p> : null}
                        </div>

                        {destination === "telegram" || destination === "whatsapp" ? (
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    {destination === "telegram" ? "Group, channel, or chat" : "WhatsApp contact"}
                                </span>
                                <input
                                    value={target}
                                    onChange={(event) => setTarget(event.target.value)}
                                    placeholder={destination === "telegram" ? "@channel or -100… chat ID" : "Phone number with country code"}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                />
                                <p className="mt-1.5 text-[10px] text-slate-500">
                                    {destination === "telegram"
                                        ? "The connected bot must be a member of the selected group or channel."
                                        : "Broadcast lists remain in the WhatsApp campaign workspace; this sends to one selected contact."}
                                </p>
                            </label>
                        ) : null}

                        {destination === "instagram" ? (
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-semibold text-slate-700">Instagram format</span>
                                <select
                                    value={instagramAction}
                                    onChange={(event) => setInstagramAction(event.target.value as typeof instagramAction)}
                                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-marigold-300"
                                >
                                    {!isVideo ? <option value="feed">Feed post</option> : null}
                                    {isVideo ? <option value="reel">Reel</option> : null}
                                    <option value="story">Story</option>
                                </select>
                            </label>
                        ) : null}

                        {destination === "youtube" ? (
                            <div className="rounded-[22px] border border-amber-200 bg-amber-50 p-4">
                                <div className="flex items-start gap-3">
                                    <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-600" />
                                    <div>
                                        <p className="text-sm font-semibold text-amber-950">YouTube video upload</p>
                                        <p className="mt-1 text-xs leading-relaxed text-amber-800">
                                            {isVideo
                                                ? "This uploads the saved video through the connected channel. Community posts are not shown because the public YouTube Data API has no Community-post insert method."
                                                : "YouTube upload requires a video asset. Choose a generated video from the gallery or the YouTube workspace."}
                                        </p>
                                        {isVideo ? (
                                            <div className="mt-3 space-y-2">
                                                <input
                                                    value={title}
                                                    onChange={(event) => setTitle(event.target.value)}
                                                    maxLength={100}
                                                    placeholder="Video title"
                                                    className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-400"
                                                />
                                                <textarea
                                                    value={description}
                                                    onChange={(event) => setDescription(event.target.value)}
                                                    rows={4}
                                                    placeholder="Video description"
                                                    className="w-full resize-none rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-400"
                                                />
                                                <select
                                                    value={youtubePrivacy}
                                                    onChange={(event) => setYoutubePrivacy(event.target.value as typeof youtubePrivacy)}
                                                    className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-amber-950 outline-none"
                                                >
                                                    <option value="private">Private</option>
                                                    <option value="unlisted">Unlisted</option>
                                                    <option value="public">Public</option>
                                                </select>
                                            </div>
                                        ) : (
                                            <Link href="/content-studio/youtube" onClick={onClose} className="mt-3 inline-flex text-xs font-semibold text-amber-900 underline underline-offset-4">
                                                Open YouTube workspace
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-3">
                                    <p className="text-xs font-semibold text-slate-700">Caption &amp; message</p>
                                    <button
                                        type="button"
                                        onClick={handleGenerateCopy}
                                        disabled={generating}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-marigold-50 px-3 py-1.5 text-[11px] font-semibold text-marigold-700 hover:bg-marigold-100 disabled:opacity-50"
                                    >
                                        {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                                        Grounded AI copy
                                    </button>
                                </div>
                                {destination === "x" ? (
                                    <input
                                        value={title}
                                        onChange={(event) => setTitle(event.target.value)}
                                        placeholder="Optional hook"
                                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                    />
                                ) : null}
                                <textarea
                                    value={description}
                                    onChange={(event) => setDescription(event.target.value)}
                                    rows={6}
                                    placeholder="Write a message or generate grounded copy…"
                                    className="w-full resize-none rounded-[22px] border border-slate-200 px-4 py-3 text-sm leading-relaxed outline-none focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                />
                                {groundedSourceCount > 0 ? (
                                    <p className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-700">
                                        <CheckCircle2 className="h-3.5 w-3.5" /> Grounded in {groundedSourceCount} organization source{groundedSourceCount === 1 ? "" : "s"}
                                    </p>
                                ) : null}
                            </>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                        <p className="max-w-sm text-[10px] leading-relaxed text-slate-500">
                            Platform validation runs before the request; delivery status still comes from the connected platform.
                        </p>
                        <button
                            type="button"
                            onClick={handlePublish}
                            disabled={!canSubmit || publishing}
                            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-marigold-600 px-5 py-3 text-xs font-semibold text-white shadow-[0_14px_30px_-14px_rgba(37,99,235,0.8)] hover:bg-marigold-700 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                            {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            {destination === "youtube" ? "Upload to YouTube" : `Send to ${destinationMeta.label}`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
