"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowRight,
    BookOpen,
    Bus,
    CalendarCheck2,
    CheckCircle2,
    ChevronRight,
    ClipboardCheck,
    Clock3,
    Download,
    FileCheck2,
    GraduationCap,
    Library,
    ListFilter,
    Loader2,
    Plus,
    Route,
    ScanLine,
    Search,
    Sparkles,
    Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageShell } from "@/components/ui/PageShell";

export type OperationsModuleId =
    | "classes"
    | "transport"
    | "omr"
    | "documents"
    | "attendance"
    | "timetable"
    | "tasks";

type OperationsRow = {
    id: string;
    title: string;
    secondary: string;
    owner: string;
    status: string;
    meta: string;
};

type OperationsModule = {
    id: OperationsModuleId;
    permission: string;
    label: string;
    shortLabel: string;
    description: string;
    route: string;
    icon: LucideIcon;
    tone: string;
    actionLabel: string;
    primaryLabel: string;
    primaryPlaceholder: string;
    secondaryLabel: string;
    secondaryPlaceholder: string;
    columns: [string, string, string, string];
    statuses: string[];
    metrics: Array<{ label: string; value: string; note: string }>;
    libraryHref?: string;
};

const MODULES: OperationsModule[] = [
    {
        id: "classes",
        permission: "classes",
        label: "Classes & Batches",
        shortLabel: "Classes",
        description: "Plan batches, map teachers, monitor capacity, and keep every class group visible.",
        route: "/operations/classes",
        icon: GraduationCap,
        tone: "blue",
        actionLabel: "Create class",
        primaryLabel: "Class or batch name",
        primaryPlaceholder: "Grade 9 · Foundation",
        secondaryLabel: "Schedule and room",
        secondaryPlaceholder: "Mon–Sat · 08:00 · Room 204",
        columns: ["Class / batch", "Schedule", "Teacher", "Strength"],
        statuses: ["Active", "Admissions open", "Paused"],
        metrics: [
            { label: "Active classes", value: "12", note: "Across 4 programs" },
            { label: "Students mapped", value: "438", note: "91% capacity" },
            { label: "Teachers", value: "26", note: "4 substitutes ready" },
        ],
    },
    {
        id: "transport",
        permission: "transport",
        label: "Transport Management",
        shortLabel: "Transport",
        description: "Track routes, vehicles, drivers, pickup coverage, and today’s transport exceptions.",
        route: "/operations/transport",
        icon: Bus,
        tone: "emerald",
        actionLabel: "Add route",
        primaryLabel: "Route name",
        primaryPlaceholder: "Route 07 · North Campus",
        secondaryLabel: "Stops and timing",
        secondaryPlaceholder: "14 stops · Starts 06:35",
        columns: ["Route / vehicle", "Coverage", "Driver", "Today"],
        statuses: ["On route", "Ready", "Attention"],
        metrics: [
            { label: "Active routes", value: "8", note: "42 pickup points" },
            { label: "Students", value: "216", note: "Transport enrolled" },
            { label: "Fleet ready", value: "7/8", note: "1 service alert" },
        ],
    },
    {
        id: "omr",
        permission: "omr-evaluation",
        label: "OMR Evaluation",
        shortLabel: "OMR",
        description: "Run paper evaluations, review uncertain bubbles, publish scores, and export mark sheets.",
        route: "/operations/omr",
        icon: ScanLine,
        tone: "violet",
        actionLabel: "New evaluation",
        primaryLabel: "Evaluation name",
        primaryPlaceholder: "NEET Mock Test · Series 09",
        secondaryLabel: "Paper configuration",
        secondaryPlaceholder: "180 questions · 720 marks",
        columns: ["Evaluation", "Paper", "Coordinator", "Sheets"],
        statuses: ["Evaluated", "Scanning", "Review needed"],
        metrics: [
            { label: "Sheets today", value: "386", note: "98.4% confident" },
            { label: "Published", value: "4", note: "2 evaluations open" },
            { label: "Needs review", value: "17", note: "Low-confidence marks" },
        ],
    },
    {
        id: "documents",
        permission: "library",
        label: "Document Library",
        shortLabel: "Documents",
        description: "Organize books, PDFs, notes, policies, question sets, and AI-indexed institute knowledge.",
        route: "/operations/documents",
        icon: Library,
        tone: "amber",
        actionLabel: "Add collection",
        primaryLabel: "Collection name",
        primaryPlaceholder: "Grade 12 Physics Notes",
        secondaryLabel: "Scope",
        secondaryPlaceholder: "CBSE · Physics · English",
        columns: ["Collection", "Scope", "Maintainer", "Assets"],
        statuses: ["Indexed", "Processing", "Needs metadata"],
        metrics: [
            { label: "Library assets", value: "584", note: "Books, PDFs and notes" },
            { label: "AI indexed", value: "552", note: "94.5% searchable" },
            { label: "Collections", value: "36", note: "Across 11 subjects" },
        ],
        libraryHref: "/books",
    },
    {
        id: "attendance",
        permission: "attendance",
        label: "Attendance Command",
        shortLabel: "Attendance",
        description: "See class and staff attendance, late arrivals, absences, and unresolved exceptions.",
        route: "/operations/attendance",
        icon: CalendarCheck2,
        tone: "rose",
        actionLabel: "Open register",
        primaryLabel: "Register name",
        primaryPlaceholder: "Grade 10 A · Morning",
        secondaryLabel: "Session",
        secondaryPlaceholder: "Today · Period 1",
        columns: ["Register", "Session", "Owner", "Attendance"],
        statuses: ["Recorded", "Open", "Exception"],
        metrics: [
            { label: "Present today", value: "92.8%", note: "1,042 check-ins" },
            { label: "Late arrivals", value: "23", note: "7 require follow-up" },
            { label: "Open registers", value: "6", note: "Before 10:30" },
        ],
    },
    {
        id: "timetable",
        permission: "timetable",
        label: "Timetable & Substitution",
        shortLabel: "Timetable",
        description: "Coordinate periods, rooms, faculty assignments, and same-day substitutions.",
        route: "/operations/timetable",
        icon: Clock3,
        tone: "cyan",
        actionLabel: "Add schedule",
        primaryLabel: "Schedule name",
        primaryPlaceholder: "Grade 11 Science · Monday",
        secondaryLabel: "Time and room",
        secondaryPlaceholder: "09:00–09:45 · Lab 2",
        columns: ["Schedule", "Time / room", "Teacher", "Coverage"],
        statuses: ["Scheduled", "Substitute set", "Conflict"],
        metrics: [
            { label: "Periods today", value: "86", note: "Across 18 rooms" },
            { label: "Substitutions", value: "5", note: "All covered" },
            { label: "Conflicts", value: "2", note: "Need coordinator action" },
        ],
    },
    {
        id: "tasks",
        permission: "task-followups",
        label: "Tasks & Follow-ups",
        shortLabel: "Tasks",
        description: "Assign operational work, track owners and due dates, and close institute follow-ups.",
        route: "/operations/tasks",
        icon: ClipboardCheck,
        tone: "slate",
        actionLabel: "Create task",
        primaryLabel: "Task",
        primaryPlaceholder: "Call absent students’ parents",
        secondaryLabel: "Due date and priority",
        secondaryPlaceholder: "Today · High priority",
        columns: ["Task", "Due / priority", "Owner", "Progress"],
        statuses: ["In progress", "Done", "Blocked"],
        metrics: [
            { label: "Open tasks", value: "31", note: "8 due today" },
            { label: "Completed", value: "74%", note: "This week" },
            { label: "Blocked", value: "3", note: "Need admin decision" },
        ],
    },
];

function emptyRows(): Record<OperationsModuleId, OperationsRow[]> {
    return Object.fromEntries(
        Object.keys({ classes: [], transport: [], omr: [], documents: [], attendance: [], timetable: [], tasks: [] })
            .map((key) => [key, [] as OperationsRow[]])
    ) as Record<OperationsModuleId, OperationsRow[]>;
}

function statusClass(status: string) {
    const value = status.toLowerCase();
    if (value.includes("active") || value.includes("done") || value.includes("recorded") || value.includes("evaluated") || value.includes("indexed") || value.includes("ready") || value.includes("scheduled")) {
        return "is-success";
    }
    if (value.includes("attention") || value.includes("review") || value.includes("exception") || value.includes("conflict") || value.includes("blocked")) {
        return "is-danger";
    }
    return "is-progress";
}

export default function OperationsWorkspace({ initialModule = "classes" }: { initialModule?: OperationsModuleId }) {
    const router = useRouter();
    const { data: session, status: sessionStatus } = useSession();
    const [activeModuleId, setActiveModuleId] = useState<OperationsModuleId>(initialModule);
    const [rowsByModule, setRowsByModule] = useState(emptyRows);
    const [loadingRecords, setLoadingRecords] = useState(false);
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
    const [showComposer, setShowComposer] = useState(false);
    const [primaryDraft, setPrimaryDraft] = useState("");
    const [secondaryDraft, setSecondaryDraft] = useState("");
    const deferredQuery = useDeferredValue(query);

    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any).allowedTools as string[])
        : [];
    const allowedSet = useMemo(() => new Set(allowedTools), [allowedTools]);
    const availableModules = useMemo(
        () => role === "SYSTEM_ADMIN" ? MODULES : MODULES.filter((module) => allowedSet.has(module.permission)),
        [allowedSet, role]
    );
    const activeModule =
        availableModules.find((module) => module.id === activeModuleId) ||
        availableModules[0] ||
        MODULES[0];
    const currentRows = rowsByModule[activeModule.id] || [];

    const fetchRecords = useCallback(async (moduleId: OperationsModuleId) => {
        setLoadingRecords(true);
        try {
            const response = await fetch(`/api/operations/${moduleId}`, { cache: "no-store" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) return;
            const records = (data.records as Array<{
                id: string; title: string; secondary: string; owner: string; status: string; meta: string;
            }>) || [];
            setRowsByModule((current) => ({
                ...current,
                [moduleId]: records.map((r) => ({
                    id: r.id,
                    title: r.title,
                    secondary: r.secondary,
                    owner: r.owner,
                    status: r.status,
                    meta: r.meta,
                })),
            }));
        } catch {
            // silently ignore network errors
        } finally {
            setLoadingRecords(false);
        }
    }, []);

    useEffect(() => {
        setStatusFilter("all");
        setQuery("");
        setShowComposer(false);
        setPrimaryDraft("");
        setSecondaryDraft("");
        setSelectedRowId(null);
        if (sessionStatus === "authenticated") {
            void fetchRecords(activeModule.id);
        }
    }, [activeModule.id, sessionStatus, fetchRecords]);

    const filteredRows = useMemo(() => {
        const normalizedQuery = deferredQuery.trim().toLowerCase();
        return currentRows.filter((row) => {
            const matchesStatus = statusFilter === "all" || row.status === statusFilter;
            if (!matchesStatus) return false;
            if (!normalizedQuery) return true;
            return `${row.title} ${row.secondary} ${row.owner} ${row.status} ${row.meta}`
                .toLowerCase()
                .includes(normalizedQuery);
        });
    }, [currentRows, deferredQuery, statusFilter]);

    const selectedRow =
        currentRows.find((row) => row.id === selectedRowId) ||
        filteredRows[0] ||
        currentRows[0];
    const statusOptions = useMemo(
        () => Array.from(new Set(currentRows.map((row) => row.status))),
        [currentRows]
    );

    const computedMetrics = useMemo(() => {
        const primaryStatus = activeModule.statuses[0];
        const primaryCount = currentRows.filter((r) => r.status === primaryStatus).length;
        const uniqueOwners = new Set(currentRows.map((r) => r.owner).filter(Boolean)).size;
        return [
            { label: `Total ${activeModule.shortLabel}`, value: String(currentRows.length), note: `In this workspace` },
            { label: primaryStatus, value: String(primaryCount), note: `Records with this status` },
            { label: "Team members", value: String(uniqueOwners), note: "Unique owners" },
        ];
    }, [currentRows, activeModule.shortLabel, activeModule.statuses]);

    const openModule = (module: OperationsModule) => {
        setActiveModuleId(module.id);
        router.push(module.route);
    };

    const createRecord = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const title = primaryDraft.trim();
        if (!title) {
            toast.error(`${activeModule.primaryLabel} is required`);
            return;
        }
        try {
            const response = await fetch(`/api/operations/${activeModule.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title,
                    secondary: secondaryDraft.trim() || "",
                    owner: session?.user?.name || "",
                    status: activeModule.statuses[0],
                    meta: "",
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to create record");
            const created = data.record as OperationsRow;
            setRowsByModule((current) => ({
                ...current,
                [activeModule.id]: [created, ...current[activeModule.id]],
            }));
            setSelectedRowId(created.id);
            setPrimaryDraft("");
            setSecondaryDraft("");
            setShowComposer(false);
            toast.success(`${activeModule.shortLabel} record created`);
        } catch (error: any) {
            toast.error(error.message || "Failed to create record");
        }
    };

    const updateSelectedStatus = async (status: string) => {
        if (!selectedRow) return;
        try {
            const response = await fetch(`/api/operations/${activeModule.id}/${selectedRow.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Failed to update status");
            setRowsByModule((current) => ({
                ...current,
                [activeModule.id]: current[activeModule.id].map((row) =>
                    row.id === selectedRow.id ? { ...row, status } : row
                ),
            }));
            toast.success(`Status changed to ${status}`);
        } catch (error: any) {
            toast.error(error.message || "Failed to update status");
        }
    };

    const exportVisibleRows = () => {
        const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
        const csv = [
            activeModule.columns.join(","),
            ...filteredRows.map((row) =>
                [row.title, row.secondary, row.owner, `${row.status} · ${row.meta}`]
                    .map(escape)
                    .join(",")
            ),
        ].join("\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `nexora-${activeModule.id}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        toast.success("Current view exported");
    };

    if (sessionStatus === "loading") {
        return (
            <PageShell width="wide">
                <div className="operations-empty-access">
                    <Loader2 className="h-8 w-8 animate-spin" />
                    <h1>Loading institute tools</h1>
                    <p>Preparing your permitted operations workspace.</p>
                </div>
            </PageShell>
        );
    }

    if (availableModules.length === 0 && role !== "SYSTEM_ADMIN") {
        return (
            <PageShell width="wide">
                <div className="operations-empty-access">
                    <Sparkles className="h-10 w-10" />
                    <h1>No operations tools assigned yet</h1>
                    <p>Ask your workspace admin to grant Classes, Transport, OMR, Library, Attendance, Timetable, or Tasks.</p>
                    <Link href="/" className="btn btn-secondary">Back to dashboard</Link>
                </div>
            </PageShell>
        );
    }

    const ActiveIcon = activeModule.icon;

    return (
        <PageShell width="editor" className="operations-page">
            <header className={`operations-hero tone-${activeModule.tone}`}>
                <div className="operations-hero-copy">
                    <div className="operations-hero-icon">
                        <ActiveIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h1>{activeModule.label}</h1>
                        <p>{activeModule.description}</p>
                    </div>
                </div>
                <div className="operations-hero-actions">
                    {activeModule.libraryHref ? (
                        <Link href={activeModule.libraryHref} className="btn btn-secondary">
                            <BookOpen className="h-4 w-4" />
                            Open full library
                        </Link>
                    ) : null}
                    <button type="button" className="btn btn-primary" onClick={() => setShowComposer((open) => !open)}>
                        <Plus className="h-4 w-4" />
                        {activeModule.actionLabel}
                    </button>
                </div>
            </header>

            <div className="operations-layout">
                <aside className="operations-module-rail">
                    <div className="operations-rail-heading">
                        <span>Institute operations</span>
                        <strong>{availableModules.length} tools</strong>
                    </div>
                    <nav aria-label="Operations modules">
                        {availableModules.map((module) => {
                            const Icon = module.icon;
                            const active = module.id === activeModule.id;
                            return (
                                <button
                                    key={module.id}
                                    type="button"
                                    className={active ? "is-active" : ""}
                                    onClick={() => openModule(module)}
                                >
                                    <span className={`operations-nav-icon tone-${module.tone}`}>
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <span>
                                        <strong>{module.shortLabel}</strong>
                                        <small>{rowsByModule[module.id].length || (module.id === activeModule.id && loadingRecords ? "…" : 0)} records</small>
                                    </span>
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            );
                        })}
                    </nav>
                    <div className="operations-rail-note">
                        <CheckCircle2 className="h-4 w-4" />
                        Records are saved to your organization database.
                    </div>
                </aside>

                <main className="operations-main">
                    <section className="operations-metric-grid" aria-label={`${activeModule.label} summary`}>
                        {computedMetrics.map((metric) => (
                            <article key={metric.label}>
                                <span>{metric.label}</span>
                                <strong>{loadingRecords ? "—" : metric.value}</strong>
                                <small>{metric.note}</small>
                            </article>
                        ))}
                    </section>

                    {showComposer ? (
                        <form className="operations-composer" onSubmit={createRecord}>
                            <div>
                                <span>Quick create</span>
                                <strong>{activeModule.actionLabel}</strong>
                            </div>
                            <label>
                                <span>{activeModule.primaryLabel}</span>
                                <input
                                    value={primaryDraft}
                                    onChange={(event) => setPrimaryDraft(event.target.value)}
                                    placeholder={activeModule.primaryPlaceholder}
                                    autoFocus
                                />
                            </label>
                            <label>
                                <span>{activeModule.secondaryLabel}</span>
                                <input
                                    value={secondaryDraft}
                                    onChange={(event) => setSecondaryDraft(event.target.value)}
                                    placeholder={activeModule.secondaryPlaceholder}
                                />
                            </label>
                            <div className="operations-composer-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowComposer(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary">Create record</button>
                            </div>
                        </form>
                    ) : null}

                    <section className="operations-workbench">
                        <div className="operations-toolbar">
                            <div>
                                <h2>Workspace records</h2>
                                <p>{filteredRows.length} of {currentRows.length} visible</p>
                            </div>
                            <div className="operations-toolbar-controls">
                                <label className="operations-search">
                                    <Search className="h-4 w-4" />
                                    <input
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                        placeholder={`Search ${activeModule.shortLabel.toLowerCase()}…`}
                                    />
                                </label>
                                <label className="operations-status-filter">
                                    <ListFilter className="h-4 w-4" />
                                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                                        <option value="all">All statuses</option>
                                        {statusOptions.map((status) => (
                                            <option key={status} value={status}>{status}</option>
                                        ))}
                                    </select>
                                </label>
                                <button type="button" className="btn btn-secondary" onClick={exportVisibleRows}>
                                    <Download className="h-4 w-4" />
                                    Export
                                </button>
                            </div>
                        </div>

                        <div className="operations-workbench-grid">
                            <div className="operations-table-wrap">
                                <table className="operations-table">
                                    <thead>
                                        <tr>
                                            {activeModule.columns.map((column) => <th key={column}>{column}</th>)}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredRows.map((row) => (
                                            <tr
                                                key={row.id}
                                                className={selectedRow?.id === row.id ? "is-selected" : ""}
                                                onClick={() => setSelectedRowId(row.id)}
                                            >
                                                <td>
                                                    <strong>{row.title}</strong>
                                                    <small>{row.status}</small>
                                                </td>
                                                <td>{row.secondary}</td>
                                                <td>{row.owner}</td>
                                                <td>
                                                    <span className={`operations-status ${statusClass(row.status)}`}>{row.meta}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {loadingRecords ? (
                                    <div className="operations-no-results">
                                        <Loader2 className="h-6 w-6 animate-spin" />
                                        <strong>Loading records…</strong>
                                        <span>Fetching from your organization database.</span>
                                    </div>
                                ) : filteredRows.length === 0 ? (
                                    <div className="operations-no-results">
                                        <Search className="h-6 w-6" />
                                        <strong>{currentRows.length === 0 ? `No ${activeModule.shortLabel.toLowerCase()} yet` : "No matching records"}</strong>
                                        <span>{currentRows.length === 0 ? `Click "${activeModule.actionLabel}" to add the first one.` : "Clear the search or choose another status."}</span>
                                    </div>
                                ) : null}
                            </div>

                            <aside className="operations-detail">
                                {selectedRow ? (
                                    <>
                                        <div className="operations-detail-heading">
                                            <span className={`operations-nav-icon tone-${activeModule.tone}`}>
                                                <ActiveIcon className="h-4 w-4" />
                                            </span>
                                            <div>
                                                <small>Selected record</small>
                                                <h3>{selectedRow.title}</h3>
                                            </div>
                                        </div>
                                        <dl>
                                            <div><dt>{activeModule.columns[1]}</dt><dd>{selectedRow.secondary}</dd></div>
                                            <div><dt>{activeModule.columns[2]}</dt><dd>{selectedRow.owner}</dd></div>
                                            <div><dt>{activeModule.columns[3]}</dt><dd>{selectedRow.meta}</dd></div>
                                        </dl>
                                        <div className="operations-status-actions">
                                            <span>Update status</span>
                                            {activeModule.statuses.map((status) => (
                                                <button
                                                    key={status}
                                                    type="button"
                                                    className={selectedRow.status === status ? "is-active" : ""}
                                                    onClick={() => updateSelectedStatus(status)}
                                                >
                                                    {status}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <div className="operations-detail-empty">Select a record to see its details.</div>
                                )}
                            </aside>
                        </div>
                    </section>

                    <section className="operations-flow">
                        <div>
                            <Route className="h-5 w-5" />
                            <span>Connected workflow</span>
                        </div>
                        <Link href="/content-studio/students">
                            <Users className="h-4 w-4" />
                            Students Hub
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link href="/books">
                            <FileCheck2 className="h-4 w-4" />
                            Document Library
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Link href={role === "SYSTEM_ADMIN" ? "/admin/workspaces" : "/org/tools"}>
                            <ClipboardCheck className="h-4 w-4" />
                            Tool access
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                    </section>
                </main>
            </div>
        </PageShell>
    );
}
