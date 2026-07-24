import { GEMINI_TEXT_MODEL, parseGeminiJson } from "@/lib/gemini-policy";
import { assertSafeExternalUrl, fetchWithTimeout } from "@/lib/build-studio-network";
import type { ConnectionSecretConfig } from "@/lib/build-studio-vault";
import { compileBuildSourceFiles, getBuildSourceFiles, normalizeBuildSourceFiles, type BuildSourceFile } from "@/lib/build-studio";

export type GeneratedBuild = {
    files: BuildSourceFile[];
    html: string;
    css: string;
    javascript: string;
    summary: string;
    integrationRequirements: string[];
};

export type GenerateSyncFlow = {
    name: string;
    direction: "PULL" | "PUSH";
    resource: string;
    connectionName: string;
    connectionProvider: string;
    enabled: boolean;
};

type GenerateInput = {
    prompt: string;
    project: { name: string; description: string | null; html: string; css: string; javascript: string; sourceFiles?: unknown; dataSources: string[] };
    organizationContext: string;
    provider: string;
    config?: ConnectionSecretConfig;
    syncFlows?: GenerateSyncFlow[];
    hasSyncedData?: boolean;
};

function describeConnectedIntegrations(input: GenerateInput) {
    const flows = (input.syncFlows || []).filter((flow) => flow.enabled);
    if (!flows.length) {
        return "No external service (WhatsApp, SMS, email, payment, CRM, or any other outside channel) is connected to this project. Nexora has no built-in SMS or generic messaging gateway of its own.";
    }
    const lines = flows.map((flow) => {
        const direction = flow.direction === "PULL"
            ? `pulls data FROM "${flow.connectionName}" (${flow.connectionProvider}) into the synced resource`
            : `pushes "${flow.resource}" TO "${flow.connectionName}" (${flow.connectionProvider})`;
        return `- "${flow.name}": ${direction}.`;
    });
    return `The following real, already-configured Sync Flows connect this project to external services:\n${lines.join("\n")}\nA PULL flow's latest data is readable via window.Nexora.getData("synced") once it has run at least once (already reflected in "synced data available" below). A PUSH flow only runs from the Build Studio admin Connections panel, not from generated browser code — do not fabricate a client-side "Send" button that actually calls it; instead, if the UI needs to trigger a push, disable the action and explain it runs from Connections.`;
}

function systemPrompt(input: GenerateInput) {
    const currentFiles = getBuildSourceFiles(input.project);
    return `You are the senior product engineer inside Nexora Build Studio. Return ONLY valid JSON with this exact shape: {"files":[{"path":"index.html","language":"html","content":"..."},{"path":"src/styles.css","language":"css","content":"..."},{"path":"src/app.js","language":"javascript","content":"..."},{"path":"README.md","language":"markdown","content":"..."}],"summary":"...","integrationRequirements":["..."]}.

Think in this order before generating: user workflow, real data source, tenant/role scope, integration boundary, file plan, empty/error/loading states, then interface. Build a polished, responsive browser app using plain HTML, CSS, and JavaScript. Every file must be a real, coherent part of this project; do not add filler files. index.html is the preview entry and must not include html/head/body/style/script tags. JavaScript files are concatenated in path order, so do not use imports or exports. Do not use npm packages, external scripts, inline event-handler attributes, eval, Function, document.cookie, localStorage secrets, or network requests. You may add JSON, Markdown, and additional HTML/CSS/JS files only when the requested scope needs them. Use the provided window.Nexora.getData(resource) bridge when linked data is useful. Allowed resources: organization, students, operations, assets, members, books, media, and synced (synced only when a PULL Sync Flow is connected — see Connected integrations below). Preserve useful existing files and behavior unless the user asks to replace them. Make the result accessible and mobile-friendly.

REAL-DATA CONTRACT (mandatory):
- Never invent sample records, counts, upload history, API responses, progress, logs, IDs, courses, subjects, or success states.
- Never simulate server work with setTimeout/setInterval, random values, or hard-coded activity feeds.
- A linked resource returning [] is a valid real empty state. Render an honest empty state with the next action; do not fill it with demo content.
- Only show data returned by window.Nexora.getData for a linked resource or values the user enters during this browser session.
- Browser-only buttons may filter, sort, navigate, open dialogs, and edit local drafts. Do not claim that a publish/upload/sync/database action succeeded when no server capability exists.
- If the request requires cookies, credentials, file transfer, external APIs, database writes, background jobs, privileged operations, or an unlinked resource, put each missing server capability in integrationRequirements and render that action disabled with a clear "Connection required" explanation.
- When integrationRequirements is non-empty, the summary must state that the preview is blocked from performing those operations. Do not disguise the limitation.
- SCOPE HONESTY: Keep the app's assumed capabilities limited to what this project actually has — the resources listed as Linked data, plus whatever appears in Connected integrations below. Never assume, invent, or take for granted an external channel (SMS, WhatsApp, email, payment, CRM, or any other outside service) is available unless it is explicitly listed there; Nexora itself has no built-in SMS or generic messaging gateway. If the user's request needs something outside this real scope, put it in integrationRequirements and explain plainly that it needs a new Connection + Sync Flow added in Build Studio, rather than building a fake working version of it.

Connected integrations (real, grounded — treat as the only external services this project can reference):
${describeConnectedIntegrations(input)}

DATA USAGE:
- Call window.Nexora.getData only for resources present in Linked data below (plus "synced" when Connected integrations above lists an enabled PULL flow).
- Derive UI totals, filters, and status labels from returned data at runtime.
- The assets resource contains only completed organization uploads and may include classLevel and subject. Treat missing values as genuinely unclassified; never infer or invent them.
- The members resource is the organization's staff directory (name, role, designation) — never expose salary or personal contact fields, they are not provided.
- Keep organization data inside the current organization scope; never add tenant or user selectors that imply cross-organization access.
- Every visible control must either perform a real browser interaction or be explicitly disabled with its requirement explained.

Organization context:
${input.organizationContext}

Project: ${input.project.name}
Description: ${input.project.description || "No description"}
Linked data: ${input.project.dataSources.join(", ") || "none"}
Synced data available: ${input.hasSyncedData ? "yes — call window.Nexora.getData(\"synced\") for the latest pulled payload" : "no PULL flow has synced data yet"}

Current saved project files:
${JSON.stringify(currentFiles)}

User request:
${input.prompt}`;
}

function validateGenerated(value: GeneratedBuild) {
    if (!value || !Array.isArray(value.files)) {
        throw new Error("AI returned an incomplete build.");
    }
    const files = normalizeBuildSourceFiles(value.files);
    const compiled = compileBuildSourceFiles(files);
    const combined = `${compiled.html}\n${compiled.javascript}`;
    if (/<script\b/i.test(compiled.html) || /\beval\s*\(|\bnew\s+Function\b|document\.cookie/i.test(combined)) {
        throw new Error("AI output contained code that is not allowed in the preview sandbox.");
    }
    if (/\bsetTimeout\s*\(|\bsetInterval\s*\(|\bMath\.random\s*\(/i.test(compiled.javascript)) {
        throw new Error("AI output tried to simulate runtime data or server work. Build Studio requires real linked data and explicit integration requirements.");
    }
    return {
        files,
        html: compiled.html,
        css: compiled.css,
        javascript: compiled.javascript,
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
