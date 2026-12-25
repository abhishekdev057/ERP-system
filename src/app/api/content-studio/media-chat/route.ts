import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { buildGeminiRateLimitMessage, parseGeminiRateLimitInfo } from "@/lib/gemini-usage";
import { loadMediaKnowledgeContextForPrompt } from "@/lib/media-rag";
import {
    MAX_REFERENCE_VIDEO_BYTES,
    makeStudioMedia,
    planStudioTurn,
    StudioError,
    type StudioReference,
    type StudioTurn,
} from "@/lib/media-studio";
import { readOrganizationAssetContent } from "@/lib/organization-assets";
import { buildOrganizationCreativeContext } from "@/lib/organization-profile";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

const MAX_ATTACHMENTS = 6;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const KNOWLEDGE_WAIT_MS = 8_000;

type HistoryEntry = { role?: string; content?: string; media?: { id?: string; type?: string; title?: string } };

function readHistory(value: FormDataEntryValue | null): HistoryEntry[] {
    try {
        const parsed = JSON.parse(String(value || "[]"));
        return Array.isArray(parsed) ? parsed.slice(-12) : [];
    } catch {
        return [];
    }
}

function explain(error: unknown) {
    if (error instanceof StudioError) return error.message;
    const rateLimit = parseGeminiRateLimitInfo(error);
    if (rateLimit.isRateLimited) return buildGeminiRateLimitMessage(rateLimit);
    if (error instanceof Error && /timeout|abort/i.test(error.name)) return "This took too long, so it was stopped. Please try again.";
    return "This could not be made just now. Please try again.";
}

/**
 * One message in, one answer out. Gemini decides whether that is an image, a video, a change to
 * something made earlier, or a plain reply. Progress is sent as one JSON object per line.
 */
export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("media-studio");
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) return NextResponse.json({ error: "Gemini is not set up yet. Ask your system admin." }, { status: 500 });

        const form = await request.formData();
        const message = String(form.get("message") || "").trim().slice(0, 4000);
        const files = form.getAll("files").filter((entry): entry is File => entry instanceof File);
        const assetKeys = form.getAll("assetKeys").map(String).filter(Boolean);
        if (!message) return NextResponse.json({ error: "Write what you want first." }, { status: 400 });
        if (files.length + assetKeys.length > MAX_ATTACHMENTS) {
            return NextResponse.json({ error: `Add up to ${MAX_ATTACHMENTS} photos or videos at a time.` }, { status: 400 });
        }
        for (const file of files) {
            const isVideo = file.type.startsWith("video/");
            if (!isVideo && !file.type.startsWith("image/")) return NextResponse.json({ error: `${file.name} is not a photo or video.` }, { status: 400 });
            if (file.size > (isVideo ? MAX_REFERENCE_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
                return NextResponse.json({ error: `${file.name} is too large. Photos can be up to 20 MB and videos up to 14 MB.` }, { status: 400 });
            }
        }

        const readAsset = async (key: string) => {
            const asset = await readOrganizationAssetContent(key, auth);
            if (!asset) throw new StudioError("One of the chosen files is no longer available.");
            return asset;
        };

        const attachments: StudioReference[] = files.map((file, index) => ({
            id: `A${index + 1}`,
            label: `attached by the user now, file name "${file.name.slice(0, 80)}"`,
            kind: file.type.startsWith("video/") ? "video" : "image",
            load: async () => ({ buffer: Buffer.from(await file.arrayBuffer()), mimeType: file.type }),
        }));
        for (const key of assetKeys) {
            const asset = await readAsset(key);
            const kind = asset.mimeType.startsWith("video/") ? "video" : asset.mimeType.startsWith("image/") ? "image" : null;
            if (!kind) return NextResponse.json({ error: `${asset.fileName} is not a photo or video.` }, { status: 400 });
            attachments.push({
                id: `A${attachments.length + 1}`,
                label: `chosen by the user now from the institute's files, "${asset.fileName.slice(0, 80)}"`,
                kind,
                load: async () => asset,
            });
        }

        const history = readHistory(form.get("history"));
        const conversation: StudioTurn[] = history
            .map((entry) => ({
                role: entry.role === "assistant" ? ("assistant" as const) : ("user" as const),
                content: `${String(entry.content || "").slice(0, 700)}${entry.media?.id ? ` [made ${entry.media.type}: ${String(entry.media.title || "").slice(0, 80)}]` : ""}`.trim(),
            }))
            .filter((entry) => entry.content);
        const earlier: StudioReference[] = history
            .filter((entry) => entry.media?.id)
            .slice(-4)
            .reverse()
            .map((entry, index) => ({
                id: `M${index + 1}`,
                label: `${index === 0 ? "newest media" : "older media"} made in this chat, "${String(entry.media?.title || "untitled").slice(0, 80)}"`,
                kind: entry.media?.type === "video" ? "video" : "image",
                load: () => readAsset(`media:${entry.media?.id}`),
            }));

        const encoder = new TextEncoder();
        let open = true;
        const stream = new ReadableStream({
            async start(controller) {
                const send = (event: Record<string, unknown>) => {
                    if (open) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
                };
                // Keeps proxies from closing the connection while a video is being made.
                const heartbeat = setInterval(() => send({ type: "wait" }), 10_000);
                try {
                    const [organization, knowledge] = await Promise.all([
                        auth.organizationId ? prisma.organization.findUnique({ where: { id: auth.organizationId } }) : null,
                        Promise.race([
                            loadMediaKnowledgeContextForPrompt({ organizationId: auth.organizationId, prompt: message }),
                            new Promise<null>((resolve) => setTimeout(() => resolve(null), KNOWLEDGE_WAIT_MS)),
                        ]),
                    ]);
                    const people: StudioReference[] = (knowledge?.references || [])
                        .filter((item) => (item.type === "student" || item.type === "member") && item.sourceId && item.metadata?.photoUrl)
                        .slice(0, 4)
                        .map((item, index) => ({
                            id: `P${index + 1}`,
                            label: `saved photo of ${item.type === "student" ? "student" : "staff member"} ${item.title}`,
                            kind: "image",
                            load: () => readAsset(`${item.type === "student" ? "student-photo" : "member"}:${item.sourceId}`),
                        }));
                    const logo: StudioReference[] = organization?.logo
                        ? [{ id: "LOGO", label: "the institute's official logo", kind: "image", load: () => readAsset(`organization:${organization.id}`) }]
                        : [];
                    const references = [...attachments, ...earlier, ...people, ...logo];

                    const plan = await planStudioTurn({
                        apiKey,
                        message,
                        conversation,
                        attachments,
                        references,
                        organizationContext: organization ? buildOrganizationCreativeContext(organization) : "",
                        knowledge: knowledge?.knowledgeContext || "",
                    });
                    if (plan.action === "reply") {
                        send({ type: "reply", reply: plan.reply });
                        return;
                    }

                    send({ type: "making", kind: plan.action, title: plan.title, aspectRatio: plan.aspectRatio });
                    const made = await makeStudioMedia(apiKey, plan, references);
                    const saved = await prisma.generatedMedia.create({
                        data: {
                            organizationId: auth.organizationId,
                            userId: auth.userId,
                            mode: plan.references.length ? `${plan.action}_from_reference` : `text_to_${plan.action}`,
                            status: "generated",
                            type: plan.action,
                            prompt: message,
                            effectivePrompt: plan.brief,
                            style: "",
                            aspectRatio: plan.aspectRatio,
                            durationSec: made.durationSec,
                            organizationName: organization?.name || null,
                            assetUrl: made.assetUrl,
                        },
                    });
                    send({
                        type: "made",
                        reply: plan.reply,
                        media: { id: saved.id, type: plan.action, title: plan.title, assetUrl: made.assetUrl, aspectRatio: plan.aspectRatio, prompt: message },
                    });
                } catch (error) {
                    console.error("[media-chat]", error);
                    send({ type: "error", error: explain(error) });
                } finally {
                    clearInterval(heartbeat);
                    if (open) controller.close();
                    open = false;
                }
            },
            // The user left or pressed Stop. Work already paid for still finishes and lands in the Gallery.
            cancel() {
                open = false;
            },
        });

        return new Response(stream, {
            headers: {
                "Content-Type": "application/x-ndjson; charset=utf-8",
                "Cache-Control": "no-store, no-transform",
                "X-Accel-Buffering": "no",
            },
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[media-chat]", error);
        return NextResponse.json({ error: explain(error) }, { status: error instanceof StudioError ? 400 : 500 });
    }
}
