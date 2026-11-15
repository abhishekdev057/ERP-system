import { prisma } from "@/lib/prisma";
import { personName } from "@/lib/org-people";
import { DAY_LABELS, overlaps, type SlotInput } from "@/lib/timetable";

export const SLOT_SELECT = {
    id: true,
    scopeKey: true,
    dayOfWeek: true,
    startTime: true,
    endTime: true,
    subject: true,
    room: true,
    note: true,
    teacherId: true,
    teacher: { select: { name: true, email: true, username: true } },
    academicClass: { select: { id: true, name: true } },
    academicBatch: { select: { id: true, name: true, academicClass: { select: { name: true } } } },
} as const;

type SlotRow = {
    id: string;
    scopeKey: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    subject: string;
    room: string | null;
    note: string | null;
    teacherId: string | null;
    teacher: { name: string | null; email: string | null; username: string | null } | null;
    academicClass: { id: string; name: string } | null;
    academicBatch: { id: string; name: string; academicClass: { name: string } | null } | null;
};

export function serializeSlot(slot: SlotRow) {
    return {
        id: slot.id,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subject: slot.subject,
        room: slot.room,
        note: slot.note,
        teacherId: slot.teacherId,
        teacherName: personName(slot.teacher),
        scope: slot.academicBatch
            ? { kind: "batch" as const, id: slot.academicBatch.id, name: slot.academicBatch.name, className: slot.academicBatch.academicClass?.name ?? null }
            : { kind: "class" as const, id: slot.academicClass?.id ?? "", name: slot.academicClass?.name ?? "Class", className: null },
    };
}

/**
 * Finds a clash on the same day: another period for the same batch/class, or
 * the same teacher booked elsewhere. Returns a human-readable message.
 */
export async function findSlotClash(
    organizationId: string,
    scopeKey: string,
    input: SlotInput,
    excludeId?: string
): Promise<string | null> {
    const sameDay = await prisma.timetableSlot.findMany({
        where: {
            organizationId,
            dayOfWeek: input.dayOfWeek,
            ...(excludeId ? { id: { not: excludeId } } : {}),
            OR: [{ scopeKey }, ...(input.teacherId ? [{ teacherId: input.teacherId }] : [])],
        },
        select: SLOT_SELECT,
    });
    for (const slot of sameDay) {
        if (!overlaps(input.startTime, input.endTime, slot.startTime, slot.endTime)) continue;
        const when = `${DAY_LABELS[slot.dayOfWeek]} ${slot.startTime}–${slot.endTime}`;
        if (slot.scopeKey === scopeKey) {
            return `This batch already has ${slot.subject} on ${when}.`;
        }
        const scopeName = slot.academicBatch?.name || slot.academicClass?.name || "another class";
        return `${personName(slot.teacher) || "This teacher"} is already teaching ${slot.subject} (${scopeName}) on ${when}.`;
    }
    return null;
}
