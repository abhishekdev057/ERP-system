import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerBrowserRuntimeMetrics } from "@/lib/server-browser";
import { getServerRuntimeProfile } from "@/lib/server-runtime-profile";

export const dynamic = "force-dynamic";

function noStoreHeaders() {
    return {
        "Cache-Control": "no-store, no-cache, must-revalidate",
    };
}

async function buildHealthPayload(request: Request) {
    const url = new URL(request.url);
    const deep = url.searchParams.get("deep") === "1";
    const runtimeProfile = getServerRuntimeProfile();
    const memory = process.memoryUsage();

    let database: {
        healthy: boolean;
        latencyMs: number | null;
        error: string | null;
    } | null = null;

    if (deep) {
        const startedAt = Date.now();
        try {
            await prisma.$queryRawUnsafe("SELECT 1");
            database = {
                healthy: true,
                latencyMs: Date.now() - startedAt,
                error: null,
            };
        } catch (error) {
            database = {
                healthy: false,
                latencyMs: null,
                error: error instanceof Error ? error.message.slice(0, 240) : "Unknown database error",
            };
        }
    }

    const ok = !deep || Boolean(database?.healthy);

    return {
        ok,
        service: "nexora",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        pid: process.pid,
        version: process.env.npm_package_version || "1.0.0",
        runtimeProfile: {
            tier: runtimeProfile.tier,
            totalMemoryGb: runtimeProfile.totalMemoryGb,
            cpuCores: runtimeProfile.cpuCores,
        },
        process: {
            rssBytes: memory.rss,
            heapUsedBytes: memory.heapUsed,
        },
        pdfRendering: deep ? getServerBrowserRuntimeMetrics().renders : undefined,
        database,
    };
}

export async function GET(request: Request) {
    const payload = await buildHealthPayload(request);
    return NextResponse.json(payload, {
        status: payload.ok ? 200 : 503,
        headers: noStoreHeaders(),
    });
}

export async function HEAD(request: Request) {
    const payload = await buildHealthPayload(request);
    return new NextResponse(null, {
        status: payload.ok ? 200 : 503,
        headers: noStoreHeaders(),
    });
}
