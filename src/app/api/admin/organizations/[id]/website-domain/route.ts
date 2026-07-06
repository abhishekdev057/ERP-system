import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set(["pending", "active"]);

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        await requireAdmin();

        const body = await request.json().catch(() => ({}));
        const status = String(body?.websiteDomainStatus || "").trim();
        if (!VALID_STATUSES.has(status)) {
            return NextResponse.json({ error: "Invalid status" }, { status: 400 });
        }

        const updated = await prisma.organization.update({
            where: { id: params.id },
            data: { websiteDomainStatus: status },
            select: { id: true, websiteDomain: true, websiteDomainStatus: true },
        });

        return NextResponse.json(updated);
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/admin/organizations/:id/website-domain] PATCH failed:", error);
        return NextResponse.json({ error: "Failed to update domain status" }, { status: 500 });
    }
}
