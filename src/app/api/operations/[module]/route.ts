import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const MODULE_PERMISSIONS: Record<string, string> = {
    classes: "classes",
    batches: "classes",
    transport: "transport",
    omr: "omr-evaluation",
    documents: "library",
    attendance: "attendance",
    timetable: "timetable",
    tasks: "task-followups",
};

const VALID_MODULES = new Set(Object.keys(MODULE_PERMISSIONS));
const MODULE_STATUSES: Record<string, string[]> = {
    classes: ["Active", "Admissions open", "Paused"],
    batches: ["Active", "Admissions open", "Paused"],
    transport: ["On route", "Ready", "Attention"],
    omr: ["Evaluated", "Scanning", "Review needed"],
    documents: ["Indexed", "Processing", "Needs metadata"],
    attendance: ["Recorded", "Open", "Exception"],
    timetable: ["Scheduled", "Substitute set", "Conflict"],
    tasks: ["In progress", "Done", "Blocked"],
};

function validText(value: unknown, maxLength: number) {
    return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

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
        if (!validText(title, 160)) {
            return NextResponse.json({ error: "Title must be between 1 and 160 characters" }, { status: 400 });
        }
        if (!MODULE_STATUSES[moduleId]?.includes(status.trim())) {
            return NextResponse.json({ error: "Status is not valid for this workspace" }, { status: 400 });
        }
        if (secondary.length > 240 || owner.length > 120 || meta.length > 240) {
            return NextResponse.json({ error: "One or more fields exceed the supported length" }, { status: 400 });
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
