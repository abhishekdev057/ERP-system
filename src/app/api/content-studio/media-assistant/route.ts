import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { enforceToolAccess } from "@/lib/api-auth";
import {
    buildGeminiRateLimitMessage,
    getGeminiUsageSummary,
    parseGeminiRateLimitInfo,
    recordGeminiUsage,
    setGeminiRateBlocked,
} from "@/lib/gemini-usage";
import { loadMediaKnowledgeContextForPrompt } from "@/lib/media-rag";
import { classifyMediaPromptRoute } from "@/lib/media-prompt-router";
import { buildOrganizationAiContext } from "@/lib/organization-profile";
import { prisma } from "@/lib/prisma";
import {
    buildGroundedPrompt,
    parseGeminiJson,
} from "@/lib/gemini-policy";
import { getGeminiModels } from "@/lib/gemini-models";

export const dynamic = "force-dynamic";

type AssistantRequestBody = {
    message?: string;
    mode?: "text_to_image" | "text_to_video" | "image_from_reference" | "video_from_reference";
    conversation?: Array<{
        role?: "user" | "assistant";
        content?: string;
    }>;
};

type AssistantResponseSection = {
    title?: string;
    body?: string;
    tone?: "neutral" | "info" | "warning" | "success";
};

type AssistantClarificationOption = {
    question?: string;
    options?: string[];
};

type NormalizedClarificationOption = {
    question: string;
    options: string[];
};

function messageNeedsKnowledgeContext(message: string): boolean {
    const normalized = String(message || "").toLowerCase();
    return Boolean(normalized.trim());
}

function formatKnowledgeLabel(type: string | undefined) {
    switch (type) {
        case "organization":
            return "Institute";
        case "member":
            return "Staff";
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
        default:
            return "Knowledge";
    }
}

function buildKnowledgeFactBlock(reference: {
    citationId?: string;
    type?: string;
    title?: string;
    summary?: string;
    metadata?: Record<string, unknown>;
}) {
    const citation = reference.citationId ? `[${reference.citationId}] ` : "";
    const metadata =
        reference.metadata && typeof reference.metadata === "object"
            ? reference.metadata
            : null;

    if (!metadata) {
        return `${citation}${formatKnowledgeLabel(reference.type)} · ${reference.title}: ${reference.summary}`;
    }

    if (reference.type === "student") {
        return [
            `${citation}Student · ${reference.title}`,
            typeof metadata.studentCode === "string" && metadata.studentCode ? `ID ${metadata.studentCode}` : "",
            typeof metadata.guardianName === "string" && metadata.guardianName ? `Guardian ${metadata.guardianName}` : "",
            typeof metadata.phone === "string" && metadata.phone ? `Student phone ${metadata.phone}` : "",
            typeof metadata.parentPhone === "string" && metadata.parentPhone ? `Parent phone ${metadata.parentPhone}` : "",
            typeof metadata.email === "string" && metadata.email ? `Email ${metadata.email}` : "",
            typeof metadata.classLevel === "string" && metadata.classLevel ? `Class ${metadata.classLevel}` : "",
            typeof metadata.courseEnrolled === "string" && metadata.courseEnrolled ? `Course ${metadata.courseEnrolled}` : "",
            typeof metadata.batchId === "string" && metadata.batchId ? `Batch ${metadata.batchId}` : "",
            typeof metadata.totalFees === "number" ? `Total fees INR ${metadata.totalFees}` : "",
            typeof metadata.pendingFees === "number" ? `Pending fees INR ${metadata.pendingFees}` : "",
            typeof metadata.location === "string" && metadata.location ? `Location ${metadata.location}` : "",
        ]
            .filter(Boolean)
            .join(" · ");
    }

    if (reference.type === "member") {
        return [
            `${citation}Staff · ${reference.title}`,
            typeof metadata.designation === "string" && metadata.designation ? `Designation ${metadata.designation}` : "",
            typeof metadata.phone === "string" && metadata.phone ? `Phone ${metadata.phone}` : "",
            typeof metadata.email === "string" && metadata.email ? `Email ${metadata.email}` : "",
            reference.summary || "",
        ]
            .filter(Boolean)
            .join(" · ");
    }

    return `${citation}${formatKnowledgeLabel(reference.type)} · ${reference.title}: ${reference.summary}`;
}

function sanitizeInlineText(value: unknown, maxLength: number) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function normalizeSection(section: AssistantResponseSection) {
    const title = sanitizeInlineText(section?.title, 90);
    const body = String(section?.body || "")
        .replace(/\r/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 1200);
    const tone = ["neutral", "info", "warning", "success"].includes(String(section?.tone || ""))
        ? (section?.tone as "neutral" | "info" | "warning" | "success")
        : "neutral";

    if (!title || !body) return null;
    return { title, body, tone };
}

function normalizeClarificationOption(
    entry: AssistantClarificationOption,
): NormalizedClarificationOption | null {
    const question = sanitizeInlineText(entry?.question, 140);
    const options = Array.isArray(entry?.options)
        ? entry.options
              .map((option) => sanitizeInlineText(option, 70))
              .filter(Boolean)
              .slice(0, 5)
        : [];

    if (!question || options.length < 2) return null;
    return { question, options };
}

function extractJsonObject(input: string): string {
    const trimmed = String(input || "").trim();
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");

    if (start === -1 || end === -1 || end < start) {
        throw new Error("Model did not return valid JSON.");
    }

    return trimmed.slice(start, end + 1);
}

export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("media-studio");
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return NextResponse.json(
                { error: "GEMINI_API_KEY is missing, so AI chat cannot run." },
                { status: 500 }
            );
        }

        const body = (await request.json().catch(() => ({}))) as AssistantRequestBody;
        const message = sanitizeInlineText(body.message, 2400);
        const mode = sanitizeInlineText(body.mode || "text_to_image", 60);
        const conversation = Array.isArray(body.conversation)
            ? body.conversation
                  .map((entry) => ({
                      role: entry?.role === "assistant" ? "assistant" : "user",
                      content: sanitizeInlineText(entry?.content, 420),
                  }))
                  .filter((entry) => entry.content)
                  .slice(-6)
            : [];

        if (!message) {
            return NextResponse.json({ error: "message is required." }, { status: 400 });
        }

        const organization = auth.organizationId
            ? await prisma.organization.findUnique({
                  where: { id: auth.organizationId },
                  select: {
                      name: true,
                      orgType: true,
                      tagline: true,
                      description: true,
                      location: true,
                      audienceSummary: true,
                      boards: true,
                      classLevels: true,
                      subjects: true,
                      languages: true,
                      documentTypes: true,
                      workflowNeeds: true,
                      creativeNeeds: true,
                      aiGoals: true,
                      brandTone: true,
                      notesForAI: true,
                  },
              })
            : null;

        const organizationContext = organization
            ? buildOrganizationAiContext({
                  name: organization.name,
                  orgType: organization.orgType,
                  tagline: organization.tagline,
                  description: organization.description,
                  location: organization.location,
                  audienceSummary: organization.audienceSummary,
                  boards: organization.boards,
                  classLevels: organization.classLevels,
                  subjects: organization.subjects,
                  languages: organization.languages,
                  documentTypes: organization.documentTypes,
                  workflowNeeds: organization.workflowNeeds,
                  creativeNeeds: organization.creativeNeeds,
                  aiGoals: organization.aiGoals,
                  brandTone: organization.brandTone,
                  notesForAI: organization.notesForAI,
              })
            : "Institute profile is not fully available.";

        const knowledge = messageNeedsKnowledgeContext(message)
            ? await loadMediaKnowledgeContextForPrompt({
                  organizationId: auth.organizationId,
                  prompt: message,
              })
            : {
                  references: [],
                  knowledgeContext: "",
                  availableBookCount: 0,
                  availableDocumentCount: 0,
                  availableMemberCount: 0,
                  availableStudentCount: 0,
                  availableGeneratedMediaCount: 0,
                  availableScheduleCount: 0,
                  availableWhiteboardCount: 0,
                  totalIndexedItems: 0,
                  indexSummary: null,
              };
        const routing = classifyMediaPromptRoute({
            prompt: message,
            currentMode:
                mode === "text_to_video" ||
                mode === "image_from_reference" ||
                mode === "video_from_reference"
                    ? (mode as "text_to_video" | "image_from_reference" | "video_from_reference")
                    : "text_to_image",
        });

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
            model: (await getGeminiModels()).text,
            generationConfig: {
                temperature: 0.45,
                responseMimeType: "application/json",
            },
        });

        const conversationBlock = conversation.length
            ? conversation
                  .map((entry) => `${entry.role === "assistant" ? "Assistant" : "User"}: ${entry.content}`)
                  .join("\n")
            : "No prior conversation.";

        const knowledgeBlock = knowledge.references.length
            ? knowledge.references
                  .map((reference) => buildKnowledgeFactBlock(reference))
                  .join("\n")
            : "No highly relevant knowledge hit was found for this message.";

        const prompt = buildGroundedPrompt({
            role: "You are the institute's media copilot inside Nexora Media Studio.",
            context: [
                `Institute profile:\n${organizationContext}`,
                `Retrieved organization sources:\n${knowledgeBlock}`,
                `Conversation history:\n${conversationBlock}`,
                `Current generation mode: ${mode}`,
                `Prompt-routing signal: ${routing.action} using ${routing.mode}. Reason: ${routing.reason}`,
            ].join("\n\n"),
            rules: [
                "Reply in the same language and conversational style as the user whenever possible.",
                "Help with organization knowledge questions and with improving or planning media-generation briefs.",
                "Do not claim that a book, PDF, document, whiteboard, person record, or media item contains something unless a retrieved [S#] source supports it.",
                "For a creative request, suggestions may be imaginative but organization facts must remain grounded.",
                "If the request is ambiguous or one critical detail is missing, ask one to three focused clarification questions.",
                "Whenever a missing detail has a natural small set of concrete choices — especially ones you can ground in the institute profile above (which board, which class level, which language, the brand tone, whether to show the logo, aspect ratio/orientation, a color mood) — put it in clarificationOptions as 2 to 5 short concrete labels the user can tap instead of typing, rather than only asking an open question.",
                "Use plain clarificationQuestions only for details you genuinely cannot offer discrete choices for, such as an exact date, time, amount, or name.",
                "Never invent a specific date, time, venue, phone number, price, or other fact that was not given to you — ask for it instead of guessing.",
                "Keep the answer concise, practical, and cleanly structured.",
            ],
            outputContract: `Return one strict JSON object only:\n{\n  "reply": "short top-level answer with [S#] citations where applicable",\n  "suggestedPrompt": "creative prompt or empty string",\n  "answerMode": "answer or clarify",\n  "clarificationQuestions": ["open-ended question needing free text, e.g. exact date"],\n  "clarificationOptions": [{"question":"short question","options":["option A","option B","option C"]}],\n  "sections": [{"title":"What I found","body":"grounded answer","tone":"neutral"}]\n}`,
            task: `Respond to the latest user message:\n${message}`,
        });

        await recordGeminiUsage(
            mode === "image_brand_strict" ? "social_publish_copy" : "assistant_chat"
        );
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const parsed = parseGeminiJson<{
            reply?: string;
            suggestedPrompt?: string;
            answerMode?: "answer" | "clarify";
            clarificationQuestions?: string[];
            clarificationOptions?: AssistantClarificationOption[];
            sections?: AssistantResponseSection[];
        }>(response.text());

        const reply = sanitizeInlineText(parsed.reply, 2200);
        const suggestedPrompt = sanitizeInlineText(parsed.suggestedPrompt, 900);
        const answerMode = parsed.answerMode === "clarify" ? "clarify" : "answer";
        const clarificationQuestions = Array.isArray(parsed.clarificationQuestions)
            ? parsed.clarificationQuestions
                  .map((question) => sanitizeInlineText(question, 180))
                  .filter(Boolean)
                  .slice(0, 3)
            : [];
        const clarificationOptions = Array.isArray(parsed.clarificationOptions)
            ? parsed.clarificationOptions
                  .map(normalizeClarificationOption)
                  .filter((entry): entry is NormalizedClarificationOption => Boolean(entry))
                  .slice(0, 3)
            : [];
        const sections = Array.isArray(parsed.sections)
            ? parsed.sections.map(normalizeSection).filter(Boolean)
            : [];

        if (!reply) {
            throw new Error("Gemini did not return a usable assistant reply.");
        }

        return NextResponse.json({
            success: true,
            reply,
            suggestedPrompt,
            answerMode,
            clarificationQuestions,
            clarificationOptions,
            sections,
            knowledgeReferences: knowledge.references,
            recommendedAction: routing.action,
            recommendedMode: routing.mode,
            routingConfidence: routing.confidence,
            routingReason: routing.reason,
            availableBookCount: knowledge.availableBookCount,
            availableDocumentCount: knowledge.availableDocumentCount,
            availableMemberCount: knowledge.availableMemberCount,
            availableStudentCount: knowledge.availableStudentCount,
            availableGeneratedMediaCount: knowledge.availableGeneratedMediaCount,
            availableScheduleCount: knowledge.availableScheduleCount,
            availableWhiteboardCount: knowledge.availableWhiteboardCount,
            totalIndexedItems: knowledge.totalIndexedItems,
            indexSummary: knowledge.indexSummary,
            usage: await getGeminiUsageSummary(),
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("Failed to run media assistant:", error);
        const rateLimit = parseGeminiRateLimitInfo(error);
        if (rateLimit.isRateLimited) {
            const message = buildGeminiRateLimitMessage(rateLimit);
            await setGeminiRateBlocked({
                retryAfterSeconds: rateLimit.retryAfterSeconds,
                reason: message,
                isDailyQuota: rateLimit.isDailyQuota,
            });
            return NextResponse.json(
                {
                    error: message,
                    rateLimited: true,
                    usage: await getGeminiUsageSummary(),
                },
                { status: 429 }
            );
        }
        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : "Failed to run media assistant",
                usage: await getGeminiUsageSummary(),
            },
            { status: 500 }
        );
    }
}
