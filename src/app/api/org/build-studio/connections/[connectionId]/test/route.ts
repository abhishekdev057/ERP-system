import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { decryptConnectionConfig } from "@/lib/build-studio-vault";
import { assertSafeExternalUrl, fetchWithTimeout } from "@/lib/build-studio-network";

export async function POST(_request: Request, { params }: { params: { connectionId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const connection = await prisma.integrationConnection.findFirst({ where: { id: params.connectionId, organizationId: auth.organizationId } });
        if (!connection) return NextResponse.json({ error: "Connection not found." }, { status: 404 });
        const config = decryptConnectionConfig(connection.encryptedConfig);
        let url = config.baseUrl;
        let headers: Record<string, string> = { ...(config.headers || {}) };
        if (connection.provider === "gemini") {
            url = `${(config.baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "")}/models?key=${encodeURIComponent(config.apiKey || "")}`;
        } else if (connection.provider === "openai") {
            url = `${(config.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "")}/models`;
            headers.Authorization = `Bearer ${config.apiKey}`;
        } else if (connection.provider === "anthropic") {
            url = `${(config.baseUrl || "https://api.anthropic.com/v1").replace(/\/$/, "")}/models`;
            headers = { ...headers, "x-api-key": config.apiKey || "", "anthropic-version": "2023-06-01" };
        } else if (connection.provider === "openai-compatible") {
            url = `${String(config.baseUrl || "").replace(/\/$/, "")}/models`;
            headers.Authorization = `Bearer ${config.apiKey}`;
        }
        if (!url) throw new Error("Connection URL is missing.");
        assertSafeExternalUrl(url);
        const response = await fetchWithTimeout(url, { method: "GET", headers }, 15_000);
        const body = await response.text();
        if (!response.ok) throw new Error(`Provider returned ${response.status}: ${body.slice(0, 180)}`);
        await prisma.integrationConnection.update({ where: { id: connection.id }, data: { status: "CONNECTED", lastTestedAt: new Date(), lastError: null } });
        return NextResponse.json({ ok: true, status: "CONNECTED" });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Connection test failed.";
        try { await prisma.integrationConnection.update({ where: { id: params.connectionId }, data: { status: "ERROR", lastTestedAt: new Date(), lastError: message.slice(0, 1000) } }); } catch {}
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: message }, { status: 400 });
    }
}
