"use client";

import axios from "axios";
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

type FilesystemCapacitySnapshot = {
  healthy: boolean;
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  usedPercent: number;
  checkedAt: string;
  error: string | null;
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
    provider: "local" | "s3";
    serverDisk: FilesystemCapacitySnapshot;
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
  const [systemStatus, setSystemStatus] = useState<SystemStatusSnapshot | null>(
    null,
  );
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

  const loadDashboard = useCallback(
    async (forceFresh = false) => {
      if (session?.user?.role !== "SYSTEM_ADMIN") return;

      const nextRefreshing = !isLoading;
      if (nextRefreshing) {
        setIsRefreshing(true);
      }

      try {
        const [statsResponse, systemResponse] = await Promise.all([
          axios.get<AdminStats>("/api/admin/stats"),
          axios.get<SystemStatusSnapshot>(
            `/api/admin/system-status${forceFresh ? "?fresh=1" : ""}`,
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
    },
    [isLoading, session],
  );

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

  const memoryPressureHigh =
    (systemStatus?.resources.memory.usedPercent || 0) >= 82;
  const diskPressureHigh =
    !systemStatus?.storage.serverDisk.healthy ||
    (systemStatus?.storage.serverDisk.usedPercent || 0) >= 90;
  const browserQueueBusy =
    (systemStatus?.services.pdfRendering.renders.queued || 0) > 0;
  const databaseHealthy = Boolean(systemStatus?.services.database.healthy);
  const overallHealthy =
    !memoryPressureHigh && !diskPressureHigh && !browserQueueBusy && databaseHealthy;

  const ragStatusItems = useMemo(() => {
    if (!systemStatus) return [];
    return Object.entries(systemStatus.services.rag.statusBreakdown);
  }, [systemStatus]);

  if (status === "loading" || isLoading) {
    return (
      <div className="page-container flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-marigold-600" />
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
          <span className="eyebrow flex items-center gap-2 text-marigold-600">
            <Server className="h-4 w-4" /> System Administration
          </span>
          <h1 className="heading-xl">Platform Ops Console</h1>
          <p className="max-w-3xl text-sm text-slate-500">
            Live visibility into organization volume, RAG runtime, PDF rendering
            pressure, extraction load, and server resource usage for low-memory
            deployments.
          </p>
          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${metricTone(overallHealthy)}`}
            >
              {overallHealthy ? "System healthy" : "Needs attention"}
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              Host {systemStatus?.platform.hostname || "unknown"}
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              Uptime {formatSeconds(systemStatus?.platform.uptimeSeconds || 0)}
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              Profile {systemStatus?.platform.runtimeProfile.tier || "unknown"}{" "}
              memory
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                systemStatus?.storage.serverDisk.healthy
                  ? diskPressureHigh
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              {systemStatus?.storage.serverDisk.healthy
                ? `${formatBytes(systemStatus.storage.serverDisk.availableBytes)} storage available`
                : "Storage unavailable"}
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
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh Status
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        {[
          {
            label: "Total Institutes",
            value: stats?.totalOrgs || 0,
            icon: Building2,
            tone: "bg-marigold-50 text-marigold-600",
            accent: "#c1861f",
          },
          {
            label: "Active Users",
            value: stats?.totalUsers || 0,
            icon: Users,
            tone: "bg-emerald-50 text-emerald-600",
            accent: "#059669",
          },
          {
            label: "Generated PDFs",
            value: stats?.totalDocs || 0,
            icon: FileText,
            tone: "bg-amber-50 text-amber-600",
            accent: "#d97706",
          },
          {
            label: "Library Books",
            value: stats?.totalBooks || 0,
            icon: Library,
            tone: "bg-[#e9f0ea] text-forest",
            accent: "#26432f",
          },
          {
            label: "Server Storage",
            value: systemStatus?.storage.serverDisk.healthy
              ? formatBytes(systemStatus.storage.serverDisk.availableBytes)
              : "--",
            hint: "available",
            icon: HardDrive,
            tone: diskPressureHigh
              ? "bg-rose-50 text-rose-600"
              : "bg-sky-50 text-sky-600",
            accent: diskPressureHigh ? "#e11d48" : "#0284c7",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="surface-premium stat-accent-card flex flex-col gap-4 rounded-2xl p-6 hover-lift"
              style={{ "--card-accent": card.accent } as React.CSSProperties}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
                  {card.label}
                </h3>
                <div className={`rounded-lg p-2 ${card.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="font-display text-3xl font-bold tracking-tight text-ink">
                {card.value}
              </p>
              {card.hint ? (
                <p className="-mt-3 text-xs font-medium text-ink-soft">
                  {card.hint}
                </p>
              ) : null}
            </div>
          );
        })}
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="surface rounded-3xl p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Runtime Health
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Current machine pressure and process-level memory behavior.
              </p>
            </div>
            <div className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-500">
              {systemStatus?.platform.nodeVersion}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col justify-between">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                <Cpu className="h-4 w-4" /> CPU
              </div>
              <div className="flex items-end justify-between gap-4 mt-2">
                <div>
                  <p className="text-2xl font-bold text-slate-900 leading-none">
                    {systemStatus?.resources.cpu.cores || 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">cores</p>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-0.5">
                  <p className="font-semibold text-slate-700">avg {systemStatus?.resources.cpu.averageSpeedMhz || 0} MHz</p>
                  <p>load {systemStatus?.resources.cpu.loadAverage.map((item) => item.toFixed(2)).join(" / ")}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col justify-between">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                <Server className="h-4 w-4" /> System RAM
              </div>
              <div className="flex items-end justify-between gap-4 mt-2">
                <div>
                  <p className="text-2xl font-bold text-slate-900 leading-none">
                    {formatBytes(systemStatus?.resources.memory.usedBytes || 0)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    of {formatBytes(systemStatus?.resources.memory.totalBytes || 0)}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-0.5">
                  <p className={`font-semibold ${memoryPressureHigh ? "text-rose-600" : "text-emerald-600"}`}>
                    {systemStatus?.resources.memory.usedPercent || 0}% apps
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {formatBytes(systemStatus?.resources.memory.freeBytes || 0)} available
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col justify-between">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                <Activity className="h-4 w-4" /> Process RSS
              </div>
              <div className="flex items-end justify-between gap-4 mt-2">
                <div>
                  <p className="text-2xl font-bold text-slate-900 leading-none">
                    {formatBytes(systemStatus?.resources.process.rssBytes || 0)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    heap {formatBytes(systemStatus?.resources.process.heapUsedBytes || 0)}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-0.5">
                  <p className="font-semibold text-slate-700">peak RSS</p>
                  <p>{formatBytes(systemStatus?.resources.process.maxRssBytes || 0)}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col justify-between">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                <Database className="h-4 w-4" /> Database
              </div>
              <div className="flex items-end justify-between gap-4 mt-2">
                <div>
                  <p className="text-2xl font-bold text-slate-900 leading-none">
                    {systemStatus?.services.database.latencyMs ?? "--"} ms
                  </p>
                  <p className="mt-1 text-xs text-slate-500">latency</p>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-0.5">
                  <p className={`font-semibold ${systemStatus?.services.database.healthy ? "text-emerald-600" : "text-rose-600"}`}>
                    {systemStatus?.services.database.healthy ? "Healthy" : "Connection issue"}
                  </p>
                  {systemStatus?.services.database.error ? (
                    <p className="text-[10px] text-rose-600 max-w-[140px] truncate" title={systemStatus.services.database.error}>
                      {systemStatus.services.database.error}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="surface rounded-3xl p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              PDF + Extraction Pressure
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              The biggest memory-sensitive services on a 4 GB server.
            </p>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            <div className="flex-1 rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  Shared Browser
                </p>
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${systemStatus?.services.pdfRendering.sharedBrowser.active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}
                >
                  {systemStatus?.services.pdfRendering.sharedBrowser.active
                    ? "Warm"
                    : "Idle"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 sm:text-right">
                <div>
                  <span className="text-slate-400">Active:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.pdfRendering.renders.active || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Queued:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.pdfRendering.renders.queued || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Launches:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.pdfRendering.renders.launches || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Failures:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.pdfRendering.renders.launchFailures || 0}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  Server Extraction
                </p>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {systemStatus?.services.extraction.runningDocuments || 0} running
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 sm:text-right">
                <div>
                  <span className="text-slate-400">Batch size:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.extraction.tuning.batchSize || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Concurrent:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.extraction.tuning.maxConcurrentBatches || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Abort ctrl:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.extraction.activeAbortControllers || 0}</span>
                </div>
                <div>
                  <span className="text-slate-400">Cancel reqs:</span>{" "}
                  <span className="font-semibold text-slate-700">{systemStatus?.services.extraction.cancelRequestedDocuments || 0}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="surface rounded-3xl p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">RAG Runtime</h2>
            <p className="mt-1 text-sm text-slate-500">
              Knowledge index freshness, cache pressure, and embedding health.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                Indexed Orgs
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {systemStatus?.services.rag.indexedOrganizations || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                Indexed Items
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {systemStatus?.services.rag.totalIndexedItems || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                Pending Syncs
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {systemStatus?.services.rag.runtime.pendingSyncs || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
                Retrieval Cache
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {systemStatus?.services.rag.runtime.caches.retrievalEntries ||
                  0}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 flex-1">
            <div className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Embedding Layer
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${systemStatus?.services.rag.runtime.embeddings.enabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}
                  >
                    {systemStatus?.services.rag.runtime.embeddings.enabled
                      ? "Embeddings enabled"
                      : "Keyword fallback"}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                    {systemStatus?.services.rag.runtime.embeddings.model}
                  </span>
                </div>
              </div>
              {systemStatus?.services.rag.runtime.embeddings.disabledReason ? (
                <p className="mt-3 text-xs text-amber-700">
                  {systemStatus.services.rag.runtime.embeddings.disabledReason}
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Status Breakdown
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ragStatusItems.length > 0 ? (
                    ragStatusItems.map(([label, count]) => (
                      <span
                        key={label}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600"
                      >
                        {label}: {count}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-500">
                      No index states yet.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="surface rounded-3xl p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">Storage Watch</h2>
            <p className="mt-1 text-sm text-slate-500">
              File-system pressure from runtime uploads and cache directories.
            </p>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            <div
              className={`rounded-2xl border p-5 ${
                systemStatus?.storage.serverDisk.healthy
                  ? diskPressureHigh
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-emerald-200 bg-emerald-50/60"
                  : "border-rose-200 bg-rose-50/60"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <HardDrive className="h-4 w-4" /> Server Disk
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload backend: {systemStatus?.storage.provider === "s3" ? "S3 object storage" : "local server storage"}
                  </p>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  systemStatus?.storage.serverDisk.healthy
                    ? diskPressureHigh
                      ? "border-amber-200 bg-white/70 text-amber-700"
                      : "border-emerald-200 bg-white/70 text-emerald-700"
                    : "border-rose-200 bg-white/70 text-rose-700"
                }`}>
                  {!systemStatus?.storage.serverDisk.healthy
                    ? "Unavailable"
                    : diskPressureHigh
                      ? "Low space"
                      : "Healthy"}
                </span>
              </div>

              {systemStatus?.storage.serverDisk.healthy ? (
                <>
                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Total</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{formatBytes(systemStatus.storage.serverDisk.totalBytes)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Used</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{formatBytes(systemStatus.storage.serverDisk.usedBytes)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Available</p>
                      <p className={`mt-1 text-sm font-bold ${diskPressureHigh ? "text-amber-700" : "text-emerald-700"}`}>
                        {formatBytes(systemStatus.storage.serverDisk.availableBytes)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ${diskPressureHigh ? "bg-amber-500" : "bg-emerald-500"}`}
                      style={{ width: `${Math.min(100, systemStatus.storage.serverDisk.usedPercent)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-right text-[11px] font-semibold text-slate-500">
                    {systemStatus.storage.serverDisk.usedPercent}% occupied
                  </p>
                </>
              ) : (
                <p className="mt-4 text-xs text-rose-700">
                  {systemStatus?.storage.serverDisk.error || "Server filesystem capacity could not be read."}
                </p>
              )}
            </div>

            {[
              {
                label: "Uploads",
                snapshot: systemStatus?.storage.uploads,
                icon: HardDrive,
              },
              {
                label: "Local Cache",
                snapshot: systemStatus?.storage.cache,
                icon: Database,
              },
              {
                label: "Backups",
                snapshot: systemStatus?.storage.backups,
                icon: BookOpen,
              },
            ].map(({ label, snapshot, icon: Icon }) => (
              <div
                key={label}
                className="flex-1 rounded-2xl border border-slate-200 p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Icon className="h-4 w-4 text-slate-500" />
                    {label}
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${snapshot?.exists ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}
                  >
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

    </div>
  );
}
