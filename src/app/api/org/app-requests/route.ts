import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";
import { TOOL_REGISTRY } from "@/lib/tool-registry";

export const dynamic = "force-dynamic";

const REQUESTABLE_TOOL_IDS = new Set(
    TOOL_REGISTRY.filter((tool) => tool.kind !== "software").map((tool) => tool.id)
);

export async function GET() {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) {
            return NextResponse.json({ requests: [] });
        }

        const requests = await prisma.appRequest.findMany({
            // Requests for tools that have left the catalog stay in the database but are not listed.
            where: { organizationId: auth.organizationId, toolId: { in: Array.from(REQUESTABLE_TOOL_IDS) } },
            orderBy: { requestedAt: "desc" },
        });

        return NextResponse.json({ requests });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/org/app-requests] GET failed:", error);
        return NextResponse.json({ error: "Failed to load app requests" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireSession();
        if (auth.role !== "ORG_ADMIN" || !auth.organizationId) {
            return NextResponse.json({ error: "Only an organization admin can request an app." }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const toolId = String(body?.toolId || "").trim();
        const note = typeof body?.note === "string" ? body.note.trim().slice(0, 2000) : null;

        if (!REQUESTABLE_TOOL_IDS.has(toolId)) {
            return NextResponse.json({ error: "This tool cannot be requested this way." }, { status: 400 });
        }

        const existing = await prisma.appRequest.findUnique({
            where: { organizationId_toolId: { organizationId: auth.organizationId, toolId } },
        });
        if (existing) {
            return NextResponse.json({ request: existing }, { status: 200 });
        }

        const created = await prisma.appRequest.create({
            data: {
                organizationId: auth.organizationId,
                toolId,
                note: note || null,
                requestedById: auth.userId,
            },
        });

        return NextResponse.json({ request: created }, { status: 201 });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/org/app-requests] POST failed:", error);
        return NextResponse.json({ error: "Failed to submit request" }, { status: 500 });
    }
}
