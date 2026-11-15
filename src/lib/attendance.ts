import type { AttendanceStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { AuthedSession } from "@/lib/api-auth";

export const ATTENDANCE_STATUSES: AttendanceStatus[] = ["PRESENT", "ABSENT", "LATE", "LEAVE"];
export const ATTENDANCE_TOOL_ID = "attendance";
const MAX_LABEL_LENGTH = 80;
const MAX_NOTE_LENGTH = 500;

export type AttendanceScope =
    | { kind: "batch"; id: string; scopeKey: string }
    | { kind: "class"; id: string; scopeKey: string };

/** Org admins and system admins always; members only with the attendance module granted. */
export function assertAttendanceAccess(auth: AuthedSession): string {
    const allowed =
        auth.role === "SYSTEM_ADMIN" ||
        auth.role === "ORG_ADMIN" ||
        auth.allowedTools.includes(ATTENDANCE_TOOL_ID);
    if (!allowed) {
        throw NextResponse.json({ error: "Attendance is not enabled for your account." }, { status: 403 });
    }
    if (!auth.organizationId) {
        throw NextResponse.json({ error: "Attendance belongs to an institute account." }, { status: 400 });
    }
    return auth.organizationId;
}

/** A batch is the more specific scope, so it wins when both are given. */
export function parseScope(batchId: unknown, classId: unknown): AttendanceScope | null {
    const batch = typeof batchId === "string" ? batchId.trim() : "";
    const klass = typeof classId === "string" ? classId.trim() : "";
    if (batch) return { kind: "batch", id: batch, scopeKey: `batch:${batch}` };
    if (klass) return { kind: "class", id: klass, scopeKey: `class:${klass}` };
    return null;
}

/** Today's date in India, as YYYY-MM-DD (institutes operate on IST days). */
export function todayInIndia(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

/**
 * Parses YYYY-MM-DD into a UTC-midnight Date for a Postgres DATE column.
 * Rejects malformed and impossible dates (e.g. 2026-02-31).
 */
export function parseAttendanceDate(value: unknown): { iso: string; date: Date } | null {
    const raw = typeof value === "string" && value.trim() ? value.trim() : todayInIndia();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    const date = new Date(`${raw}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) return null;
    return { iso: raw, date };
}

export function normalizeLabel(value: unknown): string {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_LENGTH) : "";
}

export function normalizeNote(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim().slice(0, MAX_NOTE_LENGTH);
    return trimmed || null;
}

export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
    return typeof value === "string" && (ATTENDANCE_STATUSES as string[]).includes(value);
}

export function emptyCounts(): Record<AttendanceStatus, number> {
    return { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
}

/** Present + late count as attended; leave is excused and excluded from the base. */
export function attendancePercent(counts: Record<AttendanceStatus, number>): number | null {
    const base = counts.PRESENT + counts.LATE + counts.ABSENT;
    if (base === 0) return null;
    return Math.round(((counts.PRESENT + counts.LATE) / base) * 1000) / 10;
}
