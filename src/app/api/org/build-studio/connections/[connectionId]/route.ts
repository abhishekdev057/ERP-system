import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { decryptConnectionConfig, encryptConnectionConfig, maskConnectionConfig } from "@/lib/build-studio-vault";
import { assertSafeExternalUrl } from "@/lib/build-studio-network";

export async function PATCH(request: NextRequest, { params }: { params: { connectionId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const existing = await prisma.integrationConnection.findFirst({ where: { id: params.connectionId, organizationId: auth.organizationId } });
        if (!existing) return NextResponse.json({ error: "Connection not found." }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const current = decryptConnectionConfig(existing.encryptedConfig);
        const config = {
            ...current,
            ...(typeof body?.apiKey === "string" && body.apiKey.trim() ? { apiKey: body.apiKey.trim() } : {}),
            ...(typeof body?.baseUrl === "string" ? { baseUrl: body.baseUrl.trim() || undefined } : {}),
            ...(typeof body?.model === "string" ? { model: body.model.trim() || undefined } : {}),
        };
        if (config.baseUrl) assertSafeExternalUrl(config.baseUrl);
        const connection = await prisma.integrationConnection.update({
            where: { id: existing.id },
            data: {
                ...(typeof body?.name === "string" ? { name: body.name.trim().slice(0, 100) || existing.name } : {}),
                encryptedConfig: encryptConnectionConfig(config),
                maskedConfig: maskConnectionConfig(config),
                status: "NOT_TESTED",
                lastError: null,
            },
            select: { id: true, name: true, provider: true, category: true, status: true, maskedConfig: true, lastTestedAt: true, lastError: true, createdAt: true, updatedAt: true },
        });
        return NextResponse.json({ connection });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update connection." }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: { params: { connectionId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const result = await prisma.integrationConnection.deleteMany({ where: { id: params.connectionId, organizationId: auth.organizationId } });
        if (!result.count) return NextResponse.json({ error: "Connection not found." }, { status: 404 });
        return NextResponse.json({ ok: true });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not delete connection." }, { status: 500 });
    }
}
