"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, CalendarDays, Check, ClipboardCheck, GraduationCap, Loader2, Plus, UserRound } from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";
import { AdminEmpty, AdminHeader, Pill, adminInputClass, type AdminTone } from "@/components/admin/AdminUI";
import {
    PRIORITY_LABELS,
    STATUS_LABELS,
    TaskEditorDialog,
    type PersonOption,
    type StudentOption,
    type TaskPriority,
    type TaskRecord,
} from "@/components/operations/TaskEditorDialog";
import { cn } from "@/lib/utils";

type ViewId = "all" | "mine" | "created";
type StatusFilter = "open" | "DONE" | "all";

const PRIORITY_TONES: Record<TaskPriority, AdminTone> = { LOW: "neutral", MEDIUM: "info", HIGH: "warn", URGENT: "danger" };

function formatDue(iso: string) {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function TaskList({
    tasks,
    today,
    onToggle,
    onOpen,
    busyId,
    showStudent = true,
}: {
    tasks: TaskRecord[];
    today: string;
    onToggle: (task: TaskRecord) => void;
    onOpen: (task: TaskRecord) => void;
    busyId: string | null;
    showStudent?: boolean;
}) {
    return (
        <ul className="divide-y divide-parchment-line">
            {tasks.map((task) => {
                const done = task.status === "DONE";
                const closed = done || task.status === "CANCELLED";
                const overdue = !closed && task.dueDate !== null && task.dueDate < today;
                return (
                    <li key={task.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                        <button
                            type="button"
                            onClick={() => onToggle(task)}
                            disabled={!task.canUpdateStatus || busyId === task.id || task.status === "CANCELLED"}
                            aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                            className={cn(
                                "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition disabled:cursor-not-allowed disabled:opacity-50",
                                done ? "border-emerald-600 bg-emerald-600 text-white" : "border-parchment-line bg-white hover:border-emerald-500"
                            )}
                        >
                            {busyId === task.id ? <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-soft" /> : done ? <Check className="h-3.5 w-3.5" /> : null}
                        </button>
                        <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 text-left">
                            <p className={cn("text-sm font-bold leading-snug text-ink", closed && "text-ink-soft line-through")}>{task.title}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-soft">
                                {task.priority !== "MEDIUM" ? <Pill tone={PRIORITY_TONES[task.priority]} className="px-2 py-0.5 text-[10px]">{PRIORITY_LABELS[task.priority]}</Pill> : null}
                                {task.status === "IN_PROGRESS" ? <Pill tone="info" className="px-2 py-0.5 text-[10px]">In progress</Pill> : null}
                                {task.status === "CANCELLED" ? <Pill className="px-2 py-0.5 text-[10px]">Cancelled</Pill> : null}
                                {task.dueDate ? (
                                    <span className={cn("inline-flex items-center gap-1", overdue && "font-bold text-seal-600")}>
                                        {overdue ? <AlertTriangle className="h-3 w-3" aria-hidden="true" /> : <CalendarDays className="h-3 w-3" aria-hidden="true" />}
                                        {overdue ? "Overdue · " : "Due "}{formatDue(task.dueDate)}
                                    </span>
                                ) : null}
                                <span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" aria-hidden="true" />{task.assigneeName || "Unassigned"}</span>
                                {showStudent && task.studentName ? (
                                    <span className="inline-flex items-center gap-1"><GraduationCap className="h-3 w-3" aria-hidden="true" />{task.studentName}</span>
                                ) : null}
                            </div>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}

export function TasksWorkspace() {
    const [view, setView] = useState<ViewId>("mine");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
    const [tasks, setTasks] = useState<TaskRecord[]>([]);
    const [isManager, setIsManager] = useState(false);
    const [today, setToday] = useState("");
    const [loading, setLoading] = useState(true);
    const [people, setPeople] = useState<PersonOption[]>([]);
    const [students, setStudents] = useState<StudentOption[] | null>(null);
    const [quickTitle, setQuickTitle] = useState("");
    const [creating, setCreating] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [editing, setEditing] = useState<{ task: TaskRecord | null; defaults?: { title: string } } | null>(null);
    const [initialised, setInitialised] = useState(false);

    const load = useCallback(async (nextView: ViewId, nextStatus: StatusFilter) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ view: nextView });
            if (nextStatus !== "all") params.set("status", nextStatus);
            const res = await fetch(`/api/tasks?${params}`);
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not load tasks.");
            setTasks(json.tasks || []);
            setIsManager(Boolean(json.isManager));
            setToday(json.today || "");
            return Boolean(json.isManager);
        } catch (error) {
            toast.error((error as Error).message);
            return false;
        } finally {
            setLoading(false);
        }
    }, []);

    // First load decides the default tab: admins start on "All".
    useEffect(() => {
        void (async () => {
            const manager = await load("mine", "open");
            if (manager) {
                setView("all");
                await load("all", "open");
            }
            setInitialised(true);
        })();
    }, [load]);

    useEffect(() => {
        if (!initialised) return;
        void load(view, statusFilter);
    }, [view, statusFilter, initialised, load]);

    useEffect(() => {
        let cancelled = false;
        fetch("/api/org/people").then((r) => r.json()).then((json) => { if (!cancelled) setPeople(json.people || []); }).catch(() => {});
        fetch("/api/students").then(async (r) => (r.ok ? r.json() : null)).then((json) => {
            if (cancelled) return;
            setStudents(Array.isArray(json) ? json.map((s: StudentOption) => ({ id: s.id, name: s.name, studentCode: s.studentCode })) : null);
        }).catch(() => { if (!cancelled) setStudents(null); });
        return () => { cancelled = true; };
    }, []);

    const overdueCount = useMemo(
        () => tasks.filter((task) => (task.status === "TODO" || task.status === "IN_PROGRESS") && task.dueDate && today && task.dueDate < today).length,
        [tasks, today]
    );

    async function quickAdd() {
        const title = quickTitle.trim();
        if (!title) return;
        setCreating(true);
        try {
            // Members' quick tasks are assigned to themselves so they show under "Mine".
            const me = !isManager ? await fetch("/api/me").then((r) => r.json()).catch(() => null) : null;
            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, assigneeId: me?.id || me?.user?.id || null }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not create the task.");
            setQuickTitle("");
            toast.success("Task added");
            void load(view, statusFilter);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setCreating(false);
        }
    }

    async function toggle(task: TaskRecord) {
        setBusyId(task.id);
        try {
            const res = await fetch(`/api/tasks/${task.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: task.status === "DONE" ? "TODO" : "DONE" }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not update the task.");
            setTasks((current) => current.map((item) => (item.id === task.id ? json.task : item)));
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusyId(null);
        }
    }

    const views: Array<{ id: ViewId; label: string }> = isManager
        ? [{ id: "all", label: "All tasks" }, { id: "mine", label: "Assigned to me" }, { id: "created", label: "Created by me" }]
        : [{ id: "mine", label: "Assigned to me" }, { id: "created", label: "Created by me" }];
    const statuses: Array<{ id: StatusFilter; label: string }> = [
        { id: "open", label: "Open" },
        { id: "DONE", label: "Done" },
        { id: "all", label: "All" },
    ];

    return (
        <PageShell width="wide">
            <AdminHeader
                icon={ClipboardCheck}
                eyebrow="Operations"
                title="Tasks"
                description="Follow-ups for staff — calls, fee reminders, document checks. Link a task to a student and it also shows on their profile in the Students hub."
                meta={
                    <>
                        <Pill tone="brand">{tasks.length} in this view</Pill>
                        {overdueCount > 0 ? <Pill tone="danger" icon={AlertTriangle}>{overdueCount} overdue</Pill> : null}
                    </>
                }
                actions={
                    <button type="button" onClick={() => setEditing({ task: null })} className="btn btn-primary inline-flex items-center gap-2">
                        <Plus className="h-4 w-4" aria-hidden="true" /> New task
                    </button>
                }
            />

            <section className="surface overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-parchment-line px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Whose tasks">
                        {views.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={view === item.id}
                                onClick={() => setView(item.id)}
                                className={cn(
                                    "h-9 shrink-0 rounded-lg border px-3 text-xs font-bold transition",
                                    view === item.id ? "border-ink bg-ink text-white" : "border-parchment-line bg-white text-ink-soft hover:text-ink"
                                )}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                    <div className="inline-flex w-full rounded-lg border border-parchment-line bg-parchment p-0.5 sm:w-auto" role="tablist" aria-label="Status">
                        {statuses.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={statusFilter === item.id}
                                onClick={() => setStatusFilter(item.id)}
                                className={cn(
                                    "flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition sm:flex-none",
                                    statusFilter === item.id ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                                )}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                <form
                    onSubmit={(event) => { event.preventDefault(); void quickAdd(); }}
                    className="flex gap-2 border-b border-parchment-line bg-parchment/40 px-4 py-3 sm:px-5"
                >
                    <label className="sr-only" htmlFor="quick-task">Quick add a task</label>
                    <input
                        id="quick-task"
                        value={quickTitle}
                        onChange={(event) => setQuickTitle(event.target.value)}
                        placeholder="Add a task and press Enter…"
                        maxLength={160}
                        className={cn(adminInputClass, "h-10 flex-1")}
                    />
                    <button type="submit" disabled={creating || !quickTitle.trim()} className="btn btn-secondary inline-flex items-center gap-1.5">
                        {creating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                        <span className="hidden sm:inline">Add</span>
                    </button>
                </form>

                {loading && tasks.length === 0 ? (
                    <div className="grid place-items-center py-16 text-ink-soft"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
                ) : tasks.length === 0 ? (
                    <div className="p-4 sm:p-5">
                        <AdminEmpty
                            icon={ClipboardCheck}
                            title={statusFilter === "DONE" ? "Nothing completed yet" : "No open tasks"}
                            description={statusFilter === "DONE" ? "Completed tasks show up here." : "Add a follow-up above, or create one from a student's profile."}
                        />
                    </div>
                ) : (
                    <TaskList tasks={tasks} today={today} busyId={busyId} onToggle={toggle} onOpen={(task) => setEditing({ task })} />
                )}
            </section>

            <TaskEditorDialog
                open={editing !== null}
                task={editing?.task ?? null}
                defaults={editing?.defaults}
                people={people}
                students={students}
                onClose={() => setEditing(null)}
                onSaved={() => { setEditing(null); void load(view, statusFilter); }}
                onDeleted={(id) => { setEditing(null); setTasks((current) => current.filter((task) => task.id !== id)); }}
            />
        </PageShell>
    );
}
