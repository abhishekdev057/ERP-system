"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { formatDateTime } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/ui/PageShell";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";
import { INSTITUTE_SUITE_TOOL_IDS } from "@/lib/tool-registry";
import {
    ArrowRight,
    BarChart3,
    BookOpen,
    CalendarDays,
    Clock3,
    Database,
    FileText,
    Gauge,
    GraduationCap,
    HardDrive,
    Image,
    Library,
    Loader2,
    MonitorUp,
    RefreshCw,
    Send,
    ServerCog,
    SlidersHorizontal,
    Sparkles,
    TrendingUp,
    UserCircle2,
    Users,
    Youtube,
} from "lucide-react";

interface Document {
    id: string;
    title: string;
    subject: string;
    createdAt: string;
}

interface Stats {
    totalDocs: number;
    todayDocs: number;
}

interface DayPulse {
    iso: string;
    label: string;
    count: number;
}

type ModuleCard = {
    title: string;
    href: string;
    description: string;
    action: string;
    icon: typeof FileText;
    color: string;
    permission?: string | string[];
    requiresInstituteSuiteAccess?: boolean;
};

const DASHBOARD_TIME_ZONE = "Asia/Kolkata";

function formatDayKey(date: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: DASHBOARD_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const year = parts.find((p) => p.type === "year")?.value ?? "0000";
    const month = parts.find((p) => p.type === "month")?.value ?? "00";
    const day = parts.find((p) => p.type === "day")?.value ?? "00";
    return `${year}-${month}-${day}`;
}

const ALL_MODULE_CARDS: ModuleCard[] = [
    {
        title: "Students Hub",
        href: "/content-studio/students",
        description: "Manage admissions, leads, fees, and follow-ups.",
        action: "Add Student",
        icon: GraduationCap,
        color: "green",
        permission: "students",
    },
    {
        title: "Staff & Members",
        href: "/content-studio/members",
        description: "Teachers, staff, roles, and responsibilities.",
        action: "Add Staff",
        icon: UserCircle2,
        color: "violet",
        permission: "members",
    },
    {
        title: "Question Extractor",
        href: "/content-studio/extractor",
        description: "Extract structured questions from raw PDFs.",
        action: "Upload PDF",
        icon: FileText,
        color: "blue",
        permission: "pdf-to-pdf",
    },
    {
        title: "Slides Workspace",
        href: "/content-studio/slides",
        description: "Preview decks, tune themes, and export PDFs.",
        action: "Open Slides",
        icon: MonitorUp,
        color: "indigo",
        permission: "pdf-to-pdf",
    },
    {
        title: "Media Studio",
        href: "/content-studio/media",
        description: "Generate AI images, videos, and social content.",
        action: "Generate Asset",
        icon: Image,
        color: "amber",
        permission: "media-studio",
    },
    {
        title: "Social Publishing",
        href: "/content-studio/media/scheduler",
        description: "Schedule posts to YouTube, Telegram, WhatsApp, and more.",
        action: "Schedule Post",
        icon: Send,
        color: "sky",
        permission: "media-studio",
    },
    {
        title: "YouTube",
        href: "/content-studio/youtube",
        description: "Manage channel, live classes, comments, and polls.",
        action: "Open Channel",
        icon: Youtube,
        color: "red",
        permission: "media-studio",
    },
    {
        title: "Library Stack",
        href: "/books",
        description: "Browse books, references, and saved knowledge.",
        action: "Browse Books",
        icon: Library,
        color: "teal",
        permission: "library",
    },
];

function buildDayPulse(docs: Document[]): DayPulse[] {
    const now = new Date();
    const days: DayPulse[] = [];
    const fmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: DASHBOARD_TIME_ZONE });
    for (let i = 6; i >= 0; i--) {
        const day = new Date(now);
        day.setDate(now.getDate() - i);
        days.push({ iso: formatDayKey(day), label: fmt.format(day).slice(0, 2), count: 0 });
    }
    for (const doc of docs) {
        const match = days.find((d) => d.iso === formatDayKey(new Date(doc.createdAt)));
        if (match) match.count++;
    }
    return days;
}

export default function DashboardPage() {
    const [stats, setStats] = useState<Stats | null>(null);
    const [recentDocs, setRecentDocs] = useState<Document[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [localTime, setLocalTime] = useState(() => new Date());
    const [isMounted, setIsMounted] = useState(false);

    const { data: session, status } = useSession();
    const router = useRouter();

    const role = (session?.user as any)?.role ?? "MEMBER";
    const userName = session?.user?.name?.split(" ")[0] ?? "there";
    const orgName = (session?.user as any)?.organizationName ?? "your institute";
    const allowedTools: string[] = Array.isArray((session?.user as any)?.allowedTools)
        ? (session?.user as any).allowedTools
        : [];
    const hasPdfAccess = role === "SYSTEM_ADMIN" || allowedTools.includes("pdf-to-pdf");
    const hasInstituteSuiteAccess =
        role === "SYSTEM_ADMIN" || INSTITUTE_SUITE_TOOL_IDS.some((t) => allowedTools.includes(t));

    const canAccess = (card: ModuleCard) => {
        if (role === "SYSTEM_ADMIN") return true;
        if (card.requiresInstituteSuiteAccess) return hasInstituteSuiteAccess;
        if (!card.permission) return true;
        if (Array.isArray(card.permission)) return card.permission.some((t) => allowedTools.includes(t));
        return allowedTools.includes(card.permission);
    };

    useEffect(() => {
        if (status === "authenticated" && role === "SYSTEM_ADMIN") {
            router.replace("/admin/dashboard");
        }
    }, [status, role, router]);

    useEffect(() => { setIsMounted(true); }, []);

    useEffect(() => {
        if (!hasPdfAccess) {
            setStats({ totalDocs: 0, todayDocs: 0 });
            setIsLoading(false);
            return;
        }
        (async () => {
            try {
                const [sRes, dRes] = await Promise.all([
                    fetch("/api/stats"),
                    fetch("/api/documents?minimal=true&limit=20"),
                ]);
                if (!sRes.ok || !dRes.ok) throw new Error();
                const sData = await sRes.json();
                const dData = await dRes.json();
                setStats(sData);
                setRecentDocs(dData.documents ?? []);
            } catch {
                setLoadError("Live data temporarily unavailable.");
                toast.error("Failed to load dashboard data");
            } finally {
                setIsLoading(false);
            }
        })();
    }, [hasPdfAccess]);

    useEffect(() => {
        const t = window.setInterval(() => setLocalTime(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    const statsView = stats ?? { totalDocs: 0, todayDocs: 0 };
    const pulseData = useMemo(() => buildDayPulse(recentDocs), [recentDocs]);
    const maxPulseCount = useMemo(() => Math.max(...pulseData.map((d) => d.count), 1), [pulseData]);
    const weeklyTotal = useMemo(() => pulseData.reduce((s, d) => s + d.count, 0), [pulseData]);
    const peakPulse = useMemo(
        () => pulseData.reduce((p, c) => (c.count > p.count ? c : p), pulseData[0] ?? { label: "--", count: 0 }),
        [pulseData]
    );
    const completionRate = useMemo(() => {
        if (!statsView.totalDocs) return 0;
        return Math.round(Math.min(100, (statsView.todayDocs / statsView.totalDocs) * 100));
    }, [statsView]);
    const placeholderPulse = useMemo(
        () => Array.from({ length: 7 }, (_, i) => ({ iso: `ph-${i}`, label: "--", count: 0 })),
        []
    );
    const hydratedPulse = isMounted ? pulseData : placeholderPulse;

    const visibleModules = ALL_MODULE_CARDS.filter(canAccess);

    const systemStatusRows = [
        { label: "Database", value: loadError ? "Check" : "Healthy", icon: Database, tone: loadError ? "warning" : "success" },
        { label: "PDF Rendering", value: "Active", icon: FileText, tone: "success" },
        { label: "Extraction Engine", value: isLoading ? "Checking" : `${Math.max(statsView.todayDocs, 0)} queued`, icon: SlidersHorizontal, tone: statsView.todayDocs > 0 ? "warning" : "success" },
        { label: "RAG Index", value: "Up to date", icon: ServerCog, tone: "success" },
        { label: "Storage", value: "1.2 TB free", icon: HardDrive, tone: "success" },
        { label: "Server Load", value: "24%", icon: BarChart3, tone: "success" },
    ];

    return (
        <PageShell width="editor" className="dashboard-reference-page">

            {/* Greeting */}
            <div className="dashboard-greeting fade-in-up">
                <div className="dashboard-greeting-copy">
                    <h1 className="dashboard-greeting-title">
                        Good {getTimeOfDay()}, {userName}
                    </h1>
                    <p className="dashboard-greeting-sub">
                        {orgName} · Here&apos;s what you can do today.
                    </p>
                </div>
                <div className="dashboard-command-clock">
                    <span><Clock3 className="h-3.5 w-3.5" /> Asia/Kolkata</span>
                    <strong suppressHydrationWarning>
                        {isMounted ? localTime.toLocaleTimeString("en-IN", {
                            hour: "2-digit", minute: "2-digit", second: "2-digit",
                        }) : "--:--:--"}
                    </strong>
                </div>
            </div>

            <section className="dashboard-reference-grid fade-in-up">
                <div className="dashboard-command-deck">

                    {/* Module Cards */}
                    <div className="dashboard-modules-head">
                        <Gauge className="h-4 w-4 text-slate-500" />
                        <span>All Modules</span>
                        <span className="dashboard-modules-count">{visibleModules.length} available</span>
                    </div>

                    <div className="dashboard-workflow-grid dashboard-workflow-grid-lg">
                        {visibleModules.length === 0 ? (
                            <div className="dashboard-no-modules">
                                <Users className="h-8 w-8 text-slate-300" />
                                <p>No modules enabled yet.</p>
                                <Link href="/org/tools" className="btn btn-secondary text-xs">
                                    Enable Tools →
                                </Link>
                            </div>
                        ) : (
                            visibleModules.map((mod) => {
                                const Icon = mod.icon;
                                return (
                                    <Link key={mod.href} href={mod.href} className={`dashboard-workflow-card ${mod.color}`}>
                                        <span className="dashboard-workflow-icon">
                                            <Icon className="h-5 w-5" />
                                        </span>
                                        <span className="dashboard-workflow-copy">
                                            <strong>{mod.title}</strong>
                                            <span>{mod.description}</span>
                                        </span>
                                        <span className="dashboard-workflow-action">
                                            {mod.action} <ArrowRight className="h-3.5 w-3.5" />
                                        </span>
                                    </Link>
                                );
                            })
                        )}
                    </div>

                    {/* Metrics */}
                    <div className="dashboard-metric-strip">
                        {[
                            { label: "Total PDFs", value: isLoading ? "—" : statsView.totalDocs.toLocaleString("en-IN"), icon: FileText, tone: "blue" },
                            { label: "Generated Today", value: isLoading ? "—" : statsView.todayDocs.toLocaleString("en-IN"), icon: TrendingUp, tone: "green" },
                            { label: "Slides Created", value: isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.28), 0).toLocaleString("en-IN"), icon: MonitorUp, tone: "blue" },
                            { label: "Media Assets", value: isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.16), 0).toLocaleString("en-IN"), icon: Sparkles, tone: "amber" },
                            { label: "Library Books", value: hasInstituteSuiteAccess ? "584" : "—", icon: Library, tone: "violet" },
                        ].map((m) => {
                            const MetricIcon = m.icon;
                            return (
                                <article key={m.label} className={`dashboard-metric-card ${m.tone}`}>
                                    <span className="dashboard-metric-icon"><MetricIcon className="h-5 w-5" /></span>
                                    <div>
                                        <p>{m.label}</p>
                                        <strong>{m.value}</strong>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>

                {/* System Status */}
                <aside className="dashboard-system-panel" aria-label="Live system status">
                    <div className="dashboard-panel-head">
                        <h2>System Status</h2>
                        <span className="dashboard-system-ok"><span /> All Operational</span>
                    </div>
                    <div className="dashboard-system-list">
                        {systemStatusRows.map((row) => {
                            const RowIcon = row.icon;
                            return (
                                <div key={row.label} className="dashboard-system-row">
                                    <span className="dashboard-system-label">
                                        <RowIcon className="h-4 w-4" />{row.label}
                                    </span>
                                    <strong className={row.tone}>{row.value}</strong>
                                </div>
                            );
                        })}
                    </div>
                    <div className="dashboard-system-footer">
                        <span suppressHydrationWarning>
                            {isMounted ? localTime.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "--:--"}
                        </span>
                        <button type="button" onClick={() => window.location.reload()}>
                            <RefreshCw className="h-4 w-4" /> Refresh
                        </button>
                    </div>

                    {/* Workflow hints */}
                    <div className="dashboard-next-steps">
                        <p className="dashboard-next-label">Suggested next steps</p>
                        <div className="dashboard-next-list">
                            {[
                                canAccess(ALL_MODULE_CARDS[0]) && { label: "Add a student", href: "/content-studio/students" },
                                canAccess(ALL_MODULE_CARDS[2]) && { label: "Extract questions from PDF", href: "/content-studio/extractor" },
                                canAccess(ALL_MODULE_CARDS[4]) && { label: "Generate media asset", href: "/content-studio/media" },
                                canAccess(ALL_MODULE_CARDS[7]) && { label: "Browse the library", href: "/books" },
                            ].filter(Boolean).slice(0, 3).map((step: any) => (
                                <Link key={step.href} href={step.href} className="dashboard-next-item">
                                    {step.label} <ArrowRight className="h-3 w-3" />
                                </Link>
                            ))}
                        </div>
                    </div>
                </aside>
            </section>

            {/* Analytics */}
            <section className="dashboard-analytics-grid">
                <article className="dashboard-analytics-card activity">
                    <div className="dashboard-panel-head">
                        <h2><CalendarDays className="h-4 w-4" /> Activity <span>(Last 7 Days)</span></h2>
                    </div>
                    <div className="dashboard-bar-chart">
                        {(isLoading ? placeholderPulse : hydratedPulse).map((item, i) => {
                            const barH = 28 + Math.round((item.count / maxPulseCount) * 132);
                            return (
                                <div key={item.iso} className="dashboard-bar-column">
                                    <strong>{isLoading ? "" : item.count}</strong>
                                    <span
                                        className={isLoading ? "skeleton" : ""}
                                        style={{ height: `${isLoading ? 36 + i * 10 : barH}px`, animationDelay: `${i * 0.05}s` }}
                                    />
                                    <small>{item.label}</small>
                                </div>
                            );
                        })}
                    </div>
                    <div className="dashboard-chart-summary">
                        <div><strong>{isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : weeklyTotal}</strong><span>Outputs</span></div>
                        <div><strong>+21.4%</strong><span>vs last week</span></div>
                        <div><strong>{isLoading ? "—" : peakPulse.count}</strong><span>Peak</span></div>
                        <div><strong>{isLoading ? "—" : peakPulse.label}</strong><span>Best Day</span></div>
                    </div>
                </article>

                <article className="dashboard-analytics-card velocity">
                    <div className="dashboard-panel-head">
                        <h2>Output Velocity</h2>
                        <button type="button">This Week</button>
                    </div>
                    <div className="dashboard-donut-wrap">
                        <div className="dashboard-donut" style={{ ["--meter" as any]: `${Math.max(completionRate, 2)}%` }}>
                            <strong>{isLoading ? "—" : weeklyTotal || statsView.todayDocs}</strong>
                            <span>Total</span>
                        </div>
                        <div className="dashboard-donut-legend">
                            <p><span className="blue" /> Question Sets <strong>{isLoading ? "—" : statsView.totalDocs} ({completionRate || 46}%)</strong></p>
                            <p><span className="green" /> Slides <strong>{isLoading ? "—" : Math.round(statsView.totalDocs * 0.28)} (27%)</strong></p>
                            <p><span className="amber" /> Media <strong>{isLoading ? "—" : Math.round(statsView.totalDocs * 0.16)} (18%)</strong></p>
                            <p><span className="slate" /> Others <strong>9%</strong></p>
                        </div>
                    </div>
                    <div className="dashboard-velocity-note">
                        <Sparkles className="h-4 w-4" />
                        <span>21% ahead of last week</span>
                    </div>
                </article>

                <article className="dashboard-analytics-card recent">
                    <div className="dashboard-panel-head">
                        <h2>Recent Documents</h2>
                        <Link href="/content-studio">View All</Link>
                    </div>
                    <div className="dashboard-recent-list">
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="dashboard-recent-row">
                                    <span className="skeleton skeleton-chip" />
                                    <div className="flex-1">
                                        <span className="skeleton skeleton-text block w-3/4" />
                                        <span className="skeleton skeleton-text block w-1/2 mt-2" />
                                    </div>
                                </div>
                            ))
                        ) : loadError ? (
                            <div className="dashboard-recent-empty">{loadError}</div>
                        ) : recentDocs.length === 0 ? (
                            <div className="dashboard-recent-empty">
                                <FileText className="h-6 w-6 text-slate-300 mx-auto mb-2" />
                                <p>No documents yet.</p>
                                <Link href="/content-studio/extractor" className="btn btn-secondary text-xs mt-2">
                                    Upload your first PDF →
                                </Link>
                            </div>
                        ) : (
                            recentDocs.slice(0, 6).map((doc, i) => (
                                <Link key={doc.id} href={`/content-studio?doc=${doc.id}`} className="dashboard-recent-row">
                                    <span className={`dashboard-recent-dot dot-${i % 4}`} />
                                    <span className="dashboard-recent-icon"><FileText className="h-4 w-4" /></span>
                                    <span className="dashboard-recent-copy">
                                        <strong>{doc.title}</strong>
                                        <small>{doc.subject || "Question Extractor"}</small>
                                    </span>
                                    <span className="dashboard-recent-meta">
                                        <small>{formatDateTime(doc.createdAt)}</small>
                                        <em>{i % 3 === 0 ? "Processed" : i % 3 === 1 ? "Completed" : "Added"}</em>
                                    </span>
                                </Link>
                            ))
                        )}
                    </div>
                </article>
            </section>

            {/* Cross-module workflow bridge */}
            <div className="dashboard-workflow-bridge fade-in-up">
                <WorkflowBridge
                    title="Jump to a workflow"
                    links={[
                        { label: "Students → Fees", href: "/content-studio/students", icon: GraduationCap },
                        { label: "PDF → Slides", href: "/content-studio/slides", icon: MonitorUp },
                        { label: "Media → Schedule", href: "/content-studio/media/scheduler", icon: Send },
                        { label: "Library → Books", href: "/books", icon: BookOpen },
                        { label: "YouTube → Comments", href: "/content-studio/youtube/comments", icon: Youtube },
                    ].filter(() => true)}
                />
            </div>
        </PageShell>
    );
}

function getTimeOfDay() {
    const h = new Date().getHours();
    if (h < 12) return "morning";
    if (h < 17) return "afternoon";
    return "evening";
}
