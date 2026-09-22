import { NextRequest, NextResponse } from "next/server";
import {
    buildOpsStatusReportHtml,
    sendOpsTelegramMessage,
    upsertOpsSubscriberFromTelegramChat,
} from "@/lib/ops-telegram-bot";

export const dynamic = "force-dynamic";

type TelegramChat = {
    id: number;
    username?: string;
    first_name?: string;
    last_name?: string;
};

type TelegramUpdate = {
    message?: {
        text?: string;
        chat: TelegramChat;
    };
};

// Telegram retries webhooks that don't respond quickly/2xx, so this always
// returns 200 once the update is parsed, even if the async work fails.
export async function POST(req: NextRequest) {
    const expectedSecret = process.env.OPS_TELEGRAM_WEBHOOK_SECRET;
    const providedSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (expectedSecret && providedSecret !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const update = (await req.json().catch(() => null)) as TelegramUpdate | null;
    const message = update?.message;
    const chat = message?.chat;

    if (chat && typeof message?.text === "string" && message.text.trim().startsWith("/start")) {
        try {
            await upsertOpsSubscriberFromTelegramChat(chat);
            const report = await buildOpsStatusReportHtml("👋 Subscribed to Nexora deploy & health alerts");
            await sendOpsTelegramMessage(
                String(chat.id),
                `${report}\n\n<i>You'll get a message here whenever a new version deploys, a deploy fails, or the server hits a load/storage/database issue.</i>`
            );
        } catch (error) {
            console.error("Ops Telegram /start handling failed:", error);
        }
    }

    return NextResponse.json({ ok: true });
}
