import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import { checkGeminiModel, listGeminiModels, type GeminiCatalog, type GeminiModelCheck } from "@/lib/gemini-catalog";
import {
    DEFAULT_GEMINI_MODELS,
    GEMINI_MODELS_SETTING_KEY,
    GEMINI_MODEL_SLOTS,
    getGeminiModels,
    isGeminiModelId,
    saveGeminiModels,
    type GeminiModels,
    type GeminiModelSlot,
} from "@/lib/gemini-models";
import { GEMINI_EMBEDDING_MODEL, GEMINI_VIDEO_MODEL } from "@/lib/gemini-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const kindOf = (slot: GeminiModelSlot) => (slot.startsWith("image") ? "image" : "text");

function failure(error: unknown, message: string) {
    if (error instanceof Response) return error;
    console.error(message, error);
    return NextResponse.json({ error: message }, { status: 500 });
}

/** Checks each model once, even when two slots share it. */
async function checkSlots(apiKey: string, models: GeminiModels, slots: GeminiModelSlot[]) {
    const running = new Map<string, Promise<GeminiModelCheck>>();
    const results = await Promise.all(slots.map(async (slot) => {
        const key = `${kindOf(slot)}:${models[slot]}`;
        if (!running.has(key)) running.set(key, checkGeminiModel(apiKey, models[slot], kindOf(slot)));
        return [slot, await running.get(key)!] as const;
    }));
    return Object.fromEntries(results) as Partial<Record<GeminiModelSlot, GeminiModelCheck>>;
}

export async function GET() {
    try {
        await requireAdmin();
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        const [models, saved, catalog] = await Promise.all([
            getGeminiModels(),
            prisma.systemSetting.findUnique({ where: { key: GEMINI_MODELS_SETTING_KEY } }).catch(() => null),
            apiKey
                ? listGeminiModels(apiKey).catch((error: unknown) => ({ error: error instanceof Error ? error.message : "Google could not be reached." }))
                : Promise.resolve({ error: "No Gemini key is set on the server." }),
        ]);
        const list: GeminiCatalog | null = "error" in catalog ? null : catalog;

        return NextResponse.json({
            models,
            defaults: DEFAULT_GEMINI_MODELS,
            options: { text: list?.text || [], image: list?.image || [] },
            listError: "error" in catalog ? catalog.error : null,
            fixed: {
                video: { id: GEMINI_VIDEO_MODEL, available: list ? list.all.includes(GEMINI_VIDEO_MODEL) : null },
                search: { id: GEMINI_EMBEDDING_MODEL, available: list ? list.all.includes(GEMINI_EMBEDDING_MODEL) : null },
            },
            updatedAt: saved?.updatedAt || null,
            updatedByName: saved?.updatedByName || null,
        });
    } catch (error) {
        return failure(error, "The Gemini settings could not be loaded.");
    }
}

/** Tests the text models in use now. Picture models are left out because each test is charged. */
export async function POST() {
    try {
        await requireAdmin();
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) return NextResponse.json({ error: "No Gemini key is set on the server." }, { status: 503 });
        return NextResponse.json({ checks: await checkSlots(apiKey, await getGeminiModels(), ["text", "textFallback"]) });
    } catch (error) {
        return failure(error, "The models could not be checked.");
    }
}

/** Saves a new choice, but only after every changed model has answered a real call. */
export async function PUT(request: Request) {
    try {
        await requireAdmin();
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) return NextResponse.json({ error: "No Gemini key is set on the server." }, { status: 503 });

        const body = (await request.json().catch(() => null)) as Partial<Record<GeminiModelSlot, unknown>> | null;
        const next = {} as GeminiModels;
        for (const slot of GEMINI_MODEL_SLOTS) {
            const id = body?.[slot];
            if (!isGeminiModelId(id)) return NextResponse.json({ error: "Choose a model for every job." }, { status: 400 });
            next[slot] = id;
        }

        const current = await getGeminiModels();
        const changed = GEMINI_MODEL_SLOTS.filter((slot) => next[slot] !== current[slot]);
        if (changed.length === 0) return NextResponse.json({ models: current, checks: {} });

        const checks = await checkSlots(apiKey, next, changed);
        if (changed.some((slot) => !checks[slot]?.ok)) {
            return NextResponse.json({ error: "Nothing was changed: a model you chose did not work.", checks }, { status: 422 });
        }

        const session = await getServerSession(authOptions);
        const updatedByName = session?.user?.name || session?.user?.email || null;
        await saveGeminiModels(next, updatedByName);
        return NextResponse.json({ models: next, checks, updatedAt: new Date().toISOString(), updatedByName });
    } catch (error) {
        return failure(error, "The Gemini settings could not be saved.");
    }
}
