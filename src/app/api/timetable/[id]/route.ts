import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { isOrgPerson } from "@/lib/org-people";
import { assertTimetableManage, parseSlotInput, requireTimetableOrg } from "@/lib/timetable";
import { SLOT_SELECT, findSlotClash, serializeSlot } from "@/lib/timetable-server";

export const dynamic = "force-dynamic";

type Context = { params: { id: string } };

/** PATCH /api/timetable/:id — edit a period (same batch/class). */
export async function PATCH(request: NextRequest, { params }: Context) {
    try {
        const auth = await requireSession();
        const organizationId = requireTimetableOrg(auth);
        assertTimetableManage(auth);

        const existing = await prisma.timetableSlot.findFirst({
            where: { id: params.id, organizationId },
            select: { id: true, scopeKey: true },
        });
        if (!existing) return NextResponse.json({ error: "Period not found." }, { status: 404 });

        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

        const parsed = parseSlotInput(body);
        if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
        const input = parsed.value;

        if (input.teacherId && !(await isOrgPerson(organizationId, input.teacherId))) {
            return NextResponse.json({ error: "That teacher isn't part of this institute." }, { status: 400 });
        }

        const clash = await findSlotClash(organizationId, existing.scopeKey, input, existing.id);
        if (clash) return NextResponse.json({ error: clash }, { status: 409 });

        const slot = await prisma.timetableSlot.update({
            where: { id: existing.id },
            data: input,
            select: SLOT_SELECT,
        });
        return NextResponse.json({ slot: serializeSlot(slot) });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[timetable] PATCH failed:", error);
        return NextResponse.json({ error: "Could not update the period." }, { status: 500 });
    }
}

/** DELETE /api/timetable/:id */
export async function DELETE(_request: NextRequest, { params }: Context) {
    try {
        const auth = await requireSession();
        const organizationId = requireTimetableOrg(auth);
        assertTimetableManage(auth);

        const result = await prisma.timetableSlot.deleteMany({ where: { id: params.id, organizationId } });
        if (result.count === 0) return NextResponse.json({ error: "Period not found." }, { status: 404 });
        return NextResponse.json({ ok: true });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[timetable] DELETE failed:", error);
        return NextResponse.json({ error: "Could not remove the period." }, { status: 500 });
    }
}
