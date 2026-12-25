import { prisma } from "@/lib/prisma";
import {
    GEMINI_IMAGE_FALLBACK_MODEL,
    GEMINI_IMAGE_MODEL,
    GEMINI_TEXT_FALLBACK_MODEL,
    GEMINI_TEXT_MODEL,
} from "@/lib/gemini-policy";

/** The models a system admin can switch at /admin/settings. */
export type GeminiModels = {
    text: string;
    textFallback: string;
    image: string;
    imageFallback: string;
};
export type GeminiModelSlot = keyof GeminiModels;

export const GEMINI_MODEL_SLOTS: GeminiModelSlot[] = ["text", "textFallback", "image", "imageFallback"];
export const GEMINI_MODELS_SETTING_KEY = "gemini-models";

export const DEFAULT_GEMINI_MODELS: GeminiModels = {
    text: GEMINI_TEXT_MODEL,
    textFallback: GEMINI_TEXT_FALLBACK_MODEL,
    image: GEMINI_IMAGE_MODEL,
    imageFallback: GEMINI_IMAGE_FALLBACK_MODEL,
};

const CACHE_MS = 30_000;
const store = globalThis as unknown as { nexoraGeminiModels?: { models: GeminiModels; expiresAt: number } };

export function isGeminiModelId(value: unknown): value is string {
    return typeof value === "string" && /^[a-z0-9][a-z0-9.-]{2,79}$/.test(value);
}

function withDefaults(value: unknown): GeminiModels {
    const saved = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const models = { ...DEFAULT_GEMINI_MODELS };
    for (const slot of GEMINI_MODEL_SLOTS) {
        const id = saved[slot];
        if (isGeminiModelId(id)) models[slot] = id;
    }
    return models;
}

/**
 * The models to use right now: what the admin saved, or the defaults.
 * A database problem never blocks an AI call; the last known choice is used.
 */
export async function getGeminiModels(): Promise<GeminiModels> {
    const cached = store.nexoraGeminiModels;
    if (cached && cached.expiresAt > Date.now()) return cached.models;

    let models = cached?.models || DEFAULT_GEMINI_MODELS;
    try {
        const row = await prisma.systemSetting.findUnique({ where: { key: GEMINI_MODELS_SETTING_KEY } });
        models = withDefaults(row?.value);
    } catch (error) {
        console.error("Could not read the saved Gemini models; using the last known ones.", error);
    }
    store.nexoraGeminiModels = { models, expiresAt: Date.now() + CACHE_MS };
    return models;
}

/** Text model first, then its backup, without repeats. */
export async function getGeminiTextModels(): Promise<string[]> {
    const { text, textFallback } = await getGeminiModels();
    return Array.from(new Set([text, textFallback]));
}

export async function saveGeminiModels(models: GeminiModels, updatedByName: string | null) {
    await prisma.systemSetting.upsert({
        where: { key: GEMINI_MODELS_SETTING_KEY },
        create: { key: GEMINI_MODELS_SETTING_KEY, value: models, updatedByName },
        update: { value: models, updatedByName },
    });
    store.nexoraGeminiModels = { models, expiresAt: Date.now() + CACHE_MS };
}
