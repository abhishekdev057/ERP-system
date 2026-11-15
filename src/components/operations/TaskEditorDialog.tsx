"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, Trash2 } from "lucide-react";
import { FormDialog } from "@/components/ui/FormDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, adminInputClass } from "@/components/admin/AdminUI";

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type TaskRecord = {
    id: string;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
    completedAt: string | null;
    createdAt: string;
    assigneeId: string | null;
    assigneeName: string | null;
    createdById: string | null;
    createdByName: string | null;
    studentId: string | null;
    studentName: string | null;
    studentCode: string | null;
    canEdit: boolean;
    canUpdateStatus: boolean;
};

export type PersonOption = { id: string; name: string };
export type StudentOption = { id: string; name: string; studentCode: string | null };

export const STATUS_LABELS: Record<TaskStatus, string> = {
    TODO: "To do",
    IN_PROGRESS: "In progress",
    DONE: "Done",
    CANCELLED: "Cancelled",
};
export const PRIORITY_LABELS: Record<TaskPriority, string> = {
    LOW: "Low",
    MEDIUM: "Medium",
    HIGH: "High",
    URGENT: "Urgent",
};

type Draft = {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    assigneeId: string;
    studentId: string;
};

/**
 * Create / edit / view a task. Fields are read-only when the viewer may only
 * update status (assignee who didn't create it).
 */
export function TaskEditorDialog({
    open,
    task,
    defaults,
    people,
    students,
    lockStudent = false,
    onClose,
    onSaved,
    onDeleted,
}: {
    open: boolean;
    task: TaskRecord | null;
    defaults?: Partial<Draft>;
    people: PersonOption[];
    students: StudentOption[] | null;
    lockStudent?: boolean;
    onClose: () => void;
    onSaved: (task: TaskRecord) => void;
    onDeleted?: (taskId: string) => void;
}) {
    const [draft, setDraft] = useState<Draft | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);

    useEffect(() => {
        if (!open) return;
        setError(null);
        setDraft({
            title: task?.title ?? defaults?.title ?? "",
            description: task?.description ?? defaults?.description ?? "",
            status: task?.status ?? defaults?.status ?? "TODO",
            priority: task?.priority ?? defaults?.priority ?? "MEDIUM",
            dueDate: task?.dueDate ?? defaults?.dueDate ?? "",
            assigneeId: task?.assigneeId ?? defaults?.assigneeId ?? "",
            studentId: task?.studentId ?? defaults?.studentId ?? "",
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when opening / switching task
    }, [open, task?.id]);

    const readOnlyDetails = Boolean(task && !task.canEdit);

    async function save() {
        if (!draft) return;
        setSaving(true);
        setError(null);
        try {
            const payload: Record<string, unknown> = readOnlyDetails
                ? { status: draft.status }
                : {
                    title: draft.title,
                    description: draft.description,
                    priority: draft.priority,
                    dueDate: draft.dueDate || null,
                    assigneeId: draft.assigneeId || null,
                    studentId: draft.studentId || null,
                    ...(task ? { status: draft.status } : {}),
                };
            const res = await fetch(task ? `/api/tasks/${task.id}` : "/api/tasks", {
                method: task ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(json?.error || "Could not save the task.");
                return;
            }
            toast.success(task ? "Task updated" : "Task created");
            onSaved(json.task);
        } catch {
            setError("Could not save the task.");
        } finally {
            setSaving(false);
        }
    }

    async function remove() {
        if (!task) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not delete the task.");
            toast.success("Task deleted");
            setConfirmDelete(false);
            onDeleted?.(task.id);
        } catch (err) {
            toast.error((err as Error).message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <FormDialog
                open={open && draft !== null}
                title={task ? (readOnlyDetails ? "Task" : "Edit task") : "New task"}
                description={task?.createdByName ? `Created by ${task.createdByName}` : undefined}
                onClose={onClose}
                busy={saving}
                footer={
                    <>
                        {task?.canEdit ? (
                            <button type="button" onClick={() => setConfirmDelete(true)} disabled={saving} className="btn btn-danger-outline inline-flex items-center justify-center gap-1.5 sm:mr-auto">
                                <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                            </button>
                        ) : null}
                        <button type="button" onClick={onClose} disabled={saving} className="btn btn-ghost">Cancel</button>
                        <button
                            type="button"
                            onClick={save}
                            disabled={saving || !draft?.title.trim()}
                            className="btn btn-primary inline-flex items-center justify-center gap-2"
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                            {task ? "Save" : "Create task"}
                        </button>
                    </>
                }
            >
                {draft ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {error ? (
                            <p role="alert" className="rounded-lg border border-seal-200 bg-seal-50 px-3 py-2 text-xs font-semibold text-seal-700 sm:col-span-2">{error}</p>
                        ) : null}
                        <Field label="Title" htmlFor="task-title" className="sm:col-span-2">
                            <input
                                id="task-title"
                                value={draft.title}
                                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                                maxLength={160}
                                placeholder="Call parent about fee balance"
                                readOnly={readOnlyDetails}
                                className={adminInputClass}
                            />
                        </Field>
                        <Field label="Details (optional)" htmlFor="task-desc" className="sm:col-span-2">
                            <textarea
                                id="task-desc"
                                value={draft.description}
                                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                                rows={3}
                                maxLength={4000}
                                readOnly={readOnlyDetails}
                                className={`${adminInputClass} h-auto min-h-[84px] py-2`}
                            />
                        </Field>
                        {task ? (
                            <Field label="Status" htmlFor="task-status">
                                <select id="task-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as TaskStatus })} className={adminInputClass}>
                                    {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                                </select>
                            </Field>
                        ) : null}
                        <Field label="Priority" htmlFor="task-priority">
                            <select id="task-priority" value={draft.priority} disabled={readOnlyDetails} onChange={(e) => setDraft({ ...draft, priority: e.target.value as TaskPriority })} className={adminInputClass}>
                                {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((priority) => <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>)}
                            </select>
                        </Field>
                        <Field label="Due date" htmlFor="task-due">
                            <input id="task-due" type="date" value={draft.dueDate} disabled={readOnlyDetails} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={adminInputClass} />
                        </Field>
                        <Field label="Assign to" htmlFor="task-assignee">
                            <select id="task-assignee" value={draft.assigneeId} disabled={readOnlyDetails} onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value })} className={adminInputClass}>
                                <option value="">Unassigned</option>
                                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                            </select>
                        </Field>
                        {students !== null || draft.studentId ? (
                            <Field label="About student (optional)" htmlFor="task-student" className={task ? "" : "sm:col-span-2"}>
                                <select
                                    id="task-student"
                                    value={draft.studentId}
                                    disabled={readOnlyDetails || lockStudent}
                                    onChange={(e) => setDraft({ ...draft, studentId: e.target.value })}
                                    className={adminInputClass}
                                >
                                    <option value="">None</option>
                                    {draft.studentId && !(students || []).some((s) => s.id === draft.studentId) ? (
                                        <option value={draft.studentId}>{task?.studentName || "Linked student"}</option>
                                    ) : null}
                                    {(students || []).map((student) => (
                                        <option key={student.id} value={student.id}>{student.name}{student.studentCode ? ` · ${student.studentCode}` : ""}</option>
                                    ))}
                                </select>
                            </Field>
                        ) : null}
                    </div>
                ) : null}
            </FormDialog>
            <ConfirmDialog
                open={confirmDelete}
                title="Delete this task?"
                description="It will be removed for everyone, including the person it's assigned to."
                confirmLabel="Delete task"
                loading={saving}
                onCancel={() => setConfirmDelete(false)}
                onConfirm={remove}
            />
        </>
    );
}
