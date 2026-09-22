import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSystemStatusSnapshot } from "@/lib/system-status";
import { broadcastToOpsSubscribers, buildOpsStatusReportHtml, formatBytes } from "@/lib/ops-telegram-bot";

export const dynamic = "force-dynamic";

const ROUTINE_REPORT_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // re-notify an ongoing issue at most once/hour

const DISK_ALERT_PERCENT = 85;
const MEMORY_ALERT_PERCENT = 90;

type AlertCheck = {
    key: string;
    triggered: boolean;
    html: string;
};

function loadAverageAlertThreshold(cores: number): number {
    return Math.max(2, cores * 2);
}

async function getAlertState() {
    const state = await prisma.opsTelegramAlertState.upsert({
        where: { id: "singleton" },
        create: { id: "singleton" },
        update: {},
    });
    const lastAlertSentAt =
        state.lastAlertSentAt && typeof state.lastAlertSentAt === "object"
            ? (state.lastAlertSentAt as Record<string, string>)
            : {};
    return { state, lastAlertSentAt };
}

// Requires a shared secret so this can't be triggered by arbitrary internet
// traffic — only the server's own crontab knows OPS_TELEGRAM_HEALTHCHECK_SECRET.
export async function POST(req: NextRequest) {
    const expectedSecret = process.env.OPS_TELEGRAM_HEALTHCHECK_SECRET;
    const providedSecret = req.headers.get("x-cron-secret");
    if (!expectedSecret || providedSecret !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snapshot = await getSystemStatusSnapshot({ forceFresh: true });
    const { lastAlertSentAt } = await getAlertState();
    const now = Date.now();

    const checks: AlertCheck[] = [
        {
            key: "database",
            triggered: !snapshot.services.database.healthy,
            html: `🚨 <b>Database unreachable</b>\n${snapshot.services.database.error || "Unknown error"}`,
        },
        {
            key: "disk",
            triggered: snapshot.storage.serverDisk.healthy && snapshot.storage.serverDisk.usedPercent >= DISK_ALERT_PERCENT,
            html: `⚠️ <b>Disk space low</b>\n${snapshot.storage.serverDisk.usedPercent}% used (${formatBytes(snapshot.storage.serverDisk.usedBytes)} / ${formatBytes(snapshot.storage.serverDisk.totalBytes)})`,
        },
        {
            key: "memory",
            triggered: snapshot.resources.memory.usedPercent >= MEMORY_ALERT_PERCENT,
            html: `⚠️ <b>Memory usage high</b>\n${snapshot.resources.memory.usedPercent}% used (${formatBytes(snapshot.resources.memory.usedBytes)} / ${formatBytes(snapshot.resources.memory.totalBytes)})`,
        },
        {
            key: "load",
            triggered: snapshot.resources.cpu.loadAverage[0] >= loadAverageAlertThreshold(snapshot.resources.cpu.cores),
            html: `⚠️ <b>High CPU load</b>\nLoad avg ${snapshot.resources.cpu.loadAverage.map((n) => n.toFixed(2)).join(", ")} across ${snapshot.resources.cpu.cores} cores`,
        },
    ];

    const alertsSent: string[] = [];
    const nextAlertSentAt = { ...lastAlertSentAt };

    for (const check of checks) {
        if (!check.triggered) continue;
        const lastSentAt = Number(lastAlertSentAt[check.key] || 0);
        if (now - lastSentAt < ALERT_COOLDOWN_MS) continue;

        await broadcastToOpsSubscribers(check.html);
        nextAlertSentAt[check.key] = new Date(now).toISOString();
        alertsSent.push(check.key);
    }

    let routineReportSent = false;
    const state = await prisma.opsTelegramAlertState.findUnique({ where: { id: "singleton" } });
    const lastRoutineReportAt = state?.lastRoutineReportAt?.getTime() || 0;
    if (now - lastRoutineReportAt >= ROUTINE_REPORT_INTERVAL_MS) {
        const report = await buildOpsStatusReportHtml("📊 Nexora routine status report");
        await broadcastToOpsSubscribers(report);
        routineReportSent = true;
    }

    await prisma.opsTelegramAlertState.update({
        where: { id: "singleton" },
        data: {
            lastAlertSentAt: nextAlertSentAt,
            ...(routineReportSent ? { lastRoutineReportAt: new Date(now) } : {}),
        },
    });

    return NextResponse.json({ ok: true, alertsSent, routineReportSent });
}
