import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import { TOOL_IDS } from "@/lib/tool-registry";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        await requireAdmin();

        const requests = await prisma.appRequest.findMany({
            // Requests for tools that have left the catalog stay in the database but are not listed.
            where: { toolId: { in: TOOL_IDS } },
            orderBy: { requestedAt: "desc" },
            include: {
                organization: { select: { id: true, name: true, websiteDomain: true, websiteDomainStatus: true } },
                requestedBy: { select: { id: true, name: true, email: true } },
            },
        });

        return NextResponse.json({ requests });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/admin/app-requests] GET failed:", error);
        return NextResponse.json({ error: "Failed to load app requests" }, { status: 500 });
    }
}
