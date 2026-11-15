import type { TaskPriority, TaskStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import type { AuthedSession } from "@/lib/api-auth";

export const TASKS_TOOL_ID = "task-followups";
export const TASK_STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"];
export const TASK_PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export function isOrgManager(auth: AuthedSession) {
    return auth.role === "SYSTEM_ADMIN" || auth.role === "ORG_ADMIN";
}

/**
 * Org/system admins see and manage every task. Members need the Tasks module
 * and see tasks assigned to them or created by them.
 */
export function assertTasksAccess(auth: AuthedSession): string {
    if (!isOrgManager(auth) && !auth.allowedTools.includes(TASKS_TOOL_ID)) {
        throw NextResponse.json({ error: "Tasks are not enabled for your account." }, { status: 403 });
    }
    if (!auth.organizationId) {
        throw NextResponse.json({ error: "Tasks belong to an institute account." }, { status: 400 });
    }
    return auth.organizationId;
}

export function isTaskStatus(value: unknown): value is TaskStatus {
    return typeof value === "string" && (TASK_STATUSES as string[]).includes(value);
}

export function isTaskPriority(value: unknown): value is TaskPriority {
    return typeof value === "string" && (TASK_PRIORITIES as string[]).includes(value);
}

export function cleanTitle(value: unknown): string {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 160) : "";
}

export function cleanDescription(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim().slice(0, 4000);
    return trimmed || null;
}

/** YYYY-MM-DD → UTC-midnight Date; "" / null clears; undefined = not provided. */
export function parseDueDate(value: unknown): { ok: true; value: Date | null | undefined } | { ok: false } {
    if (value === undefined) return { ok: true, value: undefined };
    if (value === null || value === "") return { ok: true, value: null };
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false };
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return { ok: false };
    return { ok: true, value: date };
}
