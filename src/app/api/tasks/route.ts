import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { todayInIndia } from "@/lib/attendance";
import { isOrgPerson } from "@/lib/org-people";
import {
    assertTasksAccess,
    cleanDescription,
    cleanTitle,
    isOrgManager,
    isTaskPriority,
    isTaskStatus,
    parseDueDate,
} from "@/lib/tasks";
import { TASK_SELECT, serializeTask } from "@/lib/tasks-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/tasks?view=all|mine|created&status=&studentId=&overdue=1
 * Managers see everything; members see tasks assigned to or created by them.
 */
export async function GET(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = assertTasksAccess(auth);
        const manager = isOrgManager(auth);
        const params = request.nextUrl.searchParams;

        const and: Prisma.TaskWhereInput[] = [{ organizationId }];
        const view = params.get("view") || (manager ? "all" : "mine");
        if (view === "mine") and.push({ assigneeId: auth.userId });
        else if (view === "created") and.push({ createdById: auth.userId });
        if (!manager) and.push({ OR: [{ assigneeId: auth.userId }, { createdById: auth.userId }] });

        const status = params.get("status");
        if (status === "open") and.push({ status: { in: ["TODO", "IN_PROGRESS"] } });
        else if (isTaskStatus(status)) and.push({ status });

        const studentId = params.get("studentId")?.trim();
        if (studentId) and.push({ studentId });

        if (params.get("overdue") === "1") {
            and.push({
                status: { in: ["TODO", "IN_PROGRESS"] },
                dueDate: { lt: new Date(`${todayInIndia()}T00:00:00.000Z`) },
            });
        }

        const tasks = await prisma.task.findMany({
            where: { AND: and },
            select: TASK_SELECT,
            orderBy: [{ status: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
            take: 500,
        });

        return NextResponse.json({
            tasks: tasks.map((task) => serializeTask(task, { userId: auth.userId, isManager: manager })),
            isManager: manager,
            today: todayInIndia(),
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[tasks] GET failed:", error);
        return NextResponse.json({ error: "Could not load tasks." }, { status: 500 });
    }
}

/** POST /api/tasks — create a task (optionally about a student). */
export async function POST(request: NextRequest) {
    try {
        const auth = await requireSession();
        const organizationId = assertTasksAccess(auth);
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

        const title = cleanTitle(body.title);
        if (!title) return NextResponse.json({ error: "Give the task a title." }, { status: 400 });

        const due = parseDueDate(body.dueDate);
        if (!due.ok) return NextResponse.json({ error: "Due date must be YYYY-MM-DD." }, { status: 400 });

        const priority = body.priority === undefined ? "MEDIUM" : body.priority;
        if (!isTaskPriority(priority)) return NextResponse.json({ error: "Unknown priority." }, { status: 400 });

        const assigneeId = typeof body.assigneeId === "string" && body.assigneeId.trim() ? body.assigneeId.trim() : null;
        if (assigneeId && !(await isOrgPerson(organizationId, assigneeId))) {
            return NextResponse.json({ error: "That person isn't part of this institute." }, { status: 400 });
        }

        const studentId = typeof body.studentId === "string" && body.studentId.trim() ? body.studentId.trim() : null;
        if (studentId && !(await prisma.student.count({ where: { id: studentId, organizationId } }))) {
            return NextResponse.json({ error: "Student not found." }, { status: 404 });
        }

        const task = await prisma.task.create({
            data: {
                organizationId,
                title,
                description: cleanDescription(body.description),
                priority,
                dueDate: due.value ?? null,
                assigneeId,
                createdById: auth.userId,
                studentId,
            },
            select: TASK_SELECT,
        });
        return NextResponse.json(
            { task: serializeTask(task, { userId: auth.userId, isManager: isOrgManager(auth) }) },
            { status: 201 }
        );
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[tasks] POST failed:", error);
        return NextResponse.json({ error: "Could not create the task." }, { status: 500 });
    }
}
