"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Loaded<T> = { state: "loading" } | { state: "error" } | { state: "ready"; data: T };

type AttendanceDay = {
    sessions: Array<{ id: string }>;
    totals: { counts: Record<string, number>; percent: number | null };
};
type TaskList = { tasks: Array<{ id: string; dueDate: string | null }>; today: string };
type Week = { slots: Array<{ dayOfWeek: number; startTime: string; subject?: string | null }> };

function useJson<T>(url: string | null) {
    const [value, setValue] = useState<Loaded<T>>({ state: "loading" });
    useEffect(() => {
        if (!url) return;
        const controller = new AbortController();
        fetch(url, { signal: controller.signal })
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error("Request failed"))))
            .then((data: T) => setValue({ state: "ready", data }))
            .catch(() => {
                if (!controller.signal.aborted) setValue({ state: "error" });
            });
        return () => controller.abort();
    }, [url]);
    return value;
}

function Tile({ label, value, detail, href, action }: { label: string; value: string; detail: string; href?: string; action?: string }) {
    const body = (
        <>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
            {href ? <b>{action} <ArrowRight aria-hidden="true" /></b> : null}
        </>
    );
    return href
        ? <Link href={href} className="nx-today-tile">{body}</Link>
        : <div className="nx-today-tile">{body}</div>;
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** What needs attention today, limited to the apps this person can open. */
export function TodayStrip({ tools }: { tools: string[] }) {
    const [today, setToday] = useState<{ iso: string; weekday: number } | null>(null);
    useEffect(() => {
        // Attendance dates and the timetable follow the institute's day (IST), as the server does.
        const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
        setToday({ iso, weekday: new Date(`${iso}T00:00:00Z`).getUTCDay() });
    }, []);

    const canAttendance = tools.includes("attendance");
    const canTasks = tools.includes("task-followups");
    const attendance = useJson<AttendanceDay>(today && canAttendance ? `/api/attendance?date=${today.iso}` : null);
    const tasks = useJson<TaskList>(canTasks ? "/api/tasks?status=open" : null);
    const week = useJson<Week>(today ? "/api/timetable?teacher=me" : null);

    const classesToday = week.state === "ready" && today
        ? week.data.slots.filter((slot) => slot.dayOfWeek % 7 === today.weekday)
        : [];
    if (!canAttendance && !canTasks && classesToday.length === 0) return null;

    const taskTile = () => {
        if (tasks.state !== "ready") {
            return { value: tasks.state === "loading" ? "…" : "–", detail: tasks.state === "loading" ? "Checking" : "Could not load. Open to retry." };
        }
        const overdue = tasks.data.tasks.filter((task) => task.dueDate && task.dueDate.slice(0, 10) < tasks.data.today).length;
        const due = tasks.data.tasks.filter((task) => task.dueDate?.slice(0, 10) === tasks.data.today).length;
        const parts = [overdue ? `${overdue} overdue` : "", due ? `${due} due today` : ""].filter(Boolean);
        return { value: String(tasks.data.tasks.length), detail: parts.join(", ") || (tasks.data.tasks.length ? "Nothing overdue" : "All clear") };
    };
    const attendanceTile = () => {
        if (attendance.state !== "ready") {
            return { value: attendance.state === "loading" ? "…" : "–", detail: attendance.state === "loading" ? "Checking" : "Could not load. Open to retry.", action: "Open attendance" };
        }
        const { sessions, totals } = attendance.data;
        if (!sessions.length) return { value: "Not taken", detail: "No roll call saved today", action: "Take attendance" };
        const absent = totals.counts.ABSENT || 0;
        return {
            value: totals.percent === null ? "–" : `${totals.percent}%`,
            detail: `${plural(sessions.length, "roll call")}, ${absent} absent`,
            action: "Open attendance",
        };
    };

    return (
        <section className="nx-today" aria-label="Today">
            {canAttendance ? <Tile label="Attendance today" href="/operations/attendance" {...attendanceTile()} /> : null}
            {canTasks ? <Tile label="Open tasks" href="/operations/tasks" action="Open tasks" {...taskTile()} /> : null}
            {classesToday.length ? (
                <Tile
                    label="Your classes today"
                    value={String(classesToday.length)}
                    detail={`First at ${classesToday[0].startTime}${classesToday[0].subject ? `, ${classesToday[0].subject}` : ""}`}
                    href={tools.includes("timetable") ? "/operations/timetable" : undefined}
                    action="See timetable"
                />
            ) : null}
        </section>
    );
}
