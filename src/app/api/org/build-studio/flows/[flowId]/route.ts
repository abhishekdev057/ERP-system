import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";

export async function PATCH(request: NextRequest, { params }: { params: { flowId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const existing = await prisma.syncFlow.findFirst({ where: { id: params.flowId, organizationId: auth.organizationId } });
        if (!existing) return NextResponse.json({ error: "Flow not found." }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const flow = await prisma.syncFlow.update({
            where: { id: existing.id },
            data: {
                ...(typeof body?.name === "string" ? { name: body.name.trim().slice(0, 100) || existing.name } : {}),
                ...(typeof body?.endpoint === "string" ? { endpoint: body.endpoint.trim().slice(0, 1000) } : {}),
                ...(typeof body?.enabled === "boolean" ? { enabled: body.enabled } : {}),
            },
            include: { connection: { select: { id: true, name: true, provider: true, status: true } }, project: { select: { id: true, name: true } } },
        });
        return NextResponse.json({ flow });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not update flow." }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: { params: { flowId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const result = await prisma.syncFlow.deleteMany({ where: { id: params.flowId, organizationId: auth.organizationId } });
        if (!result.count) return NextResponse.json({ error: "Flow not found." }, { status: 404 });
        return NextResponse.json({ ok: true });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not delete flow." }, { status: 500 });
    }
}
