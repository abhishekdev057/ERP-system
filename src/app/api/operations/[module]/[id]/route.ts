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

        const updated = await prisma.operationsRecord.update({
            where: { id },
            data: {
                ...(status !== undefined ? { status } : {}),
                ...(title !== undefined ? { title } : {}),
                ...(secondary !== undefined ? { secondary } : {}),
                ...(owner !== undefined ? { owner } : {}),
                ...(meta !== undefined ? { meta } : {}),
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
