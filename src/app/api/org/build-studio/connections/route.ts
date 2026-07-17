import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { encryptConnectionConfig, maskConnectionConfig, type ConnectionSecretConfig } from "@/lib/build-studio-vault";
import { assertSafeExternalUrl } from "@/lib/build-studio-network";

const PROVIDERS = new Set(["gemini", "openai", "anthropic", "openai-compatible", "rest"]);

export async function GET() {
    try {
        const auth = await requireBuildStudioAdmin();
        const connections = await prisma.integrationConnection.findMany({
            where: { organizationId: auth.organizationId },
            orderBy: { updatedAt: "desc" },
            select: { id: true, name: true, provider: true, category: true, status: true, maskedConfig: true, lastTestedAt: true, lastError: true, createdAt: true, updatedAt: true },
        });
        return NextResponse.json({ connections });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not load connections." }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireBuildStudioAdmin();
        const body = await request.json().catch(() => ({}));
        const name = String(body?.name || "").trim().slice(0, 100);
        const provider = String(body?.provider || "").trim();
        if (!name || !PROVIDERS.has(provider)) return NextResponse.json({ error: "Choose a name and supported provider." }, { status: 400 });
        const config: ConnectionSecretConfig = {
            apiKey: String(body?.apiKey || "").trim() || undefined,
            baseUrl: String(body?.baseUrl || "").trim() || undefined,
            model: String(body?.model || "").trim() || undefined,
            headers: body?.headers && typeof body.headers === "object" && !Array.isArray(body.headers)
                ? Object.fromEntries(Object.entries(body.headers).filter(([key, value]) => key && typeof value === "string").slice(0, 30)) as Record<string, string>
                : undefined,
        };
        if (provider === "rest" && !config.baseUrl) return NextResponse.json({ error: "REST connections need a base URL." }, { status: 400 });
        if (config.baseUrl) assertSafeExternalUrl(config.baseUrl);
        if (provider !== "rest" && !config.apiKey) return NextResponse.json({ error: "AI connections need an API key." }, { status: 400 });
        const connection = await prisma.integrationConnection.create({
            data: {
                organizationId: auth.organizationId,
                createdById: auth.userId,
                name,
                provider,
                category: provider === "rest" ? "DATA" : "AI",
                encryptedConfig: encryptConnectionConfig(config),
                maskedConfig: maskConnectionConfig(config),
            },
            select: { id: true, name: true, provider: true, category: true, status: true, maskedConfig: true, lastTestedAt: true, lastError: true, createdAt: true, updatedAt: true },
        });
        return NextResponse.json({ connection }, { status: 201 });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save connection." }, { status: 500 });
    }
}
