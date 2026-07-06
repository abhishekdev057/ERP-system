import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";
import { normalizeToolIds } from "@/lib/tool-registry";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await requireSession();
        if (auth.role !== "ORG_ADMIN" || !auth.organizationId) {
            return NextResponse.json({ error: "Only an organization admin can confirm a connection." }, { status: 403 });
        }

        const existing = await prisma.appRequest.findUnique({ where: { id: params.id } });
        if (!existing || existing.organizationId !== auth.organizationId) {
            return NextResponse.json({ error: "Request not found" }, { status: 404 });
        }
        if (existing.status !== "DELIVERED") {
            return NextResponse.json({ error: "This can only be confirmed once the build is delivered." }, { status: 400 });
        }

        const updated = await prisma.appRequest.update({
            where: { id: existing.id },
            data: { status: "CONNECTED", connectedAt: new Date() },
        });

        const org = await prisma.organization.findUnique({
            where: { id: auth.organizationId },
            select: { allowedTools: true },
        });
        const allowedTools = normalizeToolIds(org?.allowedTools || []);
        if (!allowedTools.includes(existing.toolId)) {
            await prisma.organization.update({
                where: { id: auth.organizationId },
                data: { allowedTools: [...allowedTools, existing.toolId] },
            });
        }

        return NextResponse.json({ request: updated });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/org/app-requests/:id/connect] POST failed:", error);
        return NextResponse.json({ error: "Failed to confirm connection" }, { status: 500 });
    }
}
