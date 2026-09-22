#!/usr/bin/env node
// Broadcasts one HTML-formatted message to every active Telegram subscriber.
// Used by the CI/CD deploy workflow (.github/workflows/deploy.yml) so deploy
// success/failure notifications work even before the app itself is back up.
//
// Usage: node scripts/telegram-notify.mjs "<html message>"
//
// Reads OPS_TELEGRAM_BOT_TOKEN and DATABASE_URL from process.env, falling
// back to parsing the project's .env file directly (plain bash SSH sessions
// don't auto-export a .env file's contents the way the Next.js app does).
//
// This is the platform ops/DevOps bot — separate from the user-facing
// per-organization Telegram channel-publishing feature (TELEGRAM_BOT_TOKEN,
// src/lib/telegram.ts), which this script never touches.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

function loadDotEnvFallback(path) {
    let content;
    try {
        content = readFileSync(path, "utf8");
    } catch {
        return;
    }

    for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIndex = trimmed.indexOf("=");
        if (eqIndex === -1) continue;
        const key = trimmed.slice(0, eqIndex).trim();
        let value = trimmed.slice(eqIndex + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (!(key in process.env)) process.env[key] = value;
    }
}

loadDotEnvFallback(join(process.cwd(), ".env"));

const message = process.argv[2];
if (!message) {
    console.error("Usage: node scripts/telegram-notify.mjs \"<html message>\"");
    process.exit(1);
}

const token = process.env.OPS_TELEGRAM_BOT_TOKEN;
if (!token) {
    console.warn("[telegram-notify] OPS_TELEGRAM_BOT_TOKEN not set — skipping notification.");
    process.exit(0);
}

async function sendTelegramMessage(chatId, html) {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            chat_id: chatId,
            text: html,
            parse_mode: "HTML",
            disable_web_page_preview: true,
        }),
    });
    return { ok: response.ok, status: response.status };
}

async function main() {
    const prisma = new PrismaClient();
    try {
        const subscribers = await prisma.opsTelegramSubscriber.findMany({
            where: { isActive: true },
            select: { chatId: true },
        });

        if (subscribers.length === 0) {
            console.log("[telegram-notify] No active subscribers yet — nobody has messaged the bot.");
            return;
        }

        let sent = 0;
        for (const subscriber of subscribers) {
            const result = await sendTelegramMessage(subscriber.chatId, message);
            if (result.ok) {
                sent += 1;
            } else if (result.status === 403) {
                await prisma.opsTelegramSubscriber
                    .update({ where: { chatId: subscriber.chatId }, data: { isActive: false } })
                    .catch(() => undefined);
            }
        }
        console.log(`[telegram-notify] Sent to ${sent}/${subscribers.length} subscriber(s).`);
    } finally {
        await prisma.$disconnect();
    }
}

// Best-effort: a notification failure must never fail the deploy itself.
main().catch((error) => {
    console.warn("[telegram-notify] Failed to send notification:", error?.message || error);
    process.exit(0);
});
