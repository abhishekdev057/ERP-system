import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MODULE_PERMISSIONS: Record<string, string> = {
    classes: "classes",
    transport: "transport",
    omr: "omr-evaluation",
    documents: "library",
    attendance: "attendance",
    timetable: "timetable",
    tasks: "task-followups",
};

const VALID_MODULES = new Set(Object.keys(MODULE_PERMISSIONS));

type RouteContext = { params: { module: string } };

export async function GET(_request: NextRequest, context: RouteContext) {
    try {
        const auth = await requireSession();
        const moduleId = context.params.module;

        if (!VALID_MODULES.has(moduleId)) {
            return NextResponse.json({ error: "Unknown module" }, { status: 400 });
        }

        const permission = MODULE_PERMISSIONS[moduleId];
        const hasAccess =
            auth.role === "SYSTEM_ADMIN" ||
            auth.role === "ORG_ADMIN" ||
            auth.allowedTools.includes(permission);

        if (!hasAccess) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        if (!auth.organizationId) {
            return NextResponse.json({ records: [] });
        }

        const records = await prisma.operationsRecord.findMany({
            where: { organizationId: auth.organizationId, moduleId },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ records });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("Operations GET error:", error);
        return NextResponse.json({ error: "Failed to load records" }, { status: 500 });
    }
}

export async function POST(request: NextRequest, context: RouteContext) {
    try {
        const auth = await requireSession();
        const moduleId = context.params.module;

        if (!VALID_MODULES.has(moduleId)) {
            return NextResponse.json({ error: "Unknown module" }, { status: 400 });
        }

        const permission = MODULE_PERMISSIONS[moduleId];
        const hasAccess =
            auth.role === "SYSTEM_ADMIN" ||
            auth.role === "ORG_ADMIN" ||
            auth.allowedTools.includes(permission);

        if (!hasAccess) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        if (!auth.organizationId) {
            return NextResponse.json({ error: "No organization" }, { status: 400 });
        }

        const body = (await request.json().catch(() => ({}))) as Record<string, string>;
        const { title, secondary = "", owner = "", status, meta = "" } = body;

        if (!title?.trim()) {
            return NextResponse.json({ error: "Title is required" }, { status: 400 });
        }
        if (!status?.trim()) {
            return NextResponse.json({ error: "Status is required" }, { status: 400 });
        }

        const record = await prisma.operationsRecord.create({
            data: {
                organizationId: auth.organizationId,
                moduleId,
                title: title.trim(),
                secondary: secondary.trim(),
                owner: owner.trim(),
                status: status.trim(),
                meta: meta.trim(),
            },
        });

        return NextResponse.json({ record }, { status: 201 });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("Operations POST error:", error);
        return NextResponse.json({ error: "Failed to create record" }, { status: 500 });
    }
}
