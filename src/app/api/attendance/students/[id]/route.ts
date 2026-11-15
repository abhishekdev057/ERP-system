import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
    assertAttendanceAccess,
    attendancePercent,
    emptyCounts,
    parseAttendanceDate,
} from "@/lib/attendance";

export const dynamic = "force-dynamic";

const DEFAULT_WINDOW_DAYS = 30;
const MAX_WINDOW_DAYS = 366;

/**
 * GET /api/attendance/students/:id?from=YYYY-MM-DD&to=YYYY-MM-DD
 * One student's attendance history and percentage (default: last 30 days).
 */
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await requireSession();
        const organizationId = assertAttendanceAccess(auth);
        const search = request.nextUrl.searchParams;

        const to = parseAttendanceDate(search.get("to"));
        if (!to) {
            return NextResponse.json({ error: "Dates must be YYYY-MM-DD." }, { status: 400 });
        }
        const defaultFrom = new Date(to.date.getTime() - (DEFAULT_WINDOW_DAYS - 1) * 86_400_000)
            .toISOString()
            .slice(0, 10);
        const from = parseAttendanceDate(search.get("from") || defaultFrom);
        if (!from) {
            return NextResponse.json({ error: "Dates must be YYYY-MM-DD." }, { status: 400 });
        }
        if (from.date > to.date) {
            return NextResponse.json({ error: "'from' must be on or before 'to'." }, { status: 400 });
        }
        if ((to.date.getTime() - from.date.getTime()) / 86_400_000 > MAX_WINDOW_DAYS) {
            return NextResponse.json({ error: "Choose a range of one year or less." }, { status: 400 });
        }

        const student = await prisma.student.findFirst({
            where: { id: params.id, organizationId },
            select: { id: true, name: true, studentCode: true },
        });
        if (!student) {
            return NextResponse.json({ error: "Student not found." }, { status: 404 });
        }

        const entries = await prisma.attendanceEntry.findMany({
            where: {
                studentId: student.id,
                session: { organizationId, date: { gte: from.date, lte: to.date } },
            },
            orderBy: [{ session: { date: "desc" } }],
            select: {
                status: true,
                note: true,
                session: {
                    select: {
                        date: true,
                        label: true,
                        academicBatch: { select: { name: true } },
                        academicClass: { select: { name: true } },
                    },
                },
            },
        });

        const counts = emptyCounts();
        for (const entry of entries) counts[entry.status] += 1;

        return NextResponse.json({
            student,
            from: from.iso,
            to: to.iso,
            counts,
            percent: attendancePercent(counts),
            records: entries.map((entry) => ({
                date: entry.session.date.toISOString().slice(0, 10),
                label: entry.session.label,
                scope: entry.session.academicBatch?.name || entry.session.academicClass?.name || null,
                status: entry.status,
                note: entry.note,
            })),
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[attendance/students] GET failed:", error);
        return NextResponse.json({ error: "Could not load attendance history." }, { status: 500 });
    }
}
