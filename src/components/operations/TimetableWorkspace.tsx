"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, Clock, Loader2, MapPin, Plus, Trash2, UserRound } from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";
import { FormDialog } from "@/components/ui/FormDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AdminEmpty, AdminHeader, Field, Pill, adminInputClass } from "@/components/admin/AdminUI";
import { cn } from "@/lib/utils";

type Slot = {
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    subject: string;
    room: string | null;
    note: string | null;
    teacherId: string | null;
    teacherName: string | null;
    scope: { kind: "batch" | "class"; id: string; name: string; className: string | null };
};
type Person = { id: string; name: string; designation: string | null; role: string };
type AcademicOption = { id: string; name: string; batches: Array<{ id: string; name: string }> };
type View = { kind: "mine" } | { kind: "scope"; value: string } | { kind: "teacher"; id: string };

const DAYS = [
    { n: 1, short: "Mon", long: "Monday" },
    { n: 2, short: "Tue", long: "Tuesday" },
    { n: 3, short: "Wed", long: "Wednesday" },
    { n: 4, short: "Thu", long: "Thursday" },
    { n: 5, short: "Fri", long: "Friday" },
    { n: 6, short: "Sat", long: "Saturday" },
    { n: 7, short: "Sun", long: "Sunday" },
];

type Draft = { id?: string; dayOfWeek: number; startTime: string; endTime: string; subject: string; teacherId: string; room: string; note: string };

function todayIsoDay() {
    const day = new Date().toLocaleDateString("en-US", { weekday: "short", timeZone: "Asia/Kolkata" });
    return DAYS.find((d) => d.short === day)?.n ?? 1;
}

function scopeLabel(slot: Slot) {
    return slot.scope.className ? `${slot.scope.className} · ${slot.scope.name}` : slot.scope.name;
}

export function TimetableWorkspace() {
    const [canManage, setCanManage] = useState<boolean | null>(null);
    const [view, setView] = useState<View>({ kind: "mine" });
    const [slots, setSlots] = useState<Slot[]>([]);
    const [loading, setLoading] = useState(true);
    const [options, setOptions] = useState<AcademicOption[]>([]);
    const [people, setPeople] = useState<Person[]>([]);
    const [mobileDay, setMobileDay] = useState(todayIsoDay);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const viewChosenRef = useRef(false);

    const load = useCallback(async (target: View) => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (target.kind === "mine") params.set("teacher", "me");
            else if (target.kind === "teacher") params.set("teacherId", target.id);
            else {
                const [kind, id] = target.value.split(":");
                params.set(kind === "batch" ? "batchId" : "classId", id);
            }
            const res = await fetch(`/api/timetable?${params}`);
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not load the timetable.");
            setSlots(json.slots || []);
            setCanManage(Boolean(json.canManage));
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void load(view); }, [view, load]);

    // Pickers are only needed by people who manage the timetable.
    useEffect(() => {
        if (!canManage) return;
        let cancelled = false;
        Promise.all([
            fetch("/api/operations/academic-options").then((r) => r.json()).catch(() => ({})),
            fetch("/api/org/people").then((r) => r.json()).catch(() => ({})),
        ]).then(([academic, staff]) => {
            if (cancelled) return;
            const classes: AcademicOption[] = academic.classes || [];
            setOptions(classes);
            setPeople(staff.people || []);
            // Managers land on a batch (their own week is usually empty).
            if (!viewChosenRef.current && classes.length > 0) {
                const first = classes[0];
                setView({ kind: "scope", value: first.batches[0] ? `batch:${first.batches[0].id}` : `class:${first.id}` });
            }
            viewChosenRef.current = true;
        });
        return () => { cancelled = true; };
    }, [canManage]);

    const byDay = useMemo(() => {
        const map = new Map<number, Slot[]>();
        for (const slot of slots) {
            const list = map.get(slot.dayOfWeek) || [];
            list.push(slot);
            map.set(slot.dayOfWeek, list);
        }
        return map;
    }, [slots]);

    // Show Mon–Sat always; Sunday only when something is scheduled on it.
    const visibleDays = DAYS.filter((day) => day.n <= 6 || (byDay.get(7)?.length ?? 0) > 0);
    const isScopeView = view.kind === "scope";
    const totalMinutes = slots.reduce((sum, slot) => {
        const [sh, sm] = slot.startTime.split(":").map(Number);
        const [eh, em] = slot.endTime.split(":").map(Number);
        return sum + (eh * 60 + em - (sh * 60 + sm));
    }, 0);

    function openNew(dayOfWeek = mobileDay) {
        setFormError(null);
        setDraft({ dayOfWeek, startTime: "09:00", endTime: "09:45", subject: "", teacherId: "", room: "", note: "" });
    }

    function openEdit(slot: Slot) {
        if (!canManage) return;
        setFormError(null);
        setDraft({
            id: slot.id,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            subject: slot.subject,
            teacherId: slot.teacherId || "",
            room: slot.room || "",
            note: slot.note || "",
        });
    }

    async function saveDraft() {
        if (!draft) return;
        setSaving(true);
        setFormError(null);
        try {
            const payload: Record<string, unknown> = {
                dayOfWeek: draft.dayOfWeek,
                startTime: draft.startTime,
                endTime: draft.endTime,
                subject: draft.subject,
                teacherId: draft.teacherId || null,
                room: draft.room,
                note: draft.note,
            };
            if (!draft.id && view.kind === "scope") {
                const [kind, id] = view.value.split(":");
                payload[kind === "batch" ? "batchId" : "classId"] = id;
            }
            const res = await fetch(draft.id ? `/api/timetable/${draft.id}` : "/api/timetable", {
                method: draft.id ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                setFormError(json?.error || "Could not save the period.");
                return;
            }
            toast.success(draft.id ? "Period updated" : "Period added");
            setDraft(null);
            void load(view);
        } catch {
            setFormError("Could not save the period.");
        } finally {
            setSaving(false);
        }
    }

    async function deleteDraft() {
        if (!draft?.id) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/timetable/${draft.id}`, { method: "DELETE" });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "Could not remove the period.");
            toast.success("Period removed");
            setConfirmDelete(false);
            setDraft(null);
            void load(view);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    const viewValue = view.kind === "mine" ? "mine" : view.kind === "teacher" ? `teacher:${view.id}` : view.value;

    const slotCard = (slot: Slot) => (
        <button
            key={slot.id}
            type="button"
            onClick={() => openEdit(slot)}
            disabled={!canManage}
            className={cn(
                "w-full rounded-xl border border-parchment-line bg-white p-3 text-left transition",
                canManage ? "hover:border-marigold-300 hover:shadow-sm" : "cursor-default"
            )}
        >
            <p className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums text-marigold-700">
                <Clock className="h-3 w-3" aria-hidden="true" /> {slot.startTime}–{slot.endTime}
            </p>
            <p className="mt-1 text-sm font-bold leading-snug text-ink">{slot.subject}</p>
            <div className="mt-1.5 space-y-0.5 text-[11px] text-ink-soft">
                {!isScopeView ? <p className="truncate font-semibold text-ink">{scopeLabel(slot)}</p> : null}
                {view.kind !== "mine" && view.kind !== "teacher" ? (
                    <p className="flex items-center gap-1 truncate"><UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />{slot.teacherName || "No teacher"}</p>
                ) : null}
                {slot.room ? <p className="flex items-center gap-1 truncate"><MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />{slot.room}</p> : null}
            </div>
        </button>
    );

    return (
        <PageShell width="wide">
            <AdminHeader
                icon={CalendarClock}
                eyebrow="Operations"
                title="Timetable"
                description="Weekly periods for every batch and class. Teachers see their own week; clashes for a batch or a teacher are blocked automatically."
                meta={
                    <>
                        <Pill tone="brand">{slots.length} period{slots.length === 1 ? "" : "s"} in this view</Pill>
                        <Pill>{Math.round((totalMinutes / 60) * 10) / 10} h / week</Pill>
                    </>
                }
                actions={
                    canManage && isScopeView ? (
                        <button type="button" onClick={() => openNew()} className="btn btn-primary inline-flex items-center gap-2">
                            <Plus className="h-4 w-4" aria-hidden="true" /> Add period
                        </button>
                    ) : null
                }
            />

            <section className="surface p-4 sm:p-5">
                <Field label="Show timetable for" htmlFor="tt-view" className="sm:max-w-md">
                    <select
                        id="tt-view"
                        value={viewValue}
                        onChange={(event) => {
                            const value = event.target.value;
                            viewChosenRef.current = true;
                            if (value === "mine") setView({ kind: "mine" });
                            else if (value.startsWith("teacher:")) setView({ kind: "teacher", id: value.slice(8) });
                            else setView({ kind: "scope", value });
                        }}
                        className={adminInputClass}
                    >
                        <option value="mine">My teaching week</option>
                        {canManage && options.length > 0 ? (
                            <optgroup label="Batches & classes">
                                {options.flatMap((academicClass) => [
                                    <option key={`c-${academicClass.id}`} value={`class:${academicClass.id}`}>{academicClass.name} (whole class)</option>,
                                    ...academicClass.batches.map((batch) => (
                                        <option key={`b-${batch.id}`} value={`batch:${batch.id}`}>{academicClass.name} · {batch.name}</option>
                                    )),
                                ])}
                            </optgroup>
                        ) : null}
                        {canManage && people.length > 0 ? (
                            <optgroup label="Teachers">
                                {people.map((person) => (
                                    <option key={person.id} value={`teacher:${person.id}`}>{person.name}{person.designation ? ` · ${person.designation.replace(/_/g, " ").toLowerCase()}` : ""}</option>
                                ))}
                            </optgroup>
                        ) : null}
                    </select>
                </Field>
                {canManage && !isScopeView ? (
                    <p className="mt-2 text-xs text-ink-soft">Choose a batch or class to add or change periods.</p>
                ) : null}
            </section>

            {loading && slots.length === 0 ? (
                <div className="grid place-items-center py-20 text-ink-soft"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>
            ) : slots.length === 0 ? (
                <AdminEmpty
                    icon={CalendarClock}
                    title={view.kind === "mine" ? "No periods assigned to you" : "No periods yet"}
                    description={
                        view.kind === "mine"
                            ? "When an admin assigns you to periods in a batch timetable, your week appears here."
                            : canManage && isScopeView
                                ? "Add the first period for this batch."
                                : "Nothing is scheduled in this view."
                    }
                >
                    {canManage && isScopeView ? (
                        <button type="button" onClick={() => openNew()} className="btn btn-primary inline-flex items-center gap-2">
                            <Plus className="h-4 w-4" aria-hidden="true" /> Add period
                        </button>
                    ) : null}
                </AdminEmpty>
            ) : (
                <>
                    {/* Phones: one day at a time */}
                    <section className="md:hidden">
                        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Day">
                            {visibleDays.map((day) => {
                                const active = mobileDay === day.n;
                                const count = byDay.get(day.n)?.length ?? 0;
                                return (
                                    <button
                                        key={day.n}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setMobileDay(day.n)}
                                        className={cn(
                                            "flex h-12 min-w-[52px] shrink-0 flex-col items-center justify-center rounded-xl border text-xs font-bold transition",
                                            active ? "border-ink bg-ink text-white" : "border-parchment-line bg-white text-ink-soft"
                                        )}
                                    >
                                        {day.short}
                                        <span className={cn("text-[10px] font-semibold", active ? "text-white/70" : "text-ink-soft/70")}>{count}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="space-y-2">
                            {(byDay.get(mobileDay) || []).map(slotCard)}
                            {(byDay.get(mobileDay)?.length ?? 0) === 0 ? (
                                <p className="rounded-xl border border-dashed border-parchment-line px-4 py-8 text-center text-xs text-ink-soft">Nothing on {DAYS[mobileDay - 1].long}.</p>
                            ) : null}
                            {canManage && isScopeView ? (
                                <button type="button" onClick={() => openNew(mobileDay)} className="btn btn-secondary inline-flex w-full items-center justify-center gap-2">
                                    <Plus className="h-4 w-4" aria-hidden="true" /> Add to {DAYS[mobileDay - 1].long}
                                </button>
                            ) : null}
                        </div>
                    </section>

                    {/* Tablets and up: whole week */}
                    <section className={cn("hidden gap-3 md:grid", visibleDays.length === 7 ? "md:grid-cols-4 xl:grid-cols-7" : "md:grid-cols-3 xl:grid-cols-6")}>
                        {visibleDays.map((day) => (
                            <div key={day.n} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-parchment-line bg-parchment/50 p-2.5">
                                <div className="flex items-center justify-between px-1">
                                    <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-ink">{day.short}</p>
                                    {canManage && isScopeView ? (
                                        <button
                                            type="button"
                                            onClick={() => openNew(day.n)}
                                            aria-label={`Add period on ${day.long}`}
                                            className="grid h-6 w-6 place-items-center rounded-md text-ink-soft hover:bg-white hover:text-ink"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                        </button>
                                    ) : null}
                                </div>
                                {(byDay.get(day.n) || []).map(slotCard)}
                                {(byDay.get(day.n)?.length ?? 0) === 0 ? <p className="px-1 py-3 text-[11px] text-ink-soft/70">—</p> : null}
                            </div>
                        ))}
                    </section>
                </>
            )}

            <FormDialog
                open={draft !== null}
                title={draft?.id ? "Edit period" : "Add period"}
                description={isScopeView ? "Teachers and the batch are checked for clashes when you save." : undefined}
                onClose={() => setDraft(null)}
                busy={saving}
                footer={
                    <>
                        {draft?.id ? (
                            <button type="button" onClick={() => setConfirmDelete(true)} disabled={saving} className="btn btn-danger-outline inline-flex items-center justify-center gap-1.5 sm:mr-auto">
                                <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
                            </button>
                        ) : null}
                        <button type="button" onClick={() => setDraft(null)} disabled={saving} className="btn btn-ghost">Cancel</button>
                        <button type="button" onClick={saveDraft} disabled={saving || !draft?.subject.trim()} className="btn btn-primary inline-flex items-center justify-center gap-2">
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                            {draft?.id ? "Save changes" : "Add period"}
                        </button>
                    </>
                }
            >
                {draft ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {formError ? (
                            <p role="alert" className="rounded-lg border border-seal-200 bg-seal-50 px-3 py-2 text-xs font-semibold text-seal-700 sm:col-span-2">{formError}</p>
                        ) : null}
                        <Field label="Subject / activity" htmlFor="tt-subject" className="sm:col-span-2">
                            <input id="tt-subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} maxLength={80} placeholder="Physics" className={adminInputClass} />
                        </Field>
                        <Field label="Day" htmlFor="tt-day">
                            <select id="tt-day" value={draft.dayOfWeek} onChange={(e) => setDraft({ ...draft, dayOfWeek: Number(e.target.value) })} className={adminInputClass}>
                                {DAYS.map((day) => <option key={day.n} value={day.n}>{day.long}</option>)}
                            </select>
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Starts" htmlFor="tt-start">
                                <input id="tt-start" type="time" value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} className={adminInputClass} />
                            </Field>
                            <Field label="Ends" htmlFor="tt-end">
                                <input id="tt-end" type="time" value={draft.endTime} onChange={(e) => setDraft({ ...draft, endTime: e.target.value })} className={adminInputClass} />
                            </Field>
                        </div>
                        <Field label="Teacher" htmlFor="tt-teacher">
                            <select id="tt-teacher" value={draft.teacherId} onChange={(e) => setDraft({ ...draft, teacherId: e.target.value })} className={adminInputClass}>
                                <option value="">Not assigned</option>
                                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Room (optional)" htmlFor="tt-room">
                            <input id="tt-room" value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} maxLength={40} placeholder="Room 2" className={adminInputClass} />
                        </Field>
                        <Field label="Note (optional)" htmlFor="tt-note" className="sm:col-span-2">
                            <input id="tt-note" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} maxLength={300} placeholder="Lab session, bring practical files" className={adminInputClass} />
                        </Field>
                    </div>
                ) : null}
            </FormDialog>

            <ConfirmDialog
                open={confirmDelete}
                title="Remove this period?"
                description="It will disappear from the batch timetable and the teacher's week."
                confirmLabel="Remove"
                loading={saving}
                onCancel={() => setConfirmDelete(false)}
                onConfirm={deleteDraft}
            />
        </PageShell>
    );
}
