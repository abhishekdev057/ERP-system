"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  BookOpen,
  Brain,
  Building2,
  Cpu,
  Database,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Layers,
  MemoryStick,
  Printer,
  RefreshCw,
  ScanText,
  Server,
  Sparkles,
  Users,
} from "lucide-react";
import {
  AdminHeader,
  KeyValueGrid,
  MetricCard,
  Meter,
  Panel,
  Pill,
  StatTile,
  StatusDot,
  type AdminTone,
} from "@/components/admin/AdminUI";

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

const POLL_INTERVAL_MS = 20_000;
const numberFormat = new Intl.NumberFormat("en-IN");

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

function formatCount(value: number | undefined) {
  return numberFormat.format(value || 0);
}

function pressureTone(percent: number, warnAt: number, dangerAt: number): AdminTone {
  if (percent >= dangerAt) return "danger";
  if (percent >= warnAt) return "warn";
  return "ok";
}

function DashboardSkeleton() {
  return (
    <div className="page-container page-container-wide" aria-busy="true" aria-label="Loading platform health">
      <div className="page-header">
        <div className="w-full max-w-xl space-y-3">
          <div className="h-3 w-40 animate-pulse rounded bg-parchment-deep" />
          <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-parchment-deep" />
          <div className="h-3 w-full animate-pulse rounded bg-parchment-deep" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="surface h-[118px] animate-pulse" />
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="surface h-72 animate-pulse" />
        <div className="surface h-72 animate-pulse" />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const isAdmin = session?.user?.role === "SYSTEM_ADMIN";
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (status === "unauthenticated" || (status === "authenticated" && !isAdmin)) {
      router.replace("/");
    }
  }, [status, isAdmin, router]);

  // Stable callback: depending on isLoading/session here used to re-create the
  // function after the first load, which fired a duplicate fetch and reset the
  // polling interval.
  const loadDashboard = useCallback(
    async (forceFresh = false) => {
      if (!isAdmin) return;
      if (hasLoadedRef.current) setIsRefreshing(true);

      try {
        const [statsResponse, systemResponse] = await Promise.all([
          axios.get<AdminStats>("/api/admin/stats"),
          axios.get<SystemStatusSnapshot>(
            `/api/admin/system-status${forceFresh ? "?fresh=1" : ""}`,
          ),
        ]);
        setStats(statsResponse.data);
        setSystemStatus(systemResponse.data);
        setUpdatedAt(new Date());
        setLoadError(null);
      } catch (error) {
        console.error("Error fetching admin dashboard data:", error);
        setLoadError(
          axios.isAxiosError(error) && error.response?.status
            ? `Status request failed (HTTP ${error.response.status}).`
            : "Could not reach the status endpoints.",
        );
      } finally {
        hasLoadedRef.current = true;
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    if (!isAdmin) return;
    void loadDashboard();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadDashboard();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [isAdmin, loadDashboard]);

  if (status === "loading" || (isAdmin && isLoading)) {
    return <DashboardSkeleton />;
  }

  if (!session || !isAdmin) return null;

  const refreshButton = (
    <button
      type="button"
      onClick={() => void loadDashboard(true)}
      className="btn btn-secondary inline-flex items-center gap-2"
      disabled={isRefreshing}
    >
      <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
      {isRefreshing ? "Refreshing…" : "Refresh"}
    </button>
  );

  if (!systemStatus) {
    return (
      <div className="page-container page-container-wide">
        <AdminHeader icon={Server} title="Platform health" actions={refreshButton} />
        <div className="surface flex max-w-lg flex-col items-start gap-3 p-6">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-seal-50 text-seal-600">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-base font-bold text-ink">System status unavailable</p>
          <p className="text-sm leading-6 text-ink-soft">
            {loadError || "No status data was returned."} The dashboard will keep retrying every{" "}
            {POLL_INTERVAL_MS / 1000} seconds.
          </p>
        </div>
      </div>
    );
  }

  const { resources, storage, services, platform, counts } = systemStatus;
  const disk = storage.serverDisk;
  const memoryTone = pressureTone(resources.memory.usedPercent, 70, 82);
  const diskTone: AdminTone = disk.healthy ? pressureTone(disk.usedPercent, 75, 90) : "danger";
  const renderQueueBusy = services.pdfRendering.renders.queued > 0;
  const databaseHealthy = services.database.healthy;
  const issues = [
    !databaseHealthy && "database",
    memoryTone === "danger" && "memory",
    diskTone === "danger" && "disk",
    renderQueueBusy && "PDF queue",
  ].filter(Boolean) as string[];
  const overallHealthy = issues.length === 0;
  const loadAverage = resources.cpu.loadAverage;
  const loadPercent = resources.cpu.cores
    ? Math.round(((loadAverage[0] || 0) / resources.cpu.cores) * 100)
    : 0;
  const ragStatusItems = Object.entries(services.rag.statusBreakdown);
  const embeddings = services.rag.runtime.embeddings;

  return (
    <div className="page-container page-container-wide">
      <AdminHeader
        icon={Server}
        title="Platform health"
        description="Live view of institute volume, server resources, PDF and extraction workloads, storage, and the knowledge index. Refreshes every 20 seconds while this tab is open."
        meta={
          <>
            <Pill tone={overallHealthy ? "ok" : "danger"} icon={overallHealthy ? Activity : AlertTriangle}>
              {overallHealthy ? "All systems healthy" : `Needs attention: ${issues.join(", ")}`}
            </Pill>
            <Pill icon={Server} title={`${platform.platform}/${platform.arch} · pid ${platform.pid}`}>
              {platform.hostname}
            </Pill>
            <Pill>Up {formatSeconds(platform.uptimeSeconds)}</Pill>
            <Pill>Node {platform.nodeVersion}</Pill>
            <Pill className="capitalize">{platform.runtimeProfile.tier} memory profile</Pill>
          </>
        }
        actions={
          <>
            {updatedAt ? (
              <span className="text-[11px] font-semibold text-ink-soft">
                Updated {updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            ) : null}
            {refreshButton}
          </>
        }
      />

      {loadError ? (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Last refresh failed — showing data from the previous successful check. {loadError}
          </span>
        </div>
      ) : null}

      <section aria-label="Platform totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        <StatTile label="Institutes" value={formatCount(stats?.totalOrgs ?? counts.totalOrganizations)} icon={Building2} tone="brand" />
        <StatTile label="Users" value={formatCount(stats?.totalUsers ?? counts.totalUsers)} icon={Users} tone="ok" />
        <StatTile label="Students" value={formatCount(counts.totalStudents)} icon={GraduationCap} tone="info" />
        <StatTile label="Generated PDFs" value={formatCount(stats?.totalDocs ?? counts.totalDocuments)} icon={FileText} tone="warn" />
        <StatTile label="Library books" value={formatCount(stats?.totalBooks ?? counts.totalBooks)} icon={BookOpen} tone="neutral" />
        <StatTile
          label="Media generated"
          value={formatCount(counts.totalGeneratedMedia)}
          hint={`${formatCount(counts.totalScheduledMediaItems)} scheduled`}
          icon={Sparkles}
          tone="brand"
        />
      </section>

      <Panel
        title="Server resources"
        description="Machine pressure and Node process memory."
        icon={Cpu}
        aside={<Pill>{platform.runtimeProfile.totalMemoryGb} GB · {platform.runtimeProfile.cpuCores} cores</Pill>}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="CPU load"
            icon={Cpu}
            value={`${loadPercent}%`}
            sub={
              <span className="block truncate" title={resources.cpu.model}>
                {resources.cpu.cores} cores · load {loadAverage.map((item) => item.toFixed(2)).join(" / ")}
              </span>
            }
          >
            <div className="mt-3">
              <Meter percent={loadPercent} tone={pressureTone(loadPercent, 70, 100)} label="CPU load" />
            </div>
          </MetricCard>

          <MetricCard
            label="System memory"
            icon={MemoryStick}
            value={`${resources.memory.usedPercent}%`}
            sub={`${formatBytes(resources.memory.usedBytes)} of ${formatBytes(resources.memory.totalBytes)} · ${formatBytes(resources.memory.freeBytes)} free`}
          >
            <div className="mt-3">
              <Meter percent={resources.memory.usedPercent} tone={memoryTone} label="System memory used" />
            </div>
          </MetricCard>

          <MetricCard
            label="App process"
            icon={Activity}
            value={formatBytes(resources.process.rssBytes)}
            sub={`Heap ${formatBytes(resources.process.heapUsedBytes)} of ${formatBytes(resources.process.heapTotalBytes)} · peak ${formatBytes(resources.process.maxRssBytes)}`}
          />

          <MetricCard
            label="Database"
            icon={Database}
            value={services.database.latencyMs != null ? `${services.database.latencyMs} ms` : "—"}
            sub={
              <span className="flex min-w-0 items-center gap-1.5">
                <StatusDot tone={databaseHealthy ? "ok" : "danger"} />
                <span className={`truncate font-semibold ${databaseHealthy ? "text-emerald-700" : "text-seal-600"}`} title={services.database.error || undefined}>
                  {databaseHealthy ? "Healthy" : services.database.error || "Connection issue"}
                </span>
              </span>
            }
          />
        </div>
      </Panel>

      <section className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Panel
          title="Workloads"
          description="The most memory-sensitive services on a small server."
          icon={Layers}
        >
          <div className="space-y-3">
            <div className="rounded-xl border border-parchment-line p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Printer className="h-4 w-4 text-ink-soft" aria-hidden="true" /> PDF rendering
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Pill tone={services.pdfRendering.sharedBrowser.active ? "ok" : "neutral"}>
                    Browser {services.pdfRendering.sharedBrowser.active ? "warm" : "idle"}
                  </Pill>
                  {renderQueueBusy ? <Pill tone="warn">{services.pdfRendering.renders.queued} queued</Pill> : null}
                </div>
              </div>
              <KeyValueGrid
                columns={4}
                items={[
                  { label: "Active", value: `${services.pdfRendering.renders.active} / ${services.pdfRendering.renders.maxConcurrent}` },
                  { label: "Queued", value: services.pdfRendering.renders.queued },
                  { label: "Launches", value: services.pdfRendering.renders.launches },
                  {
                    label: "Failures",
                    value: (
                      <span className={services.pdfRendering.renders.launchFailures > 0 ? "text-seal-600" : undefined}>
                        {services.pdfRendering.renders.launchFailures}
                      </span>
                    ),
                  },
                ]}
              />
            </div>

            <div className="rounded-xl border border-parchment-line p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ScanText className="h-4 w-4 text-ink-soft" aria-hidden="true" /> Question extraction
                </p>
                <Pill tone={services.extraction.runningDocuments > 0 ? "brand" : "neutral"}>
                  {services.extraction.runningDocuments} running
                </Pill>
              </div>
              <KeyValueGrid
                columns={4}
                items={[
                  { label: "Batch size", value: services.extraction.tuning.batchSize },
                  { label: "Parallel batches", value: services.extraction.tuning.maxConcurrentBatches },
                  { label: "Abort handles", value: services.extraction.activeAbortControllers },
                  { label: "Cancel requests", value: services.extraction.cancelRequestedDocuments },
                ]}
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="Storage"
          description={`Uploads are stored on ${storage.provider === "s3" ? "S3 object storage" : "the local server disk"}.`}
          icon={HardDrive}
          aside={
            <Pill tone={diskTone}>
              {!disk.healthy ? "Unavailable" : diskTone === "danger" ? "Low space" : diskTone === "warn" ? "Filling up" : "Healthy"}
            </Pill>
          }
        >
          {disk.healthy ? (
            <div className="rounded-xl border border-parchment-line bg-parchment/60 p-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Server disk</p>
                  <p className="mt-1 text-xl font-bold text-ink">
                    {formatBytes(disk.availableBytes)} <span className="text-sm font-semibold text-ink-soft">free</span>
                  </p>
                </div>
                <p className="text-xs font-semibold text-ink-soft">
                  {formatBytes(disk.usedBytes)} of {formatBytes(disk.totalBytes)} · {disk.usedPercent}% used
                </p>
              </div>
              <div className="mt-3">
                <Meter percent={disk.usedPercent} tone={diskTone} label="Server disk used" />
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-seal-200 bg-seal-50 p-4 text-xs text-seal-700">
              {disk.error || "Server filesystem capacity could not be read."}
            </p>
          )}

          <ul className="mt-3 divide-y divide-parchment-line rounded-xl border border-parchment-line">
            {[
              { label: "Uploads", snapshot: storage.uploads, icon: FolderOpen },
              { label: "Local cache", snapshot: storage.cache, icon: Database },
              { label: "Backups", snapshot: storage.backups, icon: Archive },
            ].map(({ label, snapshot, icon: Icon }) => (
              <li key={label} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">{label}</p>
                    <p className="truncate text-[11px] text-ink-soft" title={snapshot.absolutePath}>
                      {snapshot.exists
                        ? `${formatCount(snapshot.fileCount)} file${snapshot.fileCount === 1 ? "" : "s"}${snapshot.truncated ? " · partial scan" : ""}`
                        : "Directory not found"}
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 text-sm font-bold ${snapshot.exists ? "text-ink" : "text-ink-soft"}`}>
                  {snapshot.exists ? formatBytes(snapshot.sizeBytes) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </section>

      <Panel
        title="Knowledge index (RAG)"
        description="Index freshness, cache pressure and embedding health."
        icon={Brain}
        aside={
          <>
            <Pill tone={embeddings.enabled ? "ok" : "warn"}>
              {embeddings.enabled ? "Embeddings on" : "Keyword fallback"}
            </Pill>
            {embeddings.model ? <Pill className="font-mono">{embeddings.model}</Pill> : null}
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard label="Indexed institutes" value={formatCount(services.rag.indexedOrganizations)} />
          <MetricCard label="Indexed items" value={formatCount(services.rag.totalIndexedItems)} />
          <MetricCard
            label="Pending syncs"
            value={<span className={services.rag.runtime.pendingSyncs > 0 ? "text-amber-700" : undefined}>{formatCount(services.rag.runtime.pendingSyncs)}</span>}
          />
          <MetricCard
            label="Retrieval cache"
            value={formatCount(services.rag.runtime.caches.retrievalEntries)}
            sub={`${formatCount(services.rag.runtime.caches.queryEmbeddings)} query embeddings`}
          />
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-dashed border-parchment-line pt-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Index status</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ragStatusItems.length > 0 ? (
                ragStatusItems.map(([label, count]) => (
                  <Pill key={label} className="capitalize">
                    {label.toLowerCase()}: {formatCount(count)}
                  </Pill>
                ))
              ) : (
                <span className="text-xs text-ink-soft">No index states yet.</span>
              )}
            </div>
          </div>
          {embeddings.disabledReason ? (
            <p className="max-w-md rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
              {embeddings.disabledReason}
            </p>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}
