import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

function isPrivateIpv4(host: string) {
    const parts = host.split(".").map(Number);
    if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) return false;
    return parts[0] === 10 || parts[0] === 127 || parts[0] === 0 ||
        (parts[0] === 169 && parts[1] === 254) ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168);
}

export function assertSafeExternalUrl(value: string) {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && url.protocol === "http:")) {
        throw new Error("Connections must use HTTPS.");
    }
    if (hostname === "localhost" || hostname.endsWith(".local") || hostname === "::1" || isPrivateIpv4(hostname)) {
        throw new Error("Private or local network addresses are not allowed.");
    }
    if (isIP(hostname) === 6 && (hostname.startsWith("fc") || hostname.startsWith("fd") || hostname.startsWith("fe80"))) {
        throw new Error("Private network addresses are not allowed.");
    }
    return url;
}

export function joinConnectionUrl(baseUrl: string, endpoint = "") {
    const base = assertSafeExternalUrl(baseUrl);
    const resolved = new URL(endpoint || "", base.href.endsWith("/") ? base.href : `${base.href}/`);
    assertSafeExternalUrl(resolved.href);
    if (resolved.hostname !== base.hostname) throw new Error("Sync endpoint must stay on the connected host.");
    return resolved;
}

export async function fetchWithTimeout(url: URL | string, init?: RequestInit, timeoutMs = 20_000) {
    const target = assertSafeExternalUrl(String(url));
    const addresses = await lookup(target.hostname, { all: true });
    if (!addresses.length || addresses.some(({ address }) => {
        const normalized = address.toLowerCase();
        return isPrivateIpv4(normalized) || normalized === "::1" || normalized === "::" ||
            normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80") ||
            normalized.startsWith("::ffff:127.") || normalized.startsWith("::ffff:10.") ||
            normalized.startsWith("::ffff:192.168.");
    })) {
        throw new Error("The connection resolved to a private network address.");
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(target, { ...init, signal: controller.signal, redirect: "error" });
    } finally {
        clearTimeout(timeout);
    }
}
