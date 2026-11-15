import { personName } from "@/lib/org-people";

export const TASK_SELECT = {
    id: true,
    title: true,
    description: true,
    status: true,
    priority: true,
    dueDate: true,
    completedAt: true,
    createdAt: true,
    updatedAt: true,
    assigneeId: true,
    createdById: true,
    studentId: true,
    assignee: { select: { name: true, email: true, username: true } },
    createdBy: { select: { name: true, email: true, username: true } },
    student: { select: { name: true, studentCode: true } },
} as const;

type TaskRow = {
    id: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    dueDate: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    assigneeId: string | null;
    createdById: string | null;
    studentId: string | null;
    assignee: { name: string | null; email: string | null; username: string | null } | null;
    createdBy: { name: string | null; email: string | null; username: string | null } | null;
    student: { name: string; studentCode: string | null } | null;
};

export function serializeTask(task: TaskRow, viewer: { userId: string; isManager: boolean }) {
    const isCreator = task.createdById === viewer.userId;
    return {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
        completedAt: task.completedAt,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        assigneeId: task.assigneeId,
        assigneeName: personName(task.assignee),
        createdById: task.createdById,
        createdByName: personName(task.createdBy),
        studentId: task.studentId,
        studentName: task.student?.name ?? null,
        studentCode: task.student?.studentCode ?? null,
        // What the viewer may do — the UI uses these, the API enforces them.
        canEdit: viewer.isManager || isCreator,
        canUpdateStatus: viewer.isManager || isCreator || task.assigneeId === viewer.userId,
    };
}
