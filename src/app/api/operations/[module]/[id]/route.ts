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

type RouteContext = { params: { module: string; id: string } };

async function authorizeAndFetch(auth: Awaited<ReturnType<typeof requireSession>>, moduleId: string, id: string) {
    const permission = MODULE_PERMISSIONS[moduleId];
    const hasAccess =
        auth.role === "SYSTEM_ADMIN" ||
        auth.role === "ORG_ADMIN" ||
        (permission ? auth.allowedTools.includes(permission) : false);

    if (!hasAccess) {
        throw NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const record = await prisma.operationsRecord.findFirst({
        where: { id, organizationId: auth.organizationId ?? undefined, moduleId },
    });

    if (!record) {
        throw NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    return record;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
    try {
        const auth = await requireSession();
        const { module: moduleId, id } = context.params;
        await authorizeAndFetch(auth, moduleId, id);

        const body = (await request.json().catch(() => ({}))) as Record<string, string>;
        const { status, title, secondary, owner, meta } = body;

        if (status !== undefined && !MODULE_STATUSES[moduleId]?.includes(status.trim())) {
            return NextResponse.json({ error: "Status is not valid for this workspace" }, { status: 400 });
        }
        if (title !== undefined && (!title.trim() || title.trim().length > 160)) {
            return NextResponse.json({ error: "Title must be between 1 and 160 characters" }, { status: 400 });
        }
        if ((secondary?.length || 0) > 240 || (owner?.length || 0) > 120 || (meta?.length || 0) > 240) {
            return NextResponse.json({ error: "One or more fields exceed the supported length" }, { status: 400 });
        }

        const updated = await prisma.operationsRecord.update({
            where: { id },
            data: {
                ...(status !== undefined ? { status: status.trim() } : {}),
                ...(title !== undefined ? { title: title.trim() } : {}),
                ...(secondary !== undefined ? { secondary: secondary.trim() } : {}),
                ...(owner !== undefined ? { owner: owner.trim() } : {}),
                ...(meta !== undefined ? { meta: meta.trim() } : {}),
            },
        });

        return NextResponse.json({ record: updated });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("Operations PATCH error:", error);
        return NextResponse.json({ error: "Failed to update record" }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
    try {
        const auth = await requireSession();
        const { module: moduleId, id } = context.params;
        await authorizeAndFetch(auth, moduleId, id);

        await prisma.operationsRecord.delete({ where: { id } });
        return NextResponse.json({ deleted: true });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("Operations DELETE error:", error);
        return NextResponse.json({ error: "Failed to delete record" }, { status: 500 });
    }
}
