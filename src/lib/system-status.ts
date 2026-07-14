import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getKnowledgeIndexRuntimeMetrics } from "@/lib/knowledge-index";
import { getServerBrowserRuntimeMetrics } from "@/lib/server-browser";
import { getServerRuntimeProfile } from "@/lib/server-runtime-profile";
import { getDocumentExtractionRuntimeMetrics } from "@/lib/services/pdf-extraction-job-service";
import { storageConfig } from "@/lib/storage/config";

const SYSTEM_STATUS_CACHE_TTL_MS = 15 * 1000;
const DIRECTORY_SCAN_CACHE_TTL_MS = 2 * 60 * 1000;
const DIRECTORY_SCAN_MAX_ENTRIES = 20_000;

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
        platform: NodeJS.Platform;
        arch: string;
        nodeVersion: string;
        pid: number;
        uptimeSeconds: number;
        processStartedAt: string;
        runtimeProfile: ReturnType<typeof getServerRuntimeProfile>;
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
            runtime: ReturnType<typeof getKnowledgeIndexRuntimeMetrics>;
        };
        pdfRendering: ReturnType<typeof getServerBrowserRuntimeMetrics>;
        extraction: ReturnType<typeof getDocumentExtractionRuntimeMetrics>;
    };
};

const directoryScanCache = new Map<string, { expiresAt: number; value: DirectorySnapshot }>();
let systemStatusCache: { expiresAt: number; value: SystemStatusSnapshot } | null = null;

function truncateError(error: unknown) {
    return error instanceof Error ? error.message.slice(0, 240) : String(error || "Unknown error").slice(0, 240);
}

function numberFromSettled(result: PromiseSettledResult<number>, fallback = 0) {
    return result.status === "fulfilled" ? result.value : fallback;
}

async function summarizeDirectory(absolutePath: string): Promise<DirectorySnapshot> {
    const cached = directoryScanCache.get(absolutePath);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
    }

    const snapshot: DirectorySnapshot = {
        absolutePath,
        exists: false,
        fileCount: 0,
        directoryCount: 0,
        sizeBytes: 0,
        truncated: false,
        scannedAt: new Date().toISOString(),
    };

    try {
        const rootStats = await fs.stat(absolutePath);
        if (!rootStats.isDirectory()) {
            snapshot.exists = true;
            snapshot.fileCount = 1;
            snapshot.sizeBytes = rootStats.size;
        } else {
            snapshot.exists = true;
            const queue = [absolutePath];
            let scannedEntries = 0;

            while (queue.length > 0) {
                const currentPath = queue.pop() as string;
                const entries = await fs.readdir(currentPath, { withFileTypes: true });

                for (const entry of entries) {
                    scannedEntries += 1;
                    if (scannedEntries > DIRECTORY_SCAN_MAX_ENTRIES) {
                        snapshot.truncated = true;
                        queue.length = 0;
                        break;
                    }

                    const entryPath = path.join(currentPath, entry.name);
                    if (entry.isDirectory()) {
                        snapshot.directoryCount += 1;
                        queue.push(entryPath);
                        continue;
                    }

                    if (entry.isFile()) {
                        snapshot.fileCount += 1;
                        try {
                            const stats = await fs.stat(entryPath);
                            snapshot.sizeBytes += stats.size;
                        } catch {
                            // Ignore per-file stat failures so one bad file does not break the scan.
                        }
                    }
                }
            }
        }
    } catch {
        snapshot.exists = false;
    }

    snapshot.scannedAt = new Date().toISOString();
    directoryScanCache.set(absolutePath, {
        expiresAt: Date.now() + DIRECTORY_SCAN_CACHE_TTL_MS,
        value: snapshot,
    });
    return snapshot;
}

async function findExistingAncestor(targetPath: string) {
    let candidate = path.resolve(targetPath);

    while (true) {
        try {
            await fs.access(candidate);
            return candidate;
        } catch {
            const parent = path.dirname(candidate);
            if (parent === candidate) {
                return process.cwd();
            }
            candidate = parent;
        }
    }
}

async function measureFilesystemCapacity(targetPath: string): Promise<FilesystemCapacitySnapshot> {
    const checkedAt = new Date().toISOString();

    try {
        // Local storage directories may not exist until their first upload. statfs only
        // needs an existing ancestor on the same volume to report the real capacity.
        const existingPath = await findExistingAncestor(targetPath);
        const stats = await fs.statfs(existingPath);
        const blockSize = Number(stats.bsize);
        const totalBytes = Number(stats.blocks) * blockSize;
        const availableBytes = Math.max(0, Number(stats.bavail) * blockSize);
        const usedBytes = Math.min(totalBytes, Math.max(0, totalBytes - availableBytes));

        return {
            healthy: totalBytes > 0,
            totalBytes,
            usedBytes,
            availableBytes,
            usedPercent: totalBytes
                ? Number(((usedBytes / totalBytes) * 100).toFixed(1))
                : 0,
            checkedAt,
            error: totalBytes > 0 ? null : "Filesystem capacity was reported as zero.",
        };
    } catch (error) {
        return {
            healthy: false,
            totalBytes: 0,
            usedBytes: 0,
            availableBytes: 0,
            usedPercent: 0,
            checkedAt,
            error: truncateError(error),
        };
    }
}

async function measureDatabaseHealth() {
    const startedAt = Date.now();

    try {
        await prisma.$queryRawUnsafe("SELECT 1");
        return {
            healthy: true,
            latencyMs: Date.now() - startedAt,
            error: null,
        };
    } catch (error) {
        return {
            healthy: false,
            latencyMs: null,
            error: truncateError(error),
        };
    }
}

export async function getSystemStatusSnapshot(options?: {
    forceFresh?: boolean;
}): Promise<SystemStatusSnapshot> {
    if (!options?.forceFresh && systemStatusCache && systemStatusCache.expiresAt > Date.now()) {
        return systemStatusCache.value;
    }

    const processStartedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();
    const memoryUsage = process.memoryUsage();
    const resourceUsage = process.resourceUsage();
    const cpus = os.cpus();
    const runtimeProfile = getServerRuntimeProfile();

    const diskProbePath = storageConfig.provider === "local"
        ? storageConfig.local.privateRoot
        : process.cwd();
    const [dbHealth, serverDisk, uploads, cache, backups, countResults, ragResults] = await Promise.all([
        measureDatabaseHealth(),
        measureFilesystemCapacity(diskProbePath),
        summarizeDirectory(path.join(process.cwd(), "public", "uploads")),
        summarizeDirectory(path.join(process.cwd(), ".nexora-cache")),
        summarizeDirectory(path.join(process.cwd(), "backups")),
        Promise.allSettled([
            prisma.organization.count(),
            prisma.user.count(),
            prisma.pdfDocument.count(),
            prisma.book.count(),
            prisma.student.count(),
            prisma.generatedMedia.count(),
            prisma.mediaScheduleItem.count(),
            prisma.knowledgeIndexItem.count(),
        ]),
        Promise.allSettled([
            prisma.knowledgeIndexState.count(),
            prisma.knowledgeIndexState.aggregate({
                _sum: {
                    itemCount: true,
                },
            }),
            prisma.knowledgeIndexState.groupBy({
                by: ["status"],
                _count: {
                    _all: true,
                },
            }),
        ]),
    ]);

    const totalOrganizations = numberFromSettled(countResults[0]);
    const totalUsers = numberFromSettled(countResults[1]);
    const totalDocuments = numberFromSettled(countResults[2]);
    const totalBooks = numberFromSettled(countResults[3]);
    const totalStudents = numberFromSettled(countResults[4]);
    const totalGeneratedMedia = numberFromSettled(countResults[5]);
    const totalScheduledMediaItems = numberFromSettled(countResults[6]);
    const totalKnowledgeIndexItems = numberFromSettled(countResults[7]);
    const indexedOrganizations = numberFromSettled(ragResults[0]);
    const indexedItemAggregate =
        ragResults[1].status === "fulfilled"
            ? ragResults[1].value
            : { _sum: { itemCount: 0 } };
    const ragStatusBreakdown =
        ragResults[2].status === "fulfilled"
            ? ragResults[2].value
            : [];

    const totalMemoryBytes = os.totalmem();
    // os.freemem() only returns truly free pages — it misses reclaimable cache/inactive pages.
    // On Linux use MemAvailable; on macOS parse vm_stat free+inactive pages.
    let availableMemoryBytes = os.freemem();
    if (process.platform === "linux") {
        try {
            const meminfo = await fs.readFile("/proc/meminfo", "utf8");
            const match = meminfo.match(/^MemAvailable:\s+(\d+)\s+kB/m);
            if (match) availableMemoryBytes = parseInt(match[1], 10) * 1024;
        } catch { /* fall back to os.freemem() */ }
    } else if (process.platform === "darwin") {
        try {
            const { execFile } = await import("child_process");
            const { promisify } = await import("util");
            const execFileAsync = promisify(execFile);
            const { stdout } = await execFileAsync("vm_stat");
            const pageMatch = stdout.match(/page size of (\d+) bytes/);
            const freeMatch = stdout.match(/Pages free:\s+(\d+)/);
            const inactiveMatch = stdout.match(/Pages inactive:\s+(\d+)/);
            const speculativeMatch = stdout.match(/Pages speculative:\s+(\d+)/);
            if (pageMatch && freeMatch) {
                const pageSize = parseInt(pageMatch[1], 10);
                const freePages = parseInt(freeMatch[1], 10);
                const inactivePages = inactiveMatch ? parseInt(inactiveMatch[1], 10) : 0;
                const speculativePages = speculativeMatch ? parseInt(speculativeMatch[1], 10) : 0;
                availableMemoryBytes = (freePages + inactivePages + speculativePages) * pageSize;
            }
        } catch { /* fall back to os.freemem() */ }
    }
    const usedMemoryBytes = Math.max(0, totalMemoryBytes - availableMemoryBytes);
    const avgSpeed = cpus.length
        ? Math.round(cpus.reduce((sum, cpu) => sum + (cpu.speed || 0), 0) / cpus.length)
        : 0;

    const snapshot: SystemStatusSnapshot = {
        generatedAt: new Date().toISOString(),
        platform: {
            hostname: os.hostname(),
            platform: process.platform,
            arch: process.arch,
            nodeVersion: process.version,
            pid: process.pid,
            uptimeSeconds: Math.round(process.uptime()),
            processStartedAt,
            runtimeProfile,
        },
        resources: {
            cpu: {
                cores: cpus.length,
                model: cpus[0]?.model || "Unknown",
                averageSpeedMhz: avgSpeed,
                loadAverage: os.loadavg(),
            },
            memory: {
                totalBytes: totalMemoryBytes,
                freeBytes: availableMemoryBytes,
                usedBytes: usedMemoryBytes,
                usedPercent: totalMemoryBytes ? Number(((usedMemoryBytes / totalMemoryBytes) * 100).toFixed(1)) : 0,
            },
            process: {
                rssBytes: memoryUsage.rss,
                heapTotalBytes: memoryUsage.heapTotal,
                heapUsedBytes: memoryUsage.heapUsed,
                externalBytes: memoryUsage.external,
                arrayBuffersBytes: memoryUsage.arrayBuffers,
                userCpuMicros: resourceUsage.userCPUTime,
                systemCpuMicros: resourceUsage.systemCPUTime,
                maxRssBytes: resourceUsage.maxRSS * 1024,
            },
        },
        storage: {
            provider: storageConfig.provider,
            serverDisk,
            uploads,
            cache,
            backups,
        },
        counts: {
            totalOrganizations,
            totalUsers,
            totalDocuments,
            totalBooks,
            totalStudents,
            totalGeneratedMedia,
            totalScheduledMediaItems,
            totalKnowledgeIndexItems,
        },
        services: {
            database: dbHealth,
            rag: {
                indexedOrganizations,
                totalIndexedItems: Number(indexedItemAggregate._sum.itemCount || 0),
                statusBreakdown: Object.fromEntries(
                    ragStatusBreakdown.map((entry) => [entry.status, entry._count._all])
                ),
                runtime: getKnowledgeIndexRuntimeMetrics(),
            },
            pdfRendering: getServerBrowserRuntimeMetrics(),
            extraction: getDocumentExtractionRuntimeMetrics(),
        },
    };

    systemStatusCache = {
        expiresAt: Date.now() + SYSTEM_STATUS_CACHE_TTL_MS,
        value: snapshot,
    };

    return snapshot;
}
