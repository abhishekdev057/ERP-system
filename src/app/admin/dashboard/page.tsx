"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Archive, Database, FolderOpen, RefreshCw } from "lucide-react";
import { AdminBanner, Panel, Pill, type AdminTone } from "@/components/admin/AdminUI";
import { ServerDials, type Dial } from "./ServerDials";
import { WaitingForYou } from "./WaitingForYou";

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
// Ten minutes of readings for the small trend lines.
const HISTORY_POINTS = 30;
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
      <div className="adm-banner h-[300px] animate-pulse" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="surface h-80 animate-pulse" />
        <div className="surface h-80 animate-pulse" />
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
  const [history, setHistory] = useState<Array<{ cpu: number; memory: number }>>([]);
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
        const { cpu, memory } = systemResponse.data.resources;
        setHistory((points) => [
          ...points.slice(1 - HISTORY_POINTS),
          { cpu: cpu.cores ? ((cpu.loadAverage[0] || 0) / cpu.cores) * 100 : 0, memory: memory.usedPercent },
        ]);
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
    <button type="button" onClick={() => void loadDashboard(true)} className="adm-banner-btn" disabled={isRefreshing}>
      <RefreshCw className={isRefreshing ? "animate-spin" : ""} aria-hidden="true" />
      {isRefreshing ? "Checking…" : "Check now"}
    </button>
  );

  if (!systemStatus) {
    return (
      <div className="page-container page-container-wide">
        <AdminBanner photo="marine-drive" title="Platform health" actions={refreshButton} />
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
  const databaseMs = services.database.latencyMs;
  const ragStatusItems = Object.entries(services.rag.statusBreakdown);
  const embeddings = services.rag.runtime.embeddings;

  const dials: Dial[] = [
    {
      label: "Processor",
      value: `${loadPercent}%`,
      percent: loadPercent,
      tone: pressureTone(loadPercent, 70, 100),
      note: `${resources.cpu.cores} cores`,
      title: `${resources.cpu.model}, load ${loadAverage.map((item) => item.toFixed(2)).join(" / ")}`,
      history: history.map((point) => point.cpu),
    },
    {
      label: "Memory",
      value: `${Math.round(resources.memory.usedPercent)}%`,
      percent: resources.memory.usedPercent,
      tone: memoryTone,
      note: `${formatBytes(resources.memory.freeBytes)} free of ${formatBytes(resources.memory.totalBytes)}`,
      history: history.map((point) => point.memory),
    },
    {
      label: "Disk",
      value: disk.healthy ? `${Math.round(disk.usedPercent)}%` : "—",
      percent: disk.healthy ? disk.usedPercent : 0,
      tone: diskTone,
      note: disk.healthy ? `${formatBytes(disk.availableBytes)} free of ${formatBytes(disk.totalBytes)}` : disk.error || "Could not be read",
    },
    {
      label: "Database",
      value: databaseMs != null ? String(databaseMs) : "—",
      unit: databaseMs != null ? "ms reply" : undefined,
      percent: databaseMs != null ? Math.max(3, (databaseMs / 300) * 100) : 0,
      tone: databaseHealthy ? "ok" : "danger",
      note: databaseHealthy ? "Healthy" : services.database.error || "Connection issue",
    },
  ];

  return (
    <div className="page-container page-container-wide">
      <AdminBanner
        photo="marine-drive"
        title={overallHealthy ? <>Nexora is <em>running well</em></> : <>Needs a look: <em>{issues.join(", ")}</em></>}
        description={`Up for ${formatSeconds(platform.uptimeSeconds)}. This page checks the server every ${POLL_INTERVAL_MS / 1000} seconds while it is open.`}
        actions={
          <>
            {updatedAt ? (
              <span>
                Checked at {updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            ) : null}
            {refreshButton}
          </>
        }
        stats={[
          { label: "Institutes", value: formatCount(stats?.totalOrgs ?? counts.totalOrganizations) },
          { label: "Students", value: formatCount(counts.totalStudents) },
          { label: "Users", value: formatCount(stats?.totalUsers ?? counts.totalUsers) },
          { label: "PDFs made", value: formatCount(stats?.totalDocs ?? counts.totalDocuments) },
          { label: "Books", value: formatCount(stats?.totalBooks ?? counts.totalBooks) },
          { label: "Media made", value: formatCount(counts.totalGeneratedMedia) },
        ]}
      />

      {loadError ? (
        <div role="status" className="mb-6 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>The last check failed, so these are the previous numbers. {loadError}</span>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Panel title="Server right now" className="h-full" bodyClassName="flex flex-col justify-between gap-7">
          <ServerDials dials={dials} />
          <p className="border-t border-parchment-line pt-4 text-[13px] leading-6 text-ink-soft">
            Nexora itself uses {formatBytes(resources.process.rssBytes)} of memory, {formatBytes(resources.process.maxRssBytes)} at its highest. Running on {platform.hostname} with Node {platform.nodeVersion}, {platform.runtimeProfile.tier} memory profile.
          </p>
        </Panel>
        <WaitingForYou />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Background work" className="h-full">
          <h3 className="adm-sub">PDF export</h3>
          <dl className="adm-rows">
            <div><dt>Running now</dt><dd>{services.pdfRendering.renders.active} of {services.pdfRendering.renders.maxConcurrent}</dd></div>
            <div><dt>Waiting in queue</dt><dd className={renderQueueBusy ? "!text-seal-600" : undefined}>{services.pdfRendering.renders.queued}</dd></div>
            <div><dt>Export browser</dt><dd>{services.pdfRendering.sharedBrowser.active ? "Open" : "Closed until needed"}</dd></div>
            <div><dt>Browser starts, failed</dt><dd className={services.pdfRendering.renders.launchFailures > 0 ? "!text-seal-600" : undefined}>{services.pdfRendering.renders.launches}, {services.pdfRendering.renders.launchFailures}</dd></div>
          </dl>
          <h3 className="adm-sub">Question extraction</h3>
          <dl className="adm-rows">
            <div><dt>Documents running</dt><dd>{services.extraction.runningDocuments}</dd></div>
            <div><dt>Being cancelled</dt><dd>{services.extraction.cancelRequestedDocuments}</dd></div>
            <div><dt>Pages per batch, batches at once</dt><dd>{services.extraction.tuning.batchSize}, {services.extraction.tuning.maxConcurrentBatches}</dd></div>
          </dl>
        </Panel>

        <Panel title="Storage" className="h-full" aside={<Pill tone={diskTone}>{!disk.healthy ? "Unavailable" : diskTone === "danger" ? "Low space" : diskTone === "warn" ? "Filling up" : "Healthy"}</Pill>}>
          <p className="mb-2 text-sm leading-6 text-ink-soft">
            New uploads go to {storage.provider === "s3" ? "S3 object storage" : "this server’s own disk"}.
          </p>
          <ul className="adm-rows">
            {[
              { label: "Uploads", snapshot: storage.uploads, icon: FolderOpen },
              { label: "Local cache", snapshot: storage.cache, icon: Database },
              { label: "Backups", snapshot: storage.backups, icon: Archive },
            ].map(({ label, snapshot, icon: Icon }) => (
              <li key={label}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="adm-icon"><Icon aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-ink">{label}</span>
                    <span className="block truncate text-[13px] text-ink-soft" title={snapshot.absolutePath}>
                      {snapshot.exists
                        ? `${formatCount(snapshot.fileCount)} file${snapshot.fileCount === 1 ? "" : "s"}${snapshot.truncated ? ", partly counted" : ""}`
                        : "Folder not found"}
                    </span>
                  </span>
                </span>
                <strong className="shrink-0 text-ink">{snapshot.exists ? formatBytes(snapshot.sizeBytes) : "—"}</strong>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Knowledge search" className="h-full lg:col-span-2 xl:col-span-1" aside={<Pill tone={embeddings.enabled ? "ok" : "warn"}>{embeddings.enabled ? "AI search on" : "Keywords only"}</Pill>}>
          <dl className="adm-rows">
            <div><dt>Institutes indexed</dt><dd>{formatCount(services.rag.indexedOrganizations)}</dd></div>
            <div><dt>Items indexed</dt><dd>{formatCount(services.rag.totalIndexedItems)}</dd></div>
            <div><dt>Waiting to sync</dt><dd>{formatCount(services.rag.runtime.pendingSyncs)}</dd></div>
            <div><dt>Answers kept ready</dt><dd>{formatCount(services.rag.runtime.caches.retrievalEntries)}</dd></div>
            <div><dt>Questions kept ready</dt><dd>{formatCount(services.rag.runtime.caches.queryEmbeddings)}</dd></div>
            {embeddings.model ? <div><dt>Model</dt><dd className="truncate">{embeddings.model}</dd></div> : null}
            {ragStatusItems.map(([label, count]) => (
              <div key={label}><dt className="capitalize">{label.toLowerCase()}</dt><dd>{formatCount(count)}</dd></div>
            ))}
          </dl>
          {embeddings.disabledReason ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-900">{embeddings.disabledReason}</p>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}
