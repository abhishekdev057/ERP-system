import { GEMINI_TEXT_MODEL, parseGeminiJson } from "@/lib/gemini-policy";
import { assertSafeExternalUrl, fetchWithTimeout } from "@/lib/build-studio-network";
import type { ConnectionSecretConfig } from "@/lib/build-studio-vault";

export type GeneratedBuild = {
    html: string;
    css: string;
    javascript: string;
    summary: string;
    integrationRequirements: string[];
};

type GenerateInput = {
    prompt: string;
    project: { name: string; description: string | null; html: string; css: string; javascript: string; dataSources: string[] };
    organizationContext: string;
    provider: string;
    config?: ConnectionSecretConfig;
};

function systemPrompt(input: GenerateInput) {
    return `You are the senior product engineer inside Nexora Build Studio. Return ONLY valid JSON with this exact shape: {"html":"...","css":"...","javascript":"...","summary":"...","integrationRequirements":["..."]}.

Think in this order before generating: user workflow, real data source, tenant/role scope, integration boundary, empty/error/loading states, then interface. Build a polished, responsive browser app using plain HTML, CSS, and JavaScript. Do not include html/head/body/style/script tags. Do not use npm packages, imports, external scripts, inline event-handler attributes, eval, Function, document.cookie, localStorage secrets, or network requests. Use the provided window.Nexora.getData(resource) bridge when linked data is useful. Allowed resources: organization, students, operations, assets. Preserve useful existing behavior unless the user asks to replace it. Make the result accessible and mobile-friendly.

REAL-DATA CONTRACT (mandatory):
- Never invent sample records, counts, upload history, API responses, progress, logs, IDs, courses, subjects, or success states.
- Never simulate server work with setTimeout/setInterval, random values, or hard-coded activity feeds.
- A linked resource returning [] is a valid real empty state. Render an honest empty state with the next action; do not fill it with demo content.
- Only show data returned by window.Nexora.getData for a linked resource or values the user enters during this browser session.
- Browser-only buttons may filter, sort, navigate, open dialogs, and edit local drafts. Do not claim that a publish/upload/sync/database action succeeded when no server capability exists.
- If the request requires cookies, credentials, file transfer, external APIs, database writes, background jobs, privileged operations, or an unlinked resource, put each missing server capability in integrationRequirements and render that action disabled with a clear "Connection required" explanation.
- When integrationRequirements is non-empty, the summary must state that the preview is blocked from performing those operations. Do not disguise the limitation.

DATA USAGE:
- Call window.Nexora.getData only for resources present in Linked data below.
- Derive UI totals, filters, and status labels from returned data at runtime.
- The assets resource contains only completed organization uploads and may include classLevel and subject. Treat missing values as genuinely unclassified; never infer or invent them.
- Keep organization data inside the current organization scope; never add tenant or user selectors that imply cross-organization access.
- Every visible control must either perform a real browser interaction or be explicitly disabled with its requirement explained.

Organization context:
${input.organizationContext}

Project: ${input.project.name}
Description: ${input.project.description || "No description"}
Linked data: ${input.project.dataSources.join(", ") || "none"}

Current HTML:
${input.project.html}

Current CSS:
${input.project.css}

Current JavaScript:
${input.project.javascript}

User request:
${input.prompt}`;
}

function validateGenerated(value: GeneratedBuild) {
    if (!value || typeof value.html !== "string" || typeof value.css !== "string" || typeof value.javascript !== "string") {
        throw new Error("AI returned an incomplete build.");
    }
    const combined = `${value.html}\n${value.javascript}`;
    if (/<script\b/i.test(value.html) || /\beval\s*\(|\bnew\s+Function\b|document\.cookie/i.test(combined)) {
        throw new Error("AI output contained code that is not allowed in the preview sandbox.");
    }
    if (/\bsetTimeout\s*\(|\bsetInterval\s*\(|\bMath\.random\s*\(/i.test(value.javascript)) {
        throw new Error("AI output tried to simulate runtime data or server work. Build Studio requires real linked data and explicit integration requirements.");
    }
    return {
        html: value.html.slice(0, 250_000),
        css: value.css.slice(0, 250_000),
        javascript: value.javascript.slice(0, 250_000),
        summary: String(value.summary || "Build updated").slice(0, 500),
        integrationRequirements: Array.isArray(value.integrationRequirements)
            ? value.integrationRequirements.map((item) => String(item).trim()).filter(Boolean).slice(0, 12)
            : [],
    };
}

async function generateGemini(prompt: string, config?: ConnectionSecretConfig) {
    const apiKey = config?.apiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Gemini is not configured. Add a Gemini connection or configure GEMINI_API_KEY.");
    const model = config?.model || GEMINI_TEXT_MODEL;
    const baseUrl = config?.baseUrl || "https://generativelanguage.googleapis.com/v1beta";
    assertSafeExternalUrl(baseUrl);
    const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, "")}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.35 } }),
    }, 60_000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error?.message || `Gemini request failed (${response.status}).`);
    return payload?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
}

async function generateOpenAI(prompt: string, config: ConnectionSecretConfig, compatible = false) {
    if (!config.apiKey) throw new Error("This AI connection does not have an API key.");
    const baseUrl = config.baseUrl || "https://api.openai.com/v1";
    assertSafeExternalUrl(baseUrl);
    const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}`, ...(config.headers || {}) },
        body: JSON.stringify({ model: config.model || (compatible ? "default" : "gpt-5-mini"), messages: [{ role: "user", content: prompt }], ...(!compatible ? { response_format: { type: "json_object" } } : {}), temperature: 0.3 }),
    }, 60_000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error?.message || `AI request failed (${response.status}).`);
    return payload?.choices?.[0]?.message?.content || "";
}

async function generateAnthropic(prompt: string, config: ConnectionSecretConfig) {
    if (!config.apiKey) throw new Error("This Anthropic connection does not have an API key.");
    const baseUrl = config.baseUrl || "https://api.anthropic.com/v1";
    assertSafeExternalUrl(baseUrl);
    const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, "")}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": config.apiKey, "anthropic-version": "2023-06-01", ...(config.headers || {}) },
        body: JSON.stringify({ model: config.model || "claude-sonnet-4-5", max_tokens: 8192, messages: [{ role: "user", content: prompt }] }),
    }, 60_000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error?.message || `Anthropic request failed (${response.status}).`);
    return payload?.content?.filter((part: { type?: string }) => part.type === "text").map((part: { text?: string }) => part.text || "").join("") || "";
}

export async function generateBuild(input: GenerateInput): Promise<GeneratedBuild> {
    const prompt = systemPrompt(input);
    let raw = "";
    if (input.provider === "nexora-gemini" || input.provider === "gemini") raw = await generateGemini(prompt, input.config);
    else if (input.provider === "openai") raw = await generateOpenAI(prompt, input.config || {});
    else if (input.provider === "anthropic") raw = await generateAnthropic(prompt, input.config || {});
    else if (input.provider === "openai-compatible") raw = await generateOpenAI(prompt, input.config || {}, true);
    else throw new Error("This connection is not an AI provider.");
    return validateGenerated(parseGeminiJson<GeneratedBuild>(raw));
}
