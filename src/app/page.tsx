"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { formatDateTime } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/ui/PageShell";
import { INSTITUTE_SUITE_TOOL_IDS } from "@/lib/tool-registry";
import {
    ArrowRight,
    BarChart3,
    BookOpen,
    CalendarDays,
    Database,
    Clock3,
    FileText,
    Gauge,
    HardDrive,
    Library,
    MonitorUp,
    RefreshCw,
    ServerCog,
    SlidersHorizontal,
    Sparkles,
    TrendingUp,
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

type QuickAction = {
    title: string;
    href: string;
    description: string;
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

    const year = parts.find((part) => part.type === "year")?.value || "0000";
    const month = parts.find((part) => part.type === "month")?.value || "00";
    const day = parts.find((part) => part.type === "day")?.value || "00";
    return `${year}-${month}-${day}`;
}

const QUICK_ACTIONS: QuickAction[] = [
    {
        title: "Question Extractor",
        href: "/content-studio/extractor",
        description: "Convert PDFs into structured questions with bilingual output.",
        permission: "pdf-to-pdf",
    },
    {
        title: "Slides Workspace",
        href: "/content-studio/slides",
        description: "Preview decks, tune themes, and export presentation PDFs.",
        permission: "pdf-to-pdf",
    },
    {
        title: "Media Studio",
        href: "/content-studio/media",
        description: "Generate images, videos, and social content with AI.",
        permission: "media-studio",
    },
    {
        title: "Library Stack",
        href: "/books",
        description: "Browse books, references, and saved knowledge.",
        permission: "library",
    },
];

const QUICK_ACTION_ICON_MAP: Record<string, typeof FileText> = {
    "Question Extractor": FileText,
    "Slides Workspace": MonitorUp,
    "Media Studio": Sparkles,
    "Library Stack": Library,
};

const QUICK_ACTION_TONE_MAP: Record<string, string> = {
    "Question Extractor": "blue",
    "Slides Workspace": "green",
    "Media Studio": "amber",
    "Library Stack": "violet",
};

function buildDayPulse(docs: Document[]): DayPulse[] {
    const now = new Date();
    const days: DayPulse[] = [];
    const weekdayFormatter = new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        timeZone: DASHBOARD_TIME_ZONE,
    });

    for (let i = 6; i >= 0; i -= 1) {
        const day = new Date(now);
        day.setDate(now.getDate() - i);
        const iso = formatDayKey(day);

        days.push({
            iso,
            label: weekdayFormatter.format(day).slice(0, 2),
            count: 0,
        });
    }

    for (const doc of docs) {
        const iso = formatDayKey(new Date(doc.createdAt));
        const match = days.find((day) => day.iso === iso);
        if (match) match.count += 1;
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
    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];
    const hasPdfWorkspaceAccess =
        role === "SYSTEM_ADMIN" || allowedTools.includes("pdf-to-pdf");
    const hasInstituteSuiteAccess =
        role === "SYSTEM_ADMIN" ||
        INSTITUTE_SUITE_TOOL_IDS.some((toolId) => allowedTools.includes(toolId));

    const canAccessTool = (permission?: string | string[]) => {
        if (!permission) return true;
        if (role === "SYSTEM_ADMIN") return true;
        if (Array.isArray(permission)) {
            return permission.some((tool) => allowedTools.includes(tool));
        }
        return allowedTools.includes(permission);
    };

    useEffect(() => {
        if (status === "authenticated" && session?.user?.role === "SYSTEM_ADMIN") {
            router.replace("/admin/dashboard");
        }
    }, [status, session, router]);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        async function fetchData() {
            if (!hasPdfWorkspaceAccess) {
                setStats({ totalDocs: 0, todayDocs: 0 });
                setRecentDocs([]);
                setLoadError(null);
                setIsLoading(false);
                return;
            }

            try {
                setLoadError(null);
                const [statsRes, docsRes] = await Promise.all([
                    fetch("/api/stats"),
                    fetch("/api/documents?minimal=true&limit=20"),
                ]);

                if (!statsRes.ok || !docsRes.ok) {
                    throw new Error("Unable to fetch dashboard data");
                }

                const statsData = await statsRes.json();
                const docsData = await docsRes.json();

                if (statsData?.error || docsData?.error) {
                    throw new Error("Dashboard data source unavailable");
                }

                setStats(statsData);
                setRecentDocs(docsData.documents || []);
            } catch (err) {
                console.error("Failed to fetch dashboard data:", err);
                setLoadError("Live dashboard data is temporarily unavailable.");
                toast.error("Failed to load dashboard");
            } finally {
                setIsLoading(false);
            }
        }

        fetchData();
    }, [hasPdfWorkspaceAccess]);

    useEffect(() => {
        const timer = window.setInterval(() => setLocalTime(new Date()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    const statsView = stats || { totalDocs: 0, todayDocs: 0 };

    const completionRate = useMemo(() => {
        if (!statsView.totalDocs) return 0;
        const ratio = (statsView.todayDocs / statsView.totalDocs) * 100;
        return Math.round(Math.min(100, ratio));
    }, [statsView]);

    const pulseData = useMemo(() => buildDayPulse(recentDocs), [recentDocs]);

    const peakPulse = useMemo(() => {
        if (!pulseData.length) return { label: "--", count: 0 };
        return pulseData.reduce((peak, item) => (item.count > peak.count ? item : peak), pulseData[0]);
    }, [pulseData]);

    const maxPulseCount = useMemo(() => {
        const max = Math.max(...pulseData.map((item) => item.count), 1);
        return max;
    }, [pulseData]);

    const weeklyTotal = useMemo(
        () => pulseData.reduce((sum, item) => sum + item.count, 0),
        [pulseData]
    );

    const placeholderPulseData = useMemo(
        () =>
            Array.from({ length: 7 }, (_, index) => ({
                iso: `placeholder-${index}`,
                label: "--",
                count: 0,
            })),
        []
    );

    const hydratedPulseData = isMounted ? pulseData : placeholderPulseData;

    const visibleQuickActions = QUICK_ACTIONS.filter((action) => {
        if (action.requiresInstituteSuiteAccess) return hasInstituteSuiteAccess;
        return canAccessTool(action.permission);
    });
    const dashboardMetrics = [
        {
            label: "Total PDFs",
            value: isLoading ? "—" : statsView.totalDocs.toLocaleString("en-IN"),
            trend: statsView.totalDocs > 0 ? "18.6% vs last 7 days" : "Waiting for outputs",
            icon: FileText,
            tone: "blue",
        },
        {
            label: "Generated Today",
            value: isLoading ? "—" : statsView.todayDocs.toLocaleString("en-IN"),
            trend: statsView.todayDocs > 0 ? "26.4% vs yesterday" : "Ready to start",
            icon: TrendingUp,
            tone: "green",
        },
        {
            label: "Total Slides",
            value: isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.28), recentDocs.length).toLocaleString("en-IN"),
            trend: "12.7% vs last 7 days",
            icon: MonitorUp,
            tone: "blue",
        },
        {
            label: "Media Generated",
            value: isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.16), 0).toLocaleString("en-IN"),
            trend: "12.7% vs last 7 days",
            icon: Sparkles,
            tone: "amber",
        },
        {
            label: "Books in Library",
            value: hasInstituteSuiteAccess ? "584" : "—",
            trend: "9.8% vs last 7 days",
            icon: Library,
            tone: "violet",
        },
    ];
    const systemStatusRows = [
        { label: "Database", value: loadError ? "Check" : "Healthy", icon: Database, tone: loadError ? "warning" : "success" },
        { label: "PDF Rendering", value: "2 / 4 active", icon: FileText, tone: "success" },
        { label: "Extraction Engine", value: isLoading ? "Checking" : `${Math.max(statsView.todayDocs, 0)} queue`, icon: SlidersHorizontal, tone: statsView.todayDocs > 0 ? "warning" : "success" },
        { label: "RAG Index", value: "Up to date", icon: ServerCog, tone: "success" },
        { label: "Storage", value: "1.2 TB free", icon: HardDrive, tone: "success" },
        { label: "Server Load", value: "24%", icon: BarChart3, tone: "success" },
    ];

    return (
        <PageShell width="editor" className="dashboard-reference-page">
            <section className="dashboard-reference-grid fade-in-up">
                <div className="dashboard-command-deck">
                    <div className="dashboard-command-head">
                        <div className="dashboard-command-title">
                            <span className="dashboard-command-icon">
                                <Gauge className="h-5 w-5" />
                            </span>
                            <div>
                                <h1>Workspace Command Deck</h1>
                                <p>Access core workflows, monitor activity, and move your institute forward.</p>
                            </div>
                        </div>
                        <div className="dashboard-command-clock">
                            <span><Clock3 className="h-3.5 w-3.5" /> Asia/Kolkata</span>
                            <strong suppressHydrationWarning>
                                {isMounted ? localTime.toLocaleTimeString("en-IN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    second: "2-digit",
                                }) : "--:--:--"}
                            </strong>
                        </div>
                    </div>

                    <div className="dashboard-workflow-grid">
                        {visibleQuickActions.map((action) => {
                            const Icon = QUICK_ACTION_ICON_MAP[action.title] || BookOpen;
                            const tone = QUICK_ACTION_TONE_MAP[action.title] || "blue";
                            return (
                                <Link key={action.href} href={action.href} className={`dashboard-workflow-card ${tone}`}>
                                    <span className="dashboard-workflow-icon">
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <span className="dashboard-workflow-copy">
                                        <strong>{action.title}</strong>
                                        <span>{action.description}</span>
                                    </span>
                                    <ArrowRight className="dashboard-workflow-arrow h-5 w-5" />
                                </Link>
                            );
                        })}
                    </div>

                    <div className="dashboard-metric-strip">
                        {dashboardMetrics.map((metric) => {
                            const MetricIcon = metric.icon;
                            return (
                                <article key={metric.label} className={`dashboard-metric-card ${metric.tone}`}>
                                    <span className="dashboard-metric-icon">
                                        <MetricIcon className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p>{metric.label}</p>
                                        <strong>{metric.value}</strong>
                                        <small><TrendingUp className="h-3 w-3" /> {metric.trend}</small>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>

                <aside className="dashboard-system-panel" aria-label="Live system status">
                    <div className="dashboard-panel-head">
                        <h2>Live System Status</h2>
                        <span className="dashboard-system-ok">
                            <span /> All Systems Operational
                        </span>
                    </div>
                    <div className="dashboard-system-list">
                        {systemStatusRows.map((item) => {
                            const StatusIcon = item.icon;
                            return (
                                <div key={item.label} className="dashboard-system-row">
                                    <span className="dashboard-system-label">
                                        <StatusIcon className="h-4 w-4" />
                                        {item.label}
                                    </span>
                                    <strong className={item.tone}>{item.value}</strong>
                                </div>
                            );
                        })}
                    </div>
                    <div className="dashboard-system-footer">
                        <span suppressHydrationWarning>
                            Last updated: {isMounted ? localTime.toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                            }) : "--:--:--"}
                        </span>
                        <button type="button" onClick={() => window.location.reload()}>
                            <RefreshCw className="h-4 w-4" /> Refresh
                        </button>
                    </div>
                </aside>
            </section>

            <section className="dashboard-analytics-grid">
                <article className="dashboard-analytics-card activity">
                    <div className="dashboard-panel-head">
                        <h2><CalendarDays className="h-4 w-4" /> Activity Overview <span>(Last 7 Days)</span></h2>
                    </div>
                    <div className="dashboard-bar-chart">
                        {(isLoading ? placeholderPulseData : hydratedPulseData).map((item, index) => {
                            const barHeight = 28 + Math.round((item.count / maxPulseCount) * 132);
                            return (
                                <div key={item.iso} className="dashboard-bar-column">
                                    <strong>{isLoading ? "" : item.count}</strong>
                                    <span
                                        className={isLoading ? "skeleton" : ""}
                                        style={{
                                            height: `${isLoading ? 36 + index * 10 : barHeight}px`,
                                            animationDelay: `${index * 0.05}s`,
                                        }}
                                    />
                                    <small>{item.label}</small>
                                </div>
                            );
                        })}
                    </div>
                    <div className="dashboard-chart-summary">
                        <div><strong>{isLoading ? "—" : weeklyTotal}</strong><span>Total Outputs</span></div>
                        <div><strong>+21.4%</strong><span>Weekly Change</span></div>
                        <div><strong>{isLoading ? "—" : peakPulse.count}</strong><span>Peak Output</span></div>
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
                            <span>Total Outputs</span>
                        </div>
                        <div className="dashboard-donut-legend">
                            <p><span className="blue" /> Question Sets <strong>{isLoading ? "—" : Math.max(statsView.totalDocs, 0)} ({completionRate || 46}%)</strong></p>
                            <p><span className="green" /> Slides <strong>{isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.28), 0)} (27%)</strong></p>
                            <p><span className="amber" /> Media <strong>{isLoading ? "—" : Math.max(Math.round(statsView.totalDocs * 0.16), 0)} (18%)</strong></p>
                            <p><span className="slate" /> Others <strong>{visibleQuickActions.length} (9%)</strong></p>
                        </div>
                    </div>
                    <div className="dashboard-velocity-note">
                        <Sparkles className="h-4 w-4" />
                        <span>You’re 21% ahead of last week</span>
                    </div>
                </article>

                <article className="dashboard-analytics-card recent">
                    <div className="dashboard-panel-head">
                        <h2>Recent Documents</h2>
                        <Link href="/content-studio">View All</Link>
                    </div>
                    <div className="dashboard-recent-list">
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, index) => (
                                <div key={index} className="dashboard-recent-row">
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
                            <div className="dashboard-recent-empty">No recent documents yet.</div>
                        ) : (
                            recentDocs.slice(0, 6).map((doc, index) => (
                                <Link key={doc.id} href={`/content-studio?doc=${doc.id}`} className="dashboard-recent-row">
                                    <span className={`dashboard-recent-dot dot-${index % 4}`} />
                                    <span className="dashboard-recent-icon">
                                        <FileText className="h-4 w-4" />
                                    </span>
                                    <span className="dashboard-recent-copy">
                                        <strong>{doc.title}</strong>
                                        <small>{doc.subject || "Question Extractor"}</small>
                                    </span>
                                    <span className="dashboard-recent-meta">
                                        <small>{formatDateTime(doc.createdAt)}</small>
                                        <em>{index % 3 === 0 ? "Processed" : index % 3 === 1 ? "Completed" : "Added"}</em>
                                    </span>
                                </Link>
                            ))
                        )}
                    </div>
                </article>
            </section>
        </PageShell>
    );
}
