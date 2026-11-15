import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { parseScope } from "@/lib/attendance";
import { isOrgPerson } from "@/lib/org-people";
import {
    assertTimetableManage,
    canManageTimetable,
    parseSlotInput,
    requireTimetableOrg,
    toMinutes,
} from "@/lib/timetable";
import { SLOT_SELECT, findSlotClash, serializeSlot } from "@/lib/timetable-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/timetable
 *   ?batchId=|classId=   one batch/class's week   (Timetable module)
 *   ?teacher=me          the caller's own teaching week (any staff)
 *   ?teacherId=<id>      a teacher's week          (Timetable module)
 */
export async function GET(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = requireTimetableOrg(auth);
        const params = request.nextUrl.searchParams;

        const where: Record<string, unknown> = { organizationId };
        if (params.get("teacher") === "me") {
            where.teacherId = auth.userId;
        } else {
            assertTimetableManage(auth);
            const scope = parseScope(params.get("batchId"), params.get("classId"));
            const teacherId = params.get("teacherId")?.trim();
            if (scope) where.scopeKey = scope.scopeKey;
            else if (teacherId) where.teacherId = teacherId;
        }

        const slots = await prisma.timetableSlot.findMany({ where, select: SLOT_SELECT, take: 2000 });
        const sorted = slots
            .map(serializeSlot)
            .sort((a, b) => a.dayOfWeek - b.dayOfWeek || toMinutes(a.startTime) - toMinutes(b.startTime));

        return NextResponse.json({ slots: sorted, canManage: canManageTimetable(auth) });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[timetable] GET failed:", error);
        return NextResponse.json({ error: "Could not load the timetable." }, { status: 500 });
    }
}

/** POST /api/timetable — add one weekly period to a batch or class. */
export async function POST(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = requireTimetableOrg(auth);
        assertTimetableManage(auth);

        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

        const scope = parseScope(body.batchId, body.classId);
        if (!scope) return NextResponse.json({ error: "Choose a batch or class." }, { status: 400 });

        const parsed = parseSlotInput(body);
        if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
        const input = parsed.value;

        const scopeExists =
            scope.kind === "batch"
                ? await prisma.academicBatch.count({ where: { id: scope.id, organizationId } })
                : await prisma.academicClass.count({ where: { id: scope.id, organizationId } });
        if (!scopeExists) return NextResponse.json({ error: "Batch or class not found." }, { status: 404 });

        if (input.teacherId && !(await isOrgPerson(organizationId, input.teacherId))) {
            return NextResponse.json({ error: "That teacher isn't part of this institute." }, { status: 400 });
        }

        const clash = await findSlotClash(organizationId, scope.scopeKey, input);
        if (clash) return NextResponse.json({ error: clash }, { status: 409 });

        const slot = await prisma.timetableSlot.create({
            data: {
                organizationId,
                scopeKey: scope.scopeKey,
                academicBatchId: scope.kind === "batch" ? scope.id : null,
                academicClassId: scope.kind === "class" ? scope.id : null,
                ...input,
            },
            select: SLOT_SELECT,
        });
        return NextResponse.json({ slot: serializeSlot(slot) }, { status: 201 });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[timetable] POST failed:", error);
        return NextResponse.json({ error: "Could not add the period." }, { status: 500 });
    }
}
