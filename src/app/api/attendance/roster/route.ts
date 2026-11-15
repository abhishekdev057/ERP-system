import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
    assertAttendanceAccess,
    normalizeLabel,
    parseAttendanceDate,
    parseScope,
} from "@/lib/attendance";

export const dynamic = "force-dynamic";

/**
 * GET /api/attendance/roster?batchId=|classId=&date=YYYY-MM-DD&label=
 * Active students in the batch/class, with the statuses already saved for
 * that roll call (if any).
 */
export async function GET(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = assertAttendanceAccess(auth);
        const params = request.nextUrl.searchParams;

        const scope = parseScope(params.get("batchId"), params.get("classId"));
        if (!scope) {
            return NextResponse.json({ error: "Choose a batch or class." }, { status: 400 });
        }
        const parsedDate = parseAttendanceDate(params.get("date"));
        if (!parsedDate) {
            return NextResponse.json({ error: "Date must be YYYY-MM-DD." }, { status: 400 });
        }
        const label = normalizeLabel(params.get("label"));

        // Scope must belong to this institute.
        let scopeName: string;
        let className: string | null = null;
        if (scope.kind === "batch") {
            const batch = await prisma.academicBatch.findFirst({
                where: { id: scope.id, organizationId },
                select: { name: true, academicClass: { select: { name: true } } },
            });
            if (!batch) {
                return NextResponse.json({ error: "Batch not found." }, { status: 404 });
            }
            scopeName = batch.name;
            className = batch.academicClass?.name ?? null;
        } else {
            const academicClass = await prisma.academicClass.findFirst({
                where: { id: scope.id, organizationId },
                select: { name: true },
            });
            if (!academicClass) {
                return NextResponse.json({ error: "Class not found." }, { status: 404 });
            }
            scopeName = academicClass.name;
        }

        const [students, session] = await Promise.all([
            prisma.student.findMany({
                where: {
                    organizationId,
                    status: "ACTIVE",
                    ...(scope.kind === "batch" ? { academicBatchId: scope.id } : { academicClassId: scope.id }),
                },
                select: { id: true, name: true, studentCode: true, photoUrl: true },
                orderBy: [{ name: "asc" }],
            }),
            prisma.attendanceSession.findUnique({
                where: {
                    organizationId_scopeKey_date_label: {
                        organizationId,
                        scopeKey: scope.scopeKey,
                        date: parsedDate.date,
                        label,
                    },
                },
                select: {
                    id: true,
                    note: true,
                    updatedAt: true,
                    takenBy: { select: { name: true, email: true, username: true } },
                    entries: { select: { studentId: true, status: true, note: true } },
                },
            }),
        ]);

        const entryByStudent = new Map(session?.entries.map((entry) => [entry.studentId, entry]) || []);

        return NextResponse.json({
            scope: {
                kind: scope.kind,
                id: scope.id,
                name: scopeName,
                className,
            },
            date: parsedDate.iso,
            label,
            session: session
                ? {
                    id: session.id,
                    note: session.note,
                    updatedAt: session.updatedAt,
                    takenBy: session.takenBy?.name || session.takenBy?.email || session.takenBy?.username || null,
                }
                : null,
            students: students.map((student) => ({
                id: student.id,
                name: student.name,
                studentCode: student.studentCode,
                photoUrl: student.photoUrl,
                status: entryByStudent.get(student.id)?.status ?? null,
                note: entryByStudent.get(student.id)?.note ?? null,
            })),
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[attendance/roster] GET failed:", error);
        return NextResponse.json({ error: "Could not load the roster." }, { status: 500 });
    }
}
