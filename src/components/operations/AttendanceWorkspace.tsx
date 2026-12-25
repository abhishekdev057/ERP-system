"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
    CalendarCheck2,
    CheckCheck,
    ClipboardList,
    Loader2,
    RotateCcw,
    Save,
    Search,
    Users,
} from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AdminEmpty, AdminHeader, Pill, adminInputClass } from "@/components/admin/AdminUI";
import { cn } from "@/lib/utils";

type Status = "PRESENT" | "ABSENT" | "LATE" | "LEAVE";
type Counts = Record<Status, number>;

type AcademicOption = {
    id: string;
    name: string;
    studentCount: number;
    batches: Array<{ id: string; name: string; studentCount: number }>;
};

type RosterStudent = {
    id: string;
    name: string;
    studentCode: string | null;
    photoUrl: string | null;
    status: Status | null;
    note: string | null;
};

type Roster = {
    scope: { kind: "batch" | "class"; id: string; name: string; className: string | null };
    date: string;
    label: string;
    session: { id: string; note: string | null; updatedAt: string; takenBy: string | null } | null;
    students: RosterStudent[];
};

type DaySession = {
    id: string;
    label: string;
    updatedAt: string;
    scope: { kind: "batch" | "class"; id: string; name: string; className: string | null };
    takenBy: string | null;
    counts: Counts;
    total: number;
    percent: number | null;
};

const STATUS_META: Record<Status, { short: string; label: string; active: string; idle: string }> = {
    PRESENT: { short: "P", label: "Present", active: "border-emerald-600 bg-emerald-600 text-white", idle: "text-emerald-700 hover:bg-emerald-50" },
    ABSENT: { short: "A", label: "Absent", active: "border-seal-600 bg-seal-600 text-white", idle: "text-seal-600 hover:bg-seal-50" },
    LATE: { short: "L", label: "Late", active: "border-amber-500 bg-amber-500 text-white", idle: "text-amber-700 hover:bg-amber-50" },
    LEAVE: { short: "Lv", label: "Leave", active: "border-iris bg-iris text-white", idle: "text-iris hover:bg-iris-soft" },
};
const STATUSES: Status[] = ["PRESENT", "ABSENT", "LATE", "LEAVE"];

function todayInIndia() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function formatLongDate(iso: string) {
    const date = new Date(`${iso}T00:00:00Z`);
    return date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function countStatuses(statuses: Map<string, Status>): Counts {
    const counts: Counts = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
    statuses.forEach((status) => { counts[status] += 1; });
    return counts;
}

function scopeValue(kind: "batch" | "class", id: string) {
    return `${kind}:${id}`;
}

export function AttendanceWorkspace() {
    const [date, setDate] = useState(todayInIndia);
    const [options, setOptions] = useState<AcademicOption[] | null>(null);
    const [scope, setScope] = useState("");
    const [labelInput, setLabelInput] = useState("");
    const [label, setLabel] = useState("");
    const [roster, setRoster] = useState<Roster | null>(null);
    const [rosterLoading, setRosterLoading] = useState(false);
    const [statuses, setStatuses] = useState<Map<string, Status>>(new Map());
    const [savedStatuses, setSavedStatuses] = useState<Map<string, Status>>(new Map());
    const [query, setQuery] = useState("");
    const [saving, setSaving] = useState(false);
    const [daySessions, setDaySessions] = useState<DaySession[]>([]);
    const [dayLoading, setDayLoading] = useState(false);
    const rosterRequest = useRef(0);
    // Action waiting on "discard unsaved marks?" confirmation.
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

    const isDirty = useMemo(() => {
        if (statuses.size !== savedStatuses.size) return true;
        let changed = false;
        statuses.forEach((status, id) => { if (savedStatuses.get(id) !== status) changed = true; });
        return changed;
    }, [statuses, savedStatuses]);

    // Warn before leaving with unsaved marks.
    useEffect(() => {
        if (!isDirty) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => window.removeEventListener("beforeunload", onBeforeUnload);
    }, [isDirty]);

    useEffect(() => {
        let cancelled = false;
        fetch("/api/operations/academic-options")
            .then(async (res) => {
                const json = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(json?.error || "Could not load classes.");
                return json;
            })
            .then((json) => { if (!cancelled) setOptions(json.classes || []); })
            .catch((error) => { if (!cancelled) { setOptions([]); toast.error(error.message); } });
        return () => { cancelled = true; };
    }, []);

    const loadDay = useCallback(async (targetDate: string) => {
        setDayLoading(true);
        try {
            const res = await fetch(`/api/attendance?date=${targetDate}`);
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not load the day's attendance.");
            setDaySessions(json.sessions || []);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setDayLoading(false);
        }
    }, []);

    useEffect(() => { void loadDay(date); }, [date, loadDay]);

    const loadRoster = useCallback(async () => {
        if (!scope) {
            setRoster(null);
            return;
        }
        const [kind, id] = scope.split(":");
        const requestId = ++rosterRequest.current;
        setRosterLoading(true);
        try {
            const params = new URLSearchParams({ date, label });
            params.set(kind === "batch" ? "batchId" : "classId", id);
            const res = await fetch(`/api/attendance/roster?${params}`);
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not load the roster.");
            if (requestId !== rosterRequest.current) return; // a newer request superseded this one
            const next = new Map<string, Status>();
            for (const student of json.students as RosterStudent[]) {
                if (student.status) next.set(student.id, student.status);
            }
            setRoster(json);
            setStatuses(new Map(next));
            setSavedStatuses(next);
        } catch (error) {
            if (requestId === rosterRequest.current) toast.error((error as Error).message);
        } finally {
            if (requestId === rosterRequest.current) setRosterLoading(false);
        }
    }, [scope, date, label]);

    useEffect(() => { void loadRoster(); }, [loadRoster]);

    /** Runs the action now, or after the user confirms discarding unsaved marks. */
    function guard(action: () => void) {
        if (isDirty) setPendingAction(() => action);
        else action();
    }

    function setStudentStatus(studentId: string, status: Status) {
        setStatuses((current) => {
            const next = new Map(current);
            next.set(studentId, status);
            return next;
        });
    }

    function markAllUnmarked(status: Status) {
        if (!roster) return;
        setStatuses((current) => {
            const next = new Map(current);
            for (const student of roster.students) if (!next.has(student.id)) next.set(student.id, status);
            return next;
        });
    }

    async function save() {
        if (!roster || statuses.size === 0) return;
        setSaving(true);
        try {
            const entries = Array.from(statuses.entries()).map(([studentId, status]) => ({ studentId, status }));
            const res = await fetch("/api/attendance", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...(roster.scope.kind === "batch" ? { batchId: roster.scope.id } : { classId: roster.scope.id }),
                    date: roster.date,
                    label: roster.label,
                    entries,
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not save attendance.");
            setSavedStatuses(new Map(statuses));
            toast.success(`Attendance saved · ${json.percent ?? 0}% present`);
            void loadDay(roster.date);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    const counts = useMemo(() => countStatuses(statuses), [statuses]);
    const total = roster?.students.length || 0;
    const unmarked = Math.max(0, total - statuses.size);
    const visibleStudents = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const list = roster?.students || [];
        if (!needle) return list;
        return list.filter((student) => student.name.toLowerCase().includes(needle) || student.studentCode?.toLowerCase().includes(needle));
    }, [roster, query]);

    const dayTotals = useMemo(() => {
        const totals: Counts = { PRESENT: 0, ABSENT: 0, LATE: 0, LEAVE: 0 };
        for (const session of daySessions) for (const status of STATUSES) totals[status] += session.counts[status];
        return totals;
    }, [daySessions]);

    const noClasses = options !== null && options.length === 0;

    return (
        <PageShell width="wide">
            <AdminHeader
                icon={CalendarCheck2}
                eyebrow="Operations"
                title="Attendance"
                description="Take a roll call for any batch or class, then review the whole day at a glance. Marks are saved per student, so you can finish a register in parts."
                meta={
                    <>
                        <Pill tone="brand" icon={ClipboardList}>{daySessions.length} roll call{daySessions.length === 1 ? "" : "s"} on this day</Pill>
                        <Pill tone="ok">{dayTotals.PRESENT + dayTotals.LATE} attended</Pill>
                        <Pill tone="danger">{dayTotals.ABSENT} absent</Pill>
                        <Pill tone="info">{dayTotals.LEAVE} on leave</Pill>
                    </>
                }
            />

            {/* Controls */}
            <section className="surface p-4 sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[180px_minmax(0,1fr)_220px]">
                    <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Date</span>
                        <input
                            type="date"
                            value={date}
                            max={todayInIndia()}
                            onChange={(event) => {
                                const next = event.target.value;
                                if (!next) return;
                                guard(() => setDate(next));
                            }}
                            className={adminInputClass}
                        />
                    </label>
                    <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Batch or class</span>
                        <select
                            value={scope}
                            disabled={options === null || noClasses}
                            onChange={(event) => {
                                const next = event.target.value;
                                guard(() => {
                                    setScope(next);
                                    setQuery("");
                                });
                            }}
                            className={adminInputClass}
                        >
                            <option value="">{options === null ? "Loading…" : noClasses ? "No classes yet" : "Choose who you're marking…"}</option>
                            {(options || []).map((academicClass) => (
                                <optgroup key={academicClass.id} label={academicClass.name}>
                                    <option value={scopeValue("class", academicClass.id)}>
                                        Whole class · {academicClass.studentCount} students
                                    </option>
                                    {academicClass.batches.map((batch) => (
                                        <option key={batch.id} value={scopeValue("batch", batch.id)}>
                                            {batch.name} · {batch.studentCount} students
                                        </option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    </label>
                    <label className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Period / subject (optional)</span>
                        <input
                            value={labelInput}
                            onChange={(event) => setLabelInput(event.target.value)}
                            onBlur={() => {
                                const next = labelInput.replace(/\s+/g, " ").trim();
                                if (next === label) return;
                                if (isDirty) {
                                    // Revert the field; apply only if the user confirms.
                                    setLabelInput(label);
                                    setPendingAction(() => () => { setLabel(next); setLabelInput(next); });
                                    return;
                                }
                                setLabel(next);
                            }}
                            onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }}
                            placeholder="Whole day"
                            maxLength={80}
                            className={adminInputClass}
                        />
                    </label>
                </div>
                <p className="mt-3 text-xs text-ink-soft">{formatLongDate(date)}</p>
            </section>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
                {/* Roster */}
                <section className="surface flex min-w-0 flex-col overflow-hidden">
                    {noClasses ? (
                        <div className="p-4 sm:p-5">
                            <AdminEmpty icon={Users} title="No classes yet" description="Create classes and batches in Operations → Classes, and assign students to them, to take attendance." />
                        </div>
                    ) : !scope ? (
                        <div className="p-4 sm:p-5">
                            <AdminEmpty icon={Users} title="Choose a batch or class" description="Pick who you're taking attendance for. Today's date is selected by default." />
                        </div>
                    ) : rosterLoading && !roster ? (
                        <div className="grid place-items-center py-20 text-ink-soft"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading roster" /></div>
                    ) : roster ? (
                        <>
                            <div className="flex flex-col gap-3 border-b border-parchment-line px-4 py-4 sm:px-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <h2 className="text-base font-bold leading-tight text-ink">
                                            {roster.scope.className ? `${roster.scope.className} · ` : ""}{roster.scope.name}
                                            {roster.label ? <span className="text-ink-soft"> · {roster.label}</span> : null}
                                        </h2>
                                        <p className="mt-1 text-xs text-ink-soft">
                                            {total} student{total === 1 ? "" : "s"}
                                            {roster.session?.takenBy ? ` · last saved by ${roster.session.takenBy}` : " · not taken yet"}
                                        </p>
                                    </div>
                                    {rosterLoading ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-label="Refreshing" /> : null}
                                </div>
                                {total > 0 ? (
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                        <label className="relative block flex-1">
                                            <span className="sr-only">Search students</span>
                                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                                            <input
                                                type="search"
                                                value={query}
                                                onChange={(event) => setQuery(event.target.value)}
                                                placeholder="Search name or code"
                                                className={cn(adminInputClass, "h-9 pl-9")}
                                            />
                                        </label>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => markAllUnmarked("PRESENT")}
                                                disabled={unmarked === 0}
                                                className="btn btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 sm:flex-none"
                                            >
                                                <CheckCheck className="h-4 w-4" aria-hidden="true" /> Rest present
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setStatuses(new Map(savedStatuses))}
                                                disabled={!isDirty}
                                                className="btn btn-ghost inline-flex items-center justify-center gap-1.5"
                                                title="Undo unsaved changes"
                                            >
                                                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Undo
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>

                            {total === 0 ? (
                                <div className="p-4 sm:p-5">
                                    <AdminEmpty icon={Users} title="No active students here" description="Only students with status Active appear on the roster. Assign students to this batch or class from the Students hub." />
                                </div>
                            ) : visibleStudents.length === 0 ? (
                                <p className="px-5 py-10 text-center text-sm text-ink-soft">No students match &ldquo;{query}&rdquo;.</p>
                            ) : (
                                <ul className="divide-y divide-parchment-line">
                                    {visibleStudents.map((student, index) => {
                                        const current = statuses.get(student.id) || null;
                                        const changed = savedStatuses.get(student.id) !== current;
                                        return (
                                            <li key={student.id} className={cn("flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5", changed && "bg-marigold-50/50")}>
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums text-ink-soft">{index + 1}</span>
                                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-parchment-deep text-sm font-bold text-ink">
                                                        {student.name.trim().charAt(0).toUpperCase()}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-bold text-ink">{student.name}</p>
                                                        {student.studentCode ? <p className="truncate font-mono text-[11px] text-ink-soft">{student.studentCode}</p> : null}
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-4 gap-1.5 sm:flex sm:shrink-0" role="radiogroup" aria-label={`Attendance for ${student.name}`}>
                                                    {STATUSES.map((status) => {
                                                        const meta = STATUS_META[status];
                                                        const active = current === status;
                                                        return (
                                                            <button
                                                                key={status}
                                                                type="button"
                                                                role="radio"
                                                                aria-checked={active}
                                                                title={meta.label}
                                                                onClick={() => setStudentStatus(student.id, status)}
                                                                className={cn(
                                                                    "h-10 min-w-[44px] rounded-lg border px-2 text-sm font-bold transition sm:h-9",
                                                                    active ? meta.active : cn("border-parchment-line bg-white", meta.idle)
                                                                )}
                                                            >
                                                                <span className="sm:hidden">{meta.label}</span>
                                                                <span className="hidden sm:inline">{meta.short}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}

                            {total > 0 ? (
                                <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-parchment-line bg-parchment-card/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                        <Pill tone="ok">{counts.PRESENT} present</Pill>
                                        <Pill tone="danger">{counts.ABSENT} absent</Pill>
                                        <Pill tone="warn">{counts.LATE} late</Pill>
                                        <Pill tone="info">{counts.LEAVE} leave</Pill>
                                        {unmarked > 0 ? <Pill>{unmarked} unmarked</Pill> : null}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={save}
                                        disabled={saving || statuses.size === 0 || !isDirty}
                                        className="btn btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-60"
                                    >
                                        {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
                                        {saving ? "Saving…" : isDirty ? "Save attendance" : "Saved"}
                                    </button>
                                </div>
                            ) : null}
                        </>
                    ) : null}
                </section>

                {/* Day overview */}
                <aside className="surface flex min-w-0 flex-col self-start overflow-hidden">
                    <div className="flex items-center justify-between gap-2 border-b border-parchment-line px-4 py-3">
                        <h2 className="text-sm font-bold text-ink">Roll calls this day</h2>
                        {dayLoading ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-label="Loading" /> : null}
                    </div>
                    {daySessions.length === 0 ? (
                        <p className="px-4 py-8 text-center text-xs leading-5 text-ink-soft">No attendance taken on this date yet.</p>
                    ) : (
                        <ul className="divide-y divide-parchment-line">
                            {daySessions.map((session) => {
                                const value = scopeValue(session.scope.kind, session.scope.id);
                                const isCurrent = value === scope && session.label === label;
                                return (
                                    <li key={session.id}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (isCurrent) return;
                                                guard(() => {
                                                    setScope(value);
                                                    setLabel(session.label);
                                                    setLabelInput(session.label);
                                                });
                                            }}
                                            className={cn("flex w-full flex-col gap-1.5 px-4 py-3 text-left transition hover:bg-parchment/60", isCurrent && "bg-marigold-50/60")}
                                        >
                                            <span className="flex items-center justify-between gap-2">
                                                <span className="min-w-0 truncate text-sm font-bold text-ink">
                                                    {session.scope.className ? `${session.scope.className} · ` : ""}{session.scope.name}
                                                </span>
                                                <span className="shrink-0 text-sm font-bold text-ink">{session.percent ?? 0}%</span>
                                            </span>
                                            {session.label ? <span className="text-[11px] font-semibold text-ink-soft">{session.label}</span> : null}
                                            <span className="text-[11px] text-ink-soft">
                                                {session.counts.PRESENT} P · {session.counts.ABSENT} A · {session.counts.LATE} L · {session.counts.LEAVE} Lv
                                                {session.takenBy ? ` · ${session.takenBy}` : ""}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </aside>
            </div>

            <ConfirmDialog
                open={pendingAction !== null}
                title="Discard unsaved attendance?"
                description="You've marked students on this roster without saving. Switching now will lose those marks."
                confirmLabel="Discard"
                variant="warning"
                onCancel={() => setPendingAction(null)}
                onConfirm={() => {
                    const action = pendingAction;
                    setPendingAction(null);
                    // Clear dirty state first so the switch doesn't re-prompt.
                    setStatuses(new Map(savedStatuses));
                    action?.();
                }}
            />
        </PageShell>
    );
}
