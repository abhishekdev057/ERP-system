import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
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

type Context = { params: { id: string } };

/**
 * PATCH /api/tasks/:id
 * Assignees may change status. Creators and admins may also edit details.
 */
export async function PATCH(request: NextRequest, { params }: Context) {
    try {
        const auth = await requireSession();
        const organizationId = assertTasksAccess(auth);
        const manager = isOrgManager(auth);

        const existing = await prisma.task.findFirst({
            where: { id: params.id, organizationId },
            select: { id: true, assigneeId: true, createdById: true, status: true },
        });
        if (!existing) return NextResponse.json({ error: "Task not found." }, { status: 404 });

        const isCreator = existing.createdById === auth.userId;
        const isAssignee = existing.assigneeId === auth.userId;
        const canEdit = manager || isCreator;
        if (!canEdit && !isAssignee) return NextResponse.json({ error: "Task not found." }, { status: 404 });

        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

        const data: Prisma.TaskUncheckedUpdateInput = {};

        if (body.status !== undefined) {
            if (!isTaskStatus(body.status)) return NextResponse.json({ error: "Unknown status." }, { status: 400 });
            data.status = body.status;
            if (body.status === "DONE" && existing.status !== "DONE") data.completedAt = new Date();
            if (body.status !== "DONE") data.completedAt = null;
        }

        const detailKeys = ["title", "description", "priority", "dueDate", "assigneeId", "studentId"];
        const editsDetails = detailKeys.some((key) => body[key] !== undefined);
        if (editsDetails && !canEdit) {
            return NextResponse.json({ error: "Only the person who created this task can edit it." }, { status: 403 });
        }

        if (body.title !== undefined) {
            const title = cleanTitle(body.title);
            if (!title) return NextResponse.json({ error: "Give the task a title." }, { status: 400 });
            data.title = title;
        }
        if (body.description !== undefined) data.description = cleanDescription(body.description);
        if (body.priority !== undefined) {
            if (!isTaskPriority(body.priority)) return NextResponse.json({ error: "Unknown priority." }, { status: 400 });
            data.priority = body.priority;
        }
        if (body.dueDate !== undefined) {
            const due = parseDueDate(body.dueDate);
            if (!due.ok) return NextResponse.json({ error: "Due date must be YYYY-MM-DD." }, { status: 400 });
            data.dueDate = due.value ?? null;
        }
        if (body.assigneeId !== undefined) {
            const assigneeId = typeof body.assigneeId === "string" && body.assigneeId.trim() ? body.assigneeId.trim() : null;
            if (assigneeId && !(await isOrgPerson(organizationId, assigneeId))) {
                return NextResponse.json({ error: "That person isn't part of this institute." }, { status: 400 });
            }
            data.assigneeId = assigneeId;
        }
        if (body.studentId !== undefined) {
            const studentId = typeof body.studentId === "string" && body.studentId.trim() ? body.studentId.trim() : null;
            if (studentId && !(await prisma.student.count({ where: { id: studentId, organizationId } }))) {
                return NextResponse.json({ error: "Student not found." }, { status: 404 });
            }
            data.studentId = studentId;
        }

        const task = await prisma.task.update({ where: { id: existing.id }, data, select: TASK_SELECT });
        return NextResponse.json({ task: serializeTask(task, { userId: auth.userId, isManager: manager }) });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[tasks] PATCH failed:", error);
        return NextResponse.json({ error: "Could not update the task." }, { status: 500 });
    }
}

/** DELETE /api/tasks/:id — creator or admin only. */
export async function DELETE(_request: NextRequest, { params }: Context) {
    try {
        const auth = await requireSession();
        const organizationId = assertTasksAccess(auth);
        const existing = await prisma.task.findFirst({
            where: { id: params.id, organizationId },
            select: { id: true, createdById: true },
        });
        if (!existing || (!isOrgManager(auth) && existing.createdById !== auth.userId)) {
            return NextResponse.json({ error: "Task not found." }, { status: 404 });
        }
        await prisma.task.delete({ where: { id: existing.id } });
        return NextResponse.json({ ok: true });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[tasks] DELETE failed:", error);
        return NextResponse.json({ error: "Could not delete the task." }, { status: 500 });
    }
}
