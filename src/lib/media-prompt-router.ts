export type MediaMode =
    | "text_to_image"
    | "text_to_video"
    | "image_from_reference"
    | "video_from_reference";

export type MediaInteractionMode = "auto" | "generate" | "chat";

export type MediaPromptAction = "generate" | "chat";

export type MediaPromptRoute = {
    action: MediaPromptAction;
    mode: MediaMode;
    confidence: "high" | "medium" | "low";
    label: string;
    reason: string;
};

type ClassifyMediaPromptOptions = {
    prompt: string;
    currentMode: MediaMode;
    hasReferenceFile?: boolean;
    hasVisualAttachments?: boolean;
};

const VISUAL_ACTION_TERMS = [
    "generate",
    "create",
    "make",
    "design",
    "draw",
    "render",
    "build",
    "craft",
    "compose",
    "banao",
    "bnao",
    "bna do",
    "bana do",
    "banado",
    "tayar karo",
    "tayyar karo",
];

const VISUAL_OUTPUT_TERMS = [
    "poster",
    "banner",
    "thumbnail",
    "brochure",
    "cover",
    "folder cover",
    "flyer",
    "creative",
    "visual",
    "graphic",
    "ad",
    "advert",
    "campaign",
    "social post",
    "instagram post",
    "instagram creative",
    "image",
    "photo",
    "background",
    "mockup",
    "artwork",
    "logo placement",
];

const VIDEO_TERMS = [
    "video",
    "reel",
    "motion",
    "promo clip",
    "teaser",
    "animation",
    "story video",
    "short video",
    "video ad",
    "video promo",
    "motion poster",
    "youtube short",
    "instagram reel",
    "youtube shorts",
    "instagram story video",
    "whatsapp status video",
];

const IMAGE_PRIORITY_TERMS = [
    "poster",
    "banner",
    "thumbnail",
    "flyer",
    "brochure",
    "cover",
    "folder cover",
    "social post",
    "instagram post",
    "creative",
    "graphic",
    "image",
    "photo",
    "logo",
];

const CHAT_QUERY_TERMS = [
    "who",
    "what",
    "which",
    "where",
    "when",
    "why",
    "how",
    "tell me",
    "show me",
    "find",
    "search",
    "summarize",
    "explain",
    "list",
    "count",
    "inside",
    "details",
    "document",
    "pdf",
    "book",
    "library",
    "student",
    "member",
    "staff",
    "fees",
    "pending fees",
    "phone",
    "email",
    "guardian",
    "batch",
    "course",
    "timeline",
    "remark",
    "followup",
    "follow-up",
    "kaun",
    "kya",
    "kaise",
    "kab",
    "kitna",
    "kis",
    "batao",
    "samjhao",
    "dikhao",
    "kitne",
];

const PROMPT_HELP_TERMS = [
    "prompt",
    "prompt ko improve",
    "prompt improve",
    "refine",
    "rewrite",
    "better brief",
    "caption",
    "copy idea",
    "campaign idea",
    "creative idea",
    "strategy",
];

function countMatches(normalized: string, terms: string[]) {
    const text = ` ${normalized} `;
    return terms.reduce(
        (count, term) => (matchesPromptTerm(text, term) ? count + 1 : count),
        0
    );
}

function escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const termPatternCache = new Map<string, RegExp>();

function getTermPattern(term: string) {
    const normalizedTerm = term.trim().toLowerCase();
    const cached = termPatternCache.get(normalizedTerm);
    if (cached) return cached;

    const phrase = normalizedTerm
        .split(/\s+/)
        .filter(Boolean)
        .map(escapeRegExp)
        .join("[\\s_-]+");
    const pattern = new RegExp(`(^|[^a-z0-9])${phrase}(?=$|[^a-z0-9])`, "i");
    termPatternCache.set(normalizedTerm, pattern);
    return pattern;
}

function matchesPromptTerm(normalizedWithPadding: string, term: string) {
    const normalizedTerm = term.trim().toLowerCase();
    if (!normalizedTerm) return false;
    return getTermPattern(normalizedTerm).test(normalizedWithPadding);
}

function inferRecommendedMode(options: ClassifyMediaPromptOptions): MediaMode {
    const normalized = String(options.prompt || "").toLowerCase();
    const wantsVideo = countMatches(normalized, VIDEO_TERMS) > 0;
    const wantsImage = countMatches(normalized, IMAGE_PRIORITY_TERMS) > 0;

    if (options.hasReferenceFile || options.currentMode === "image_from_reference" || options.currentMode === "video_from_reference") {
        if (wantsImage && !wantsVideo) return "image_from_reference";
        return wantsVideo ? "video_from_reference" : "image_from_reference";
    }

    if (wantsImage && !wantsVideo) {
        return "text_to_image";
    }

    return wantsVideo ? "text_to_video" : "text_to_image";
}

export function classifyMediaPromptRoute(
    options: ClassifyMediaPromptOptions
): MediaPromptRoute {
    const prompt = String(options.prompt || "").trim();
    const normalized = prompt.toLowerCase();
    const recommendedMode = inferRecommendedMode(options);
    const visualVerbHits = countMatches(normalized, VISUAL_ACTION_TERMS);
    const visualOutputHits = countMatches(normalized, VISUAL_OUTPUT_TERMS);
    const videoHits = countMatches(normalized, VIDEO_TERMS);
    const questionHits = countMatches(normalized, CHAT_QUERY_TERMS);
    const promptHelpHits = countMatches(normalized, PROMPT_HELP_TERMS);
    const explicitQuestion =
        normalized.includes("?") ||
        /^(who|what|which|where|when|why|how|kaun|kya|kaise|kab|kitna|kis)\b/.test(
            normalized
        );
    const wantsVisualGeneration =
        visualVerbHits + visualOutputHits + videoHits >= 2 ||
        ((visualOutputHits > 0 || videoHits > 0) && visualVerbHits > 0) ||
        (Boolean(options.hasReferenceFile) && !explicitQuestion);
    const wantsKnowledgeAnswer =
        questionHits > 0 || explicitQuestion || (promptHelpHits === 0 && /^(find|show|tell|list)\b/.test(normalized));
    const wantsPromptHelp =
        promptHelpHits > 0 && !wantsVisualGeneration;

    if (!prompt) {
        return {
            action: "generate",
            mode: recommendedMode,
            confidence: "low",
            label: "Auto waiting",
            reason: "The prompt is empty, so the studio will wait for a clearer ask.",
        };
    }

    if (wantsPromptHelp) {
        return {
            action: "chat",
            mode: recommendedMode,
            confidence: "medium",
            label: "Auto will reply in chat",
            reason: "This looks like prompt cleanup or creative guidance rather than direct generation.",
        };
    }

    if (wantsVisualGeneration && !wantsKnowledgeAnswer) {
        return {
            action: "generate",
            mode: recommendedMode,
            confidence: "high",
            label:
                recommendedMode === "text_to_video" ||
                recommendedMode === "video_from_reference"
                    ? "Auto will generate video"
                    : "Auto will generate image",
            reason: "The prompt reads like a direct creative brief with strong visual-output cues.",
        };
    }

    if (wantsKnowledgeAnswer && !wantsVisualGeneration) {
        return {
            action: "chat",
            mode: recommendedMode,
            confidence: "high",
            label: "Auto will reply in chat",
            reason: "The prompt reads like a factual or advisory question that should be answered in text first.",
        };
    }

    if (wantsVisualGeneration) {
        return {
            action: "generate",
            mode: recommendedMode,
            confidence: "medium",
            label:
                recommendedMode === "text_to_video" ||
                recommendedMode === "video_from_reference"
                    ? "Auto leans toward video generation"
                    : "Auto leans toward image generation",
            reason: "The prompt mixes guidance and creative output, but visual-generation intent is still stronger.",
        };
    }

    return {
        action: "chat",
        mode: recommendedMode,
        confidence: "medium",
        label: "Auto will reply in chat",
        reason: "The prompt looks more like a text conversation than a direct generation brief.",
    };
}
