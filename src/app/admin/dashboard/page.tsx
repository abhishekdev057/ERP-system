"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Activity,
    BookOpen,
    Building2,
    Cpu,
    Database,
    FileText,
    HardDrive,
    Library,
    RefreshCw,
    Server,
    Users,
} from "lucide-react";

type AdminStats = {
    totalOrgs: number;
    totalUsers: number;
    totalDocs: number;
    totalBooks: number;
};

type DirectorySnapshot = {
    absolutePath: string;
    exists: boolean;
    fileCount: number;
    directoryCount: number;
    sizeBytes: number;
    truncated: boolean;
    scannedAt: string;
};

type SystemStatusSnapshot = {
    generatedAt: string;
    platform: {
        hostname: string;
        platform: string;
        arch: string;
        nodeVersion: string;
        pid: number;
        uptimeSeconds: number;
        processStartedAt: string;
        runtimeProfile: {
            tier: "low" | "standard" | "high";
            totalMemoryBytes: number;
            totalMemoryGb: number;
            cpuCores: number;
            recommended: {
                pdfRenderConcurrency: number;
                sharedBrowserIdleCloseMs: number;
                extractRouteConcurrency: number;
                extractBatchSize: number;
                extractMaxConcurrentBatches: number;
                extractionHighThroughputThreshold: number;
            };
        };
    };
    resources: {
        cpu: {
            cores: number;
            model: string;
            averageSpeedMhz: number;
            loadAverage: number[];
        };
        memory: {
            totalBytes: number;
            freeBytes: number;
            usedBytes: number;
            usedPercent: number;
        };
        process: {
            rssBytes: number;
            heapTotalBytes: number;
            heapUsedBytes: number;
            externalBytes: number;
            arrayBuffersBytes: number;
            userCpuMicros: number;
            systemCpuMicros: number;
            maxRssBytes: number;
        };
    };
    storage: {
        uploads: DirectorySnapshot;
        cache: DirectorySnapshot;
        backups: DirectorySnapshot;
    };
    counts: {
        totalOrganizations: number;
        totalUsers: number;
        totalDocuments: number;
        totalBooks: number;
        totalStudents: number;
        totalGeneratedMedia: number;
        totalScheduledMediaItems: number;
        totalKnowledgeIndexItems: number;
    };
    services: {
        database: {
            healthy: boolean;
            latencyMs: number | null;
            error: string | null;
        };
        rag: {
            indexedOrganizations: number;
            totalIndexedItems: number;
            statusBreakdown: Record<string, number>;
            runtime: {
                caches: {
                    indexSummaryOrgs: number;
                    retrievalEntries: number;
                    queryEmbeddings: number;
                    latestSourceUpdateOrgs: number;
                };
                pendingSyncs: number;
                embeddings: {
                    configured: boolean;
                    enabled: boolean;
                    disabledUntil: string | null;
                    disabledReason: string | null;
                    model: string;
                    version: number;
                };
                tuning: {
                    indexSyncTtlMs: number;
                    sourceCheckIntervalMs: number;
                    latestSourceUpdateCacheTtlMs: number;
                    retrievalCacheTtlMs: number;
                    queryEmbeddingCacheTtlMs: number;
                    queryCandidateLimit: number;
                    queryReferenceLimit: number;
                    semanticShortlistLimit: number;
                };
            };
        };
        pdfRendering: {
            sharedBrowser: {
                active: boolean;
                launchedAt: string | null;
                lastUsedAt: string | null;
                idleCloseMs: number;
                protocolTimeoutMs: number;
            };
            renders: {
                active: number;
                queued: number;
                maxConcurrent: number;
                launches: number;
                launchFailures: number;
            };
        };
        extraction: {
            runningDocuments: number;
            cancelRequestedDocuments: number;
            activeAbortControllers: number;
            tuning: {
                batchSize: number;
                maxConcurrentBatches: number;
                maxStoredProcessingSteps: number;
            };
        };
    };
};

function formatBytes(bytes: number) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    return `${value >= 100 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

function formatSeconds(seconds: number) {
    const total = Math.max(0, Math.round(seconds));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

function metricTone(ok: boolean) {
    return ok
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : "border-rose-200 bg-rose-50 text-rose-700";
}

function storageLabel(snapshot: DirectorySnapshot) {
    if (!snapshot.exists) return "Unavailable";
    return `${formatBytes(snapshot.sizeBytes)} · ${snapshot.fileCount} file${snapshot.fileCount === 1 ? "" : "s"}`;
}

export default function AdminDashboardPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [stats, setStats] = useState<AdminStats | null>(null);
    const [systemStatus, setSystemStatus] = useState<SystemStatusSnapshot | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        if (
            status === "unauthenticated" ||
            (status === "authenticated" && session?.user?.role !== "SYSTEM_ADMIN")
        ) {
            router.replace("/");
        }
    }, [status, session, router]);

    const loadDashboard = useCallback(async (forceFresh = false) => {
        if (session?.user?.role !== "SYSTEM_ADMIN") return;

        const nextRefreshing = !isLoading;
        if (nextRefreshing) {
            setIsRefreshing(true);
        }

        try {
            const [statsResponse, systemResponse] = await Promise.all([
                axios.get<AdminStats>("/api/admin/stats"),
                axios.get<SystemStatusSnapshot>(
                    `/api/admin/system-status${forceFresh ? "?fresh=1" : ""}`
                ),
            ]);

            setStats(statsResponse.data);
            setSystemStatus(systemResponse.data);
        } catch (error) {
            console.error("Error fetching admin dashboard data:", error);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [isLoading, session]);

    useEffect(() => {
        void loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        if (session?.user?.role !== "SYSTEM_ADMIN") return;

        const intervalId = window.setInterval(() => {
            void loadDashboard();
        }, 20_000);

        return () => {
            window.clearInterval(intervalId);
        };
    }, [loadDashboard, session]);

    const memoryPressureHigh = (systemStatus?.resources.memory.usedPercent || 0) >= 82;
    const browserQueueBusy = (systemStatus?.services.pdfRendering.renders.queued || 0) > 0;
    const databaseHealthy = Boolean(systemStatus?.services.database.healthy);
    const overallHealthy = !memoryPressureHigh && !browserQueueBusy && databaseHealthy;

    const ragStatusItems = useMemo(() => {
        if (!systemStatus) return [];
        return Object.entries(systemStatus.services.rag.statusBreakdown);
    }, [systemStatus]);

    if (status === "loading" || isLoading) {
        return (
            <div className="page-container flex min-h-[60vh] flex-col items-center justify-center gap-4">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
                <p className="animate-pulse text-sm font-medium text-slate-500">
                    Loading system analytics...
                </p>
            </div>
        );
    }

    if (!session || session.user.role !== "SYSTEM_ADMIN") {
        return null;
    }

    return (
        <div className="page-container">
            <header className="page-header mb-8">
                <div className="space-y-3">
                    <span className="eyebrow flex items-center gap-2 text-blue-600">
                        <Server className="h-4 w-4" /> System Administration
                    </span>
                    <h1 className="heading-xl">Platform Ops Console</h1>
                    <p className="max-w-3xl text-sm text-slate-500">
                        Live visibility into organization volume, RAG runtime, PDF rendering pressure,
                        extraction load, and server resource usage for low-memory deployments.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${metricTone(overallHealthy)}`}>
                            {overallHealthy ? "System healthy" : "Needs attention"}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                            Host {systemStatus?.platform.hostname || "unknown"}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                            Uptime {formatSeconds(systemStatus?.platform.uptimeSeconds || 0)}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                            Profile {systemStatus?.platform.runtimeProfile.tier || "unknown"} memory
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => void loadDashboard(true)}
                        className="btn btn-secondary inline-flex items-center gap-2"
                        disabled={isRefreshing}
                    >
                        <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                        Refresh Status
                    </button>
                    <Link href="/admin/workspaces" className="btn btn-secondary">
                        Manage Institutes
                    </Link>
                    <Link href="/admin/users" className="btn btn-primary">
                        Manage Users
                    </Link>
                </div>
            </header>

            <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
                {[
                    {
                        label: "Total Institutes",
                        value: stats?.totalOrgs || 0,
                        icon: Building2,
                        tone: "bg-blue-50 text-blue-600",
                    },
                    {
                        label: "Active Users",
                        value: stats?.totalUsers || 0,
                        icon: Users,
                        tone: "bg-emerald-50 text-emerald-600",
                    },
                    {
                        label: "Generated PDFs",
                        value: stats?.totalDocs || 0,
                        icon: FileText,
                        tone: "bg-amber-50 text-amber-600",
                    },
                    {
                        label: "Library Books",
                        value: stats?.totalBooks || 0,
                        icon: Library,
                        tone: "bg-violet-50 text-violet-600",
                    },
                ].map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.label} className="surface-premium flex flex-col gap-4 rounded-2xl p-6 hover-lift">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-slate-600">{card.label}</h3>
                                <div className={`rounded-lg p-2 ${card.tone}`}>
                                    <Icon className="h-5 w-5" />
                                </div>
                            </div>
                            <p className="text-3xl font-bold tracking-tight text-slate-900">{card.value}</p>
                        </div>
                    );
                })}
            </section>

            <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
                <div className="surface rounded-3xl p-6">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Runtime Health</h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Current machine pressure and process-level memory behavior.
                            </p>
                        </div>
                        <div className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-500">
                            {systemStatus?.platform.nodeVersion}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                                <Cpu className="h-4 w-4" /> CPU
                            </div>
                            <p className="text-2xl font-bold text-slate-900">
                                {systemStatus?.resources.cpu.cores || 0}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                cores · avg {systemStatus?.resources.cpu.averageSpeedMhz || 0} MHz
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                load {systemStatus?.resources.cpu.loadAverage.map((item) => item.toFixed(2)).join(" / ")}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                                <Server className="h-4 w-4" /> System RAM
                            </div>
                            <p className="text-2xl font-bold text-slate-900">
                                {formatBytes(systemStatus?.resources.memory.usedBytes || 0)}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                of {formatBytes(systemStatus?.resources.memory.totalBytes || 0)}
                            </p>
                            <p className={`mt-2 text-xs font-semibold ${memoryPressureHigh ? "text-rose-600" : "text-emerald-600"}`}>
                                {systemStatus?.resources.memory.usedPercent || 0}% in use
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                tuned for {systemStatus?.platform.runtimeProfile.totalMemoryGb || 0} GB servers
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                                <Activity className="h-4 w-4" /> Process RSS
                            </div>
                            <p className="text-2xl font-bold text-slate-900">
                                {formatBytes(systemStatus?.resources.process.rssBytes || 0)}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                heap {formatBytes(systemStatus?.resources.process.heapUsedBytes || 0)} used
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                                peak RSS {formatBytes(systemStatus?.resources.process.maxRssBytes || 0)}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                                <Database className="h-4 w-4" /> Database
                            </div>
                            <p className="text-2xl font-bold text-slate-900">
                                {systemStatus?.services.database.latencyMs ?? "--"} ms
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                {systemStatus?.services.database.healthy ? "Connection healthy" : "Connection issue"}
                            </p>
                            {systemStatus?.services.database.error ? (
                                <p className="mt-2 text-xs text-rose-600">{systemStatus.services.database.error}</p>
                            ) : null}
                        </div>
                    </div>
                </div>

                <div className="surface rounded-3xl p-6">
                    <div className="mb-5">
                        <h2 className="text-lg font-bold text-slate-900">PDF + Extraction Pressure</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            The biggest memory-sensitive services on a 4 GB server.
                        </p>
                    </div>

                    <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-200 p-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-slate-800">Shared Browser</p>
                                <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${systemStatus?.services.pdfRendering.sharedBrowser.active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                                    {systemStatus?.services.pdfRendering.sharedBrowser.active ? "Warm" : "Idle"}
                                </span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-slate-600">
                                <div>Active renders: {systemStatus?.services.pdfRendering.renders.active || 0}</div>
                                <div>Queued renders: {systemStatus?.services.pdfRendering.renders.queued || 0}</div>
                                <div>Launches: {systemStatus?.services.pdfRendering.renders.launches || 0}</div>
                                <div>Failures: {systemStatus?.services.pdfRendering.renders.launchFailures || 0}</div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 p-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold text-slate-800">Server Extraction</p>
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                    {systemStatus?.services.extraction.runningDocuments || 0} running
                                </span>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-slate-600">
                                <div>Batch size: {systemStatus?.services.extraction.tuning.batchSize || 0}</div>
                                <div>Concurrent batches: {systemStatus?.services.extraction.tuning.maxConcurrentBatches || 0}</div>
                                <div>Abort controllers: {systemStatus?.services.extraction.activeAbortControllers || 0}</div>
                                <div>Cancel requests: {systemStatus?.services.extraction.cancelRequestedDocuments || 0}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                <div className="surface rounded-3xl p-6">
                    <div className="mb-5">
                        <h2 className="text-lg font-bold text-slate-900">RAG Runtime</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Knowledge index freshness, cache pressure, and embedding health.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Indexed Orgs</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">
                                {systemStatus?.services.rag.indexedOrganizations || 0}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Indexed Items</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">
                                {systemStatus?.services.rag.totalIndexedItems || 0}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Pending Syncs</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">
                                {systemStatus?.services.rag.runtime.pendingSyncs || 0}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Retrieval Cache</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">
                                {systemStatus?.services.rag.runtime.caches.retrievalEntries || 0}
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 p-4">
                            <p className="text-sm font-semibold text-slate-800">Embedding Layer</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${systemStatus?.services.rag.runtime.embeddings.enabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
                                    {systemStatus?.services.rag.runtime.embeddings.enabled ? "Embeddings enabled" : "Keyword fallback"}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                                    {systemStatus?.services.rag.runtime.embeddings.model}
                                </span>
                            </div>
                            {systemStatus?.services.rag.runtime.embeddings.disabledReason ? (
                                <p className="mt-3 text-xs text-amber-700">
                                    {systemStatus.services.rag.runtime.embeddings.disabledReason}
                                </p>
                            ) : null}
                        </div>

                        <div className="rounded-2xl border border-slate-200 p-4">
                            <p className="text-sm font-semibold text-slate-800">Status Breakdown</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {ragStatusItems.length > 0 ? ragStatusItems.map(([label, count]) => (
                                    <span
                                        key={label}
                                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600"
                                    >
                                        {label}: {count}
                                    </span>
                                )) : (
                                    <span className="text-sm text-slate-500">No index states yet.</span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="surface rounded-3xl p-6">
                    <div className="mb-5">
                        <h2 className="text-lg font-bold text-slate-900">Storage Watch</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            File-system pressure from runtime uploads and cache directories.
                        </p>
                    </div>

                    <div className="space-y-4">
                        {[
                            { label: "Uploads", snapshot: systemStatus?.storage.uploads, icon: HardDrive },
                            { label: "Local Cache", snapshot: systemStatus?.storage.cache, icon: Database },
                            { label: "Backups", snapshot: systemStatus?.storage.backups, icon: BookOpen },
                        ].map(({ label, snapshot, icon: Icon }) => (
                            <div key={label} className="rounded-2xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                                        <Icon className="h-4 w-4 text-slate-500" />
                                        {label}
                                    </div>
                                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${snapshot?.exists ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                                        {snapshot?.exists ? "Available" : "Missing"}
                                    </span>
                                </div>
                                <p className="mt-3 text-sm text-slate-600">
                                    {snapshot ? storageLabel(snapshot) : "Loading..."}
                                </p>
                                {snapshot?.truncated ? (
                                    <p className="mt-2 text-xs text-amber-700">
                                        Scan capped for performance; totals are partial.
                                    </p>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mt-12 surface rounded-2xl p-6">
                <h2 className="mb-4 text-lg font-bold text-slate-900">Quick Governance Actions</h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Link
                        href="/admin/workspaces"
                        className="flex items-start gap-4 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-slate-50"
                    >
                        <div className="rounded-lg bg-slate-100 p-2">
                            <Building2 className="h-5 w-5 text-slate-700" />
                        </div>
                        <div>
                            <h4 className="font-semibold text-slate-900">Provision Institutes</h4>
                            <p className="mt-1 text-sm text-slate-500">
                                Create new orgs, assign tool permissions, and manage tenant lifecycles.
                            </p>
                        </div>
                    </Link>
                    <Link
                        href="/admin/users"
                        className="flex items-start gap-4 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-slate-50"
                    >
                        <div className="rounded-lg bg-slate-100 p-2">
                            <Users className="h-5 w-5 text-slate-700" />
                        </div>
                        <div>
                            <h4 className="font-semibold text-slate-900">User Identity & Access</h4>
                            <p className="mt-1 text-sm text-slate-500">
                                Review users, issue credentials, and monitor cross-org usage pressure.
                            </p>
                        </div>
                    </Link>
                </div>
            </section>
        </div>
    );
}
