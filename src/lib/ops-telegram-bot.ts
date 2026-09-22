// Platform-level DevOps Telegram bot: deploy notifications + periodic server
// health reports. This is intentionally separate from src/lib/telegram.ts,
// which is the user-facing per-organization Telegram *channel publishing*
// feature (its own bot token via TELEGRAM_BOT_TOKEN / per-org connections).
// This file uses OPS_TELEGRAM_BOT_TOKEN so the two never collide.
import { prisma } from "@/lib/prisma";
import { getSystemStatusSnapshot } from "@/lib/system-status";

const TELEGRAM_API_BASE = "https://api.telegram.org";

function opsBotToken(): string | null {
    return process.env.OPS_TELEGRAM_BOT_TOKEN || null;
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const exponent = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const value = bytes / Math.pow(1024, exponent);
    return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function formatDuration(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const parts: string[] = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes || parts.length === 0) parts.push(`${minutes}m`);
    return parts.join(" ");
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

/**
 * Sends one HTML-formatted message to a single chat via the ops bot. Returns
 * `blocked: true` when Telegram reports the user has blocked the bot (403),
 * so callers can deactivate that subscriber instead of retrying forever.
 */
export async function sendOpsTelegramMessage(
    chatId: string,
    html: string
): Promise<{ ok: boolean; blocked: boolean; error?: string }> {
    const token = opsBotToken();
    if (!token) {
        return { ok: false, blocked: false, error: "OPS_TELEGRAM_BOT_TOKEN is not configured." };
    }

    try {
        const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text: html,
                parse_mode: "HTML",
                disable_web_page_preview: true,
            }),
        });

        if (response.ok) {
            return { ok: true, blocked: false };
        }

        const blocked = response.status === 403;
        const body = await response.text().catch(() => "");
        return { ok: false, blocked, error: body.slice(0, 300) };
    } catch (error) {
        return {
            ok: false,
            blocked: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

export async function upsertOpsSubscriberFromTelegramChat(chat: {
    id: number | string;
    username?: string;
    first_name?: string;
    last_name?: string;
}) {
    const chatId = String(chat.id);
    return prisma.opsTelegramSubscriber.upsert({
        where: { chatId },
        create: {
            chatId,
            username: chat.username || null,
            firstName: chat.first_name || null,
            lastName: chat.last_name || null,
            isActive: true,
        },
        update: {
            username: chat.username || null,
            firstName: chat.first_name || null,
            lastName: chat.last_name || null,
            isActive: true,
        },
    });
}

/**
 * Broadcasts one HTML message to every active ops subscriber. Subscribers
 * who have blocked the bot are marked inactive instead of retried on future
 * runs.
 */
export async function broadcastToOpsSubscribers(
    html: string
): Promise<{ sent: number; blocked: number; failed: number }> {
    const subscribers = await prisma.opsTelegramSubscriber.findMany({
        where: { isActive: true },
        select: { chatId: true },
    });

    let sent = 0;
    let blocked = 0;
    let failed = 0;

    for (const subscriber of subscribers) {
        const result = await sendOpsTelegramMessage(subscriber.chatId, html);
        if (result.ok) {
            sent += 1;
            continue;
        }
        if (result.blocked) {
            blocked += 1;
            await prisma.opsTelegramSubscriber
                .update({ where: { chatId: subscriber.chatId }, data: { isActive: false } })
                .catch(() => undefined);
            continue;
        }
        failed += 1;
    }

    return { sent, blocked, failed };
}

function statusEmoji(healthy: boolean): string {
    return healthy ? "✅" : "⚠️";
}

/**
 * Builds the nicely-formatted status snapshot sent on /start and in the
 * periodic routine report.
 */
export async function buildOpsStatusReportHtml(title = "Nexora server status"): Promise<string> {
    const snapshot = await getSystemStatusSnapshot({ forceFresh: true });
    const disk = snapshot.storage.serverDisk;
    const db = snapshot.services.database;

    const lines = [
        `<b>${escapeHtml(title)}</b>`,
        "",
        `${statusEmoji(db.healthy)} <b>Database:</b> ${db.healthy ? `healthy (${db.latencyMs}ms)` : `unreachable — ${escapeHtml(db.error || "unknown error")}`}`,
        `${statusEmoji(disk.healthy && disk.usedPercent < 90)} <b>Disk:</b> ${disk.usedPercent}% used (${formatBytes(disk.usedBytes)} / ${formatBytes(disk.totalBytes)})`,
        `${statusEmoji(snapshot.resources.memory.usedPercent < 90)} <b>Memory:</b> ${snapshot.resources.memory.usedPercent}% used (${formatBytes(snapshot.resources.memory.usedBytes)} / ${formatBytes(snapshot.resources.memory.totalBytes)})`,
        `📊 <b>Load avg:</b> ${snapshot.resources.cpu.loadAverage.map((n) => n.toFixed(2)).join(", ")} (${snapshot.resources.cpu.cores} cores)`,
        `⏱ <b>App uptime:</b> ${formatDuration(snapshot.platform.uptimeSeconds)}`,
        "",
        `🏫 <b>Organizations:</b> ${snapshot.counts.totalOrganizations} — <b>Users:</b> ${snapshot.counts.totalUsers}`,
        `📄 <b>Documents:</b> ${snapshot.counts.totalDocuments} — <b>Students:</b> ${snapshot.counts.totalStudents}`,
        "",
        `<i>${new Date(snapshot.generatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</i>`,
    ];

    return lines.join("\n");
}
