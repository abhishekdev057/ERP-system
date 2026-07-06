import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import { normalizeToolIds } from "@/lib/tool-registry";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set(["REQUESTED", "IN_PROGRESS", "DELIVERED", "CONNECTED", "REJECTED"]);

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        await requireAdmin();

        const existing = await prisma.appRequest.findUnique({ where: { id: params.id } });
        if (!existing) {
            return NextResponse.json({ error: "Request not found" }, { status: 404 });
        }

        const body = await request.json().catch(() => ({}));
        const status = typeof body?.status === "string" ? body.status : undefined;
        const downloadUrl = typeof body?.downloadUrl === "string" ? body.downloadUrl.trim().slice(0, 500) : undefined;
        const credentialsNote = typeof body?.credentialsNote === "string" ? body.credentialsNote.trim().slice(0, 2000) : undefined;
        const adminNote = typeof body?.adminNote === "string" ? body.adminNote.trim().slice(0, 2000) : undefined;

        if (status && !VALID_STATUSES.has(status)) {
            return NextResponse.json({ error: "Invalid status" }, { status: 400 });
        }

        const updated = await prisma.appRequest.update({
            where: { id: params.id },
            data: {
                ...(status ? { status: status as any } : {}),
                ...(downloadUrl !== undefined ? { downloadUrl: downloadUrl || null } : {}),
                ...(credentialsNote !== undefined ? { credentialsNote: credentialsNote || null } : {}),
                ...(adminNote !== undefined ? { adminNote: adminNote || null } : {}),
                ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
                ...(status === "CONNECTED" ? { connectedAt: new Date() } : {}),
            },
        });

        // Only once the institute has confirmed the app/site is actually
        // connected do we grant it like any other tool -- being "delivered"
        // just means the build is ready to download.
        if (status === "CONNECTED") {
            const org = await prisma.organization.findUnique({
                where: { id: existing.organizationId },
                select: { allowedTools: true },
            });
            const allowedTools = normalizeToolIds(org?.allowedTools || []);
            if (!allowedTools.includes(existing.toolId)) {
                await prisma.organization.update({
                    where: { id: existing.organizationId },
                    data: { allowedTools: [...allowedTools, existing.toolId] },
                });
            }
        }

        return NextResponse.json({ request: updated });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/admin/app-requests/:id] PATCH failed:", error);
        return NextResponse.json({ error: "Failed to update request" }, { status: 500 });
    }
}
