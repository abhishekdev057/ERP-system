import { NextRequest, NextResponse } from "next/server";
import type { AttendanceStatus } from "@prisma/client";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
    assertAttendanceAccess,
    attendancePercent,
    emptyCounts,
    isAttendanceStatus,
    normalizeLabel,
    normalizeNote,
    parseAttendanceDate,
    parseScope,
} from "@/lib/attendance";

export const dynamic = "force-dynamic";

const MAX_ENTRIES_PER_SAVE = 2000;

/**
 * GET /api/attendance?date=YYYY-MM-DD
 * Day overview: every roll call taken on that date with status counts.
 */
export async function GET(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = assertAttendanceAccess(auth);
        const parsedDate = parseAttendanceDate(request.nextUrl.searchParams.get("date"));
        if (!parsedDate) {
            return NextResponse.json({ error: "Date must be YYYY-MM-DD." }, { status: 400 });
        }

        const sessions = await prisma.attendanceSession.findMany({
            where: { organizationId, date: parsedDate.date },
            orderBy: [{ updatedAt: "desc" }],
            select: {
                id: true,
                label: true,
                updatedAt: true,
                academicClass: { select: { id: true, name: true } },
                academicBatch: { select: { id: true, name: true, academicClass: { select: { name: true } } } },
                takenBy: { select: { name: true, email: true, username: true } },
                entries: { select: { status: true } },
            },
        });

        const dayCounts = emptyCounts();
        const rows = sessions.map((session) => {
            const counts = emptyCounts();
            for (const entry of session.entries) {
                counts[entry.status] += 1;
                dayCounts[entry.status] += 1;
            }
            return {
                id: session.id,
                label: session.label,
                updatedAt: session.updatedAt,
                scope: session.academicBatch
                    ? { kind: "batch" as const, id: session.academicBatch.id, name: session.academicBatch.name, className: session.academicBatch.academicClass?.name ?? null }
                    : { kind: "class" as const, id: session.academicClass?.id ?? "", name: session.academicClass?.name ?? "Class", className: null },
                takenBy: session.takenBy?.name || session.takenBy?.email || session.takenBy?.username || null,
                counts,
                total: session.entries.length,
                percent: attendancePercent(counts),
            };
        });

        return NextResponse.json({
            date: parsedDate.iso,
            sessions: rows,
            totals: { counts: dayCounts, percent: attendancePercent(dayCounts) },
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[attendance] GET failed:", error);
        return NextResponse.json({ error: "Could not load attendance." }, { status: 500 });
    }
}

/**
 * PUT /api/attendance
 * Body: { batchId? | classId?, date, label?, note?, entries: [{ studentId, status, note? }] }
 * Creates or updates one roll call. Students not included keep their saved
 * status, so partial saves are safe.
 */
export async function PUT(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = assertAttendanceAccess(auth);
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) {
            return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
        }

        const scope = parseScope(body.batchId, body.classId);
        if (!scope) {
            return NextResponse.json({ error: "Choose a batch or class." }, { status: 400 });
        }
        const parsedDate = parseAttendanceDate(body.date);
        if (!parsedDate) {
            return NextResponse.json({ error: "Date must be YYYY-MM-DD." }, { status: 400 });
        }
        const label = normalizeLabel(body.label);
        const note = normalizeNote(body.note);

        if (!Array.isArray(body.entries) || body.entries.length === 0) {
            return NextResponse.json({ error: "Mark at least one student." }, { status: 400 });
        }
        if (body.entries.length > MAX_ENTRIES_PER_SAVE) {
            return NextResponse.json({ error: "Too many students in one save." }, { status: 400 });
        }

        // Validate + de-duplicate (last write per student wins).
        const entryByStudent = new Map<string, { status: AttendanceStatus; note: string | null }>();
        for (const raw of body.entries as unknown[]) {
            const entry = raw as Record<string, unknown>;
            const studentId = typeof entry?.studentId === "string" ? entry.studentId.trim() : "";
            if (!studentId || !isAttendanceStatus(entry.status)) {
                return NextResponse.json({ error: "Each entry needs a student and a valid status." }, { status: 400 });
            }
            entryByStudent.set(studentId, { status: entry.status, note: normalizeNote(entry.note) });
        }
        const studentIds = Array.from(entryByStudent.keys());

        // Scope belongs to this institute.
        const scopeExists =
            scope.kind === "batch"
                ? await prisma.academicBatch.count({ where: { id: scope.id, organizationId } })
                : await prisma.academicClass.count({ where: { id: scope.id, organizationId } });
        if (!scopeExists) {
            return NextResponse.json({ error: "Batch or class not found." }, { status: 404 });
        }

        // Every student must belong to this institute and to this batch/class.
        const validStudents = await prisma.student.count({
            where: {
                id: { in: studentIds },
                organizationId,
                ...(scope.kind === "batch" ? { academicBatchId: scope.id } : { academicClassId: scope.id }),
            },
        });
        if (validStudents !== studentIds.length) {
            return NextResponse.json(
                { error: "Some students are not in this batch or class. Reload the roster and try again." },
                { status: 400 }
            );
        }

        const saved = await prisma.$transaction(async (tx) => {
            const session = await tx.attendanceSession.upsert({
                where: {
                    organizationId_scopeKey_date_label: {
                        organizationId,
                        scopeKey: scope.scopeKey,
                        date: parsedDate.date,
                        label,
                    },
                },
                create: {
                    organizationId,
                    scopeKey: scope.scopeKey,
                    academicBatchId: scope.kind === "batch" ? scope.id : null,
                    academicClassId: scope.kind === "class" ? scope.id : null,
                    date: parsedDate.date,
                    label,
                    note,
                    takenById: auth.userId,
                },
                update: {
                    note,
                    takenById: auth.userId,
                },
                select: { id: true, updatedAt: true },
            });

            // Replace only the entries being saved; others keep their status.
            await tx.attendanceEntry.deleteMany({
                where: { sessionId: session.id, studentId: { in: studentIds } },
            });
            await tx.attendanceEntry.createMany({
                data: studentIds.map((studentId) => ({
                    sessionId: session.id,
                    studentId,
                    status: entryByStudent.get(studentId)!.status,
                    note: entryByStudent.get(studentId)!.note,
                })),
            });

            const entries = await tx.attendanceEntry.findMany({
                where: { sessionId: session.id },
                select: { status: true },
            });
            return { session, entries };
        });

        const counts = emptyCounts();
        for (const entry of saved.entries) counts[entry.status] += 1;

        return NextResponse.json({
            sessionId: saved.session.id,
            date: parsedDate.iso,
            label,
            counts,
            total: saved.entries.length,
            percent: attendancePercent(counts),
            updatedAt: saved.session.updatedAt,
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[attendance] PUT failed:", error);
        return NextResponse.json({ error: "Could not save attendance." }, { status: 500 });
    }
}
