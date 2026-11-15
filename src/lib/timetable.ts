import { NextResponse } from "next/server";
import type { AuthedSession } from "@/lib/api-auth";

export const TIMETABLE_TOOL_ID = "timetable";
export const DAY_LABELS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function canManageTimetable(auth: AuthedSession): boolean {
    return auth.role === "SYSTEM_ADMIN" || auth.role === "ORG_ADMIN" || auth.allowedTools.includes(TIMETABLE_TOOL_ID);
}

/** Any staff member may read their own schedule; full access needs the module. */
export function requireTimetableOrg(auth: AuthedSession): string {
    if (!auth.organizationId) {
        throw NextResponse.json({ error: "Timetables belong to an institute account." }, { status: 400 });
    }
    return auth.organizationId;
}

export function assertTimetableManage(auth: AuthedSession) {
    if (!canManageTimetable(auth)) {
        throw NextResponse.json({ error: "Timetable is not enabled for your account." }, { status: 403 });
    }
}

export function toMinutes(value: string): number {
    const match = value.match(TIME_RE);
    if (!match) return NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

/** Half-open intervals [start, end) overlap. Back-to-back periods don't clash. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
    return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

export type SlotInput = {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    subject: string;
    teacherId: string | null;
    room: string | null;
    note: string | null;
};

/** Validates a slot body. Returns the cleaned slot or an error message. */
export function parseSlotInput(body: Record<string, unknown>): { ok: true; value: SlotInput } | { ok: false; error: string } {
    const dayOfWeek = Number(body.dayOfWeek);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
        return { ok: false, error: "Choose a day of the week." };
    }
    const startTime = String(body.startTime || "").trim();
    const endTime = String(body.endTime || "").trim();
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
        return { ok: false, error: "Times must be HH:MM (24-hour)." };
    }
    if (toMinutes(endTime) <= toMinutes(startTime)) {
        return { ok: false, error: "End time must be after start time." };
    }
    const subject = String(body.subject || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!subject) {
        return { ok: false, error: "Add a subject or activity." };
    }
    const teacherId = typeof body.teacherId === "string" && body.teacherId.trim() ? body.teacherId.trim() : null;
    const room = typeof body.room === "string" && body.room.trim() ? body.room.trim().slice(0, 40) : null;
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 300) : null;
    return { ok: true, value: { dayOfWeek, startTime, endTime, subject, teacherId, room, note } };
}
