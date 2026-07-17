import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export type ConnectionSecretConfig = {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
    headers?: Record<string, string>;
    cookie?: string;
    authCheckPath?: string;
    keepAlivePath?: string;
    sessionExpiresAt?: string;
    nativeCmsV4?: boolean;
    workflow?: Record<string, unknown>;
};

function getKey() {
    const secret = process.env.NEXORA_VAULT_KEY || process.env.NEXTAUTH_SECRET;
    if (!secret || secret.length < 16) {
        throw new Error("Credential vault is unavailable. Configure NEXORA_VAULT_KEY or NEXTAUTH_SECRET.");
    }
    return createHash("sha256").update(secret).digest();
}

export function encryptConnectionConfig(config: ConnectionSecretConfig) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(config), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptConnectionConfig(payload: string): ConnectionSecretConfig {
    const [version, ivRaw, tagRaw, encryptedRaw] = payload.split(".");
    if (version !== "v1" || !ivRaw || !tagRaw || !encryptedRaw) throw new Error("Invalid vault payload.");
    const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivRaw, "base64url"));
    decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedRaw, "base64url")),
        decipher.final(),
    ]).toString("utf8");
    return JSON.parse(decrypted) as ConnectionSecretConfig;
}

export function maskConnectionConfig(config: ConnectionSecretConfig) {
    return {
        baseUrl: config.baseUrl || null,
        model: config.model || null,
        hasApiKey: Boolean(config.apiKey),
        apiKeyHint: config.apiKey ? `••••${config.apiKey.slice(-4)}` : null,
        headerKeys: Object.keys(config.headers || {}),
        hasCookie: Boolean(config.cookie),
    };
}
