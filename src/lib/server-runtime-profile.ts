import os from "os";

export type ServerRuntimeTier = "low" | "standard" | "high";

export type ServerRuntimeProfile = {
    tier: ServerRuntimeTier;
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

function resolveServerRuntimeProfile(): ServerRuntimeProfile {
    const totalMemoryBytes = os.totalmem();
    const totalMemoryGb = Number((totalMemoryBytes / 1024 / 1024 / 1024).toFixed(1));
    const cpuCores = os.cpus().length;

    if (totalMemoryGb <= 6) {
        return {
            tier: "low",
            totalMemoryBytes,
            totalMemoryGb,
            cpuCores,
            recommended: {
                pdfRenderConcurrency: 1,
                sharedBrowserIdleCloseMs: 45_000,
                extractRouteConcurrency: 1,
                extractBatchSize: 6,
                extractMaxConcurrentBatches: 1,
                extractionHighThroughputThreshold: 4,
            },
        };
    }

    if (totalMemoryGb <= 16) {
        return {
            tier: "standard",
            totalMemoryBytes,
            totalMemoryGb,
            cpuCores,
            recommended: {
                pdfRenderConcurrency: 1,
                sharedBrowserIdleCloseMs: 75_000,
                extractRouteConcurrency: 2,
                extractBatchSize: 8,
                extractMaxConcurrentBatches: 2,
                extractionHighThroughputThreshold: 5,
            },
        };
    }

    return {
        tier: "high",
        totalMemoryBytes,
        totalMemoryGb,
        cpuCores,
        recommended: {
            pdfRenderConcurrency: 2,
            sharedBrowserIdleCloseMs: 90_000,
            extractRouteConcurrency: 4,
            extractBatchSize: 12,
            extractMaxConcurrentBatches: 4,
            extractionHighThroughputThreshold: 6,
        },
    };
}

const serverRuntimeProfile = resolveServerRuntimeProfile();

export function getServerRuntimeProfile(): ServerRuntimeProfile {
    return serverRuntimeProfile;
}
