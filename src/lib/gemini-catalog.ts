import { isGeminiModelId } from "@/lib/gemini-models";

/** Asks Google which models our key can use, and whether one really answers. */

const API = "https://generativelanguage.googleapis.com/v1beta";
const TEST_TIMEOUT_MS = 45_000;

// A 1×1 PNG: enough to prove a model accepts pictures, which most of our calls send.
const TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export type GeminiCatalogModel = { id: string; name: string };
export type GeminiCatalog = { text: GeminiCatalogModel[]; image: GeminiCatalogModel[]; all: string[] };
export type GeminiModelCheck = { ok: true; servedBy: string | null } | { ok: false; error: string };

type ListedModel = { name?: string; displayName?: string; supportedGenerationMethods?: string[] };

const IMAGE_MODEL = /image|nano-banana/;
const NOT_FOR_TEXT = /image|banana|tts|live|audio|omni|transcribe|computer-use|robotics|embedding|customtools/;

/** Newest first: gemini-4 before gemini-3.8. Names without a number come first. */
function versionOf(id: string) {
    const match = id.match(/(\d+(?:\.\d+)?)/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function newestFirst(left: GeminiCatalogModel, right: GeminiCatalogModel) {
    const a = versionOf(left.id);
    const b = versionOf(right.id);
    return a === b ? left.id.localeCompare(right.id) : b > a ? 1 : -1;
}

async function readError(response: Response) {
    const payload = await response.json().catch(() => null);
    return String(payload?.error?.message || `Google answered with error ${response.status}.`).slice(0, 300);
}

export async function listGeminiModels(apiKey: string): Promise<GeminiCatalog> {
    const response = await fetch(`${API}/models?pageSize=1000`, {
        headers: { "x-goog-api-key": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(await readError(response));
    const payload = (await response.json()) as { models?: ListedModel[] };

    const usable = (payload.models || [])
        .filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
        .map((model) => {
            const id = String(model.name || "").replace(/^models\//, "");
            return { id, name: model.displayName || id };
        })
        .filter((model) => isGeminiModelId(model.id));

    return {
        text: usable.filter(({ id }) => id.startsWith("gemini-") && !NOT_FOR_TEXT.test(id)).sort(newestFirst),
        image: usable.filter(({ id }) => IMAGE_MODEL.test(id)).sort(newestFirst),
        all: (payload.models || []).map((model) => String(model.name || "").replace(/^models\//, "")),
    };
}

/** One real call, shaped like the ones the app makes. */
export async function checkGeminiModel(apiKey: string, id: string, kind: "text" | "image"): Promise<GeminiModelCheck> {
    const body = kind === "text"
        ? {
            contents: [{
                role: "user",
                parts: [
                    { text: 'Reply with this JSON only: {"ok": true}' },
                    { inline_data: { mime_type: "image/png", data: TINY_PNG } },
                ],
            }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
        }
        : {
            contents: [{ parts: [{ text: "A plain yellow circle on a white background. No text." }] }],
            generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        };

    try {
        const response = await fetch(`${API}/models/${encodeURIComponent(id)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify(body),
            cache: "no-store",
            signal: AbortSignal.timeout(TEST_TIMEOUT_MS),
        });
        if (!response.ok) return { ok: false, error: await readError(response) };

        const payload = await response.json();
        const parts: any[] = payload?.candidates?.[0]?.content?.parts || [];
        const answered = kind === "image"
            ? parts.some((part) => part?.inlineData?.data || part?.inline_data?.data)
            : parts.some((part) => String(part?.text || "").includes("{"));
        if (!answered) {
            return { ok: false, error: kind === "image" ? "It did not return a picture." : "It did not return an answer Nexora can read." };
        }
        const servedBy = String(payload?.modelVersion || "").replace(/^models\//, "");
        return { ok: true, servedBy: servedBy && servedBy !== id ? servedBy : null };
    } catch (error) {
        const timedOut = error instanceof Error && error.name === "TimeoutError";
        return { ok: false, error: timedOut ? "It took longer than 45 seconds." : "Google could not be reached." };
    }
}
