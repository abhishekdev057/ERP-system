const port = Number.parseInt(process.env.PORT || "3000", 10) || 3000;
const targetUrl = process.env.HEALTH_URL || `http://127.0.0.1:${port}/api/health?deep=1`;
const timeoutMs = Number.parseInt(process.env.HEALTH_TIMEOUT_MS || "45000", 10) || 45000;

const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

try {
    const response = await fetch(targetUrl, {
        method: "GET",
        headers: {
            Accept: "application/json",
        },
        signal: controller.signal,
    });

    if (!response.ok) {
        throw new Error(`Health endpoint returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (!payload?.ok) {
        throw new Error("Health endpoint reported not-ok status.");
    }

    if (payload?.database && payload.database.healthy === false) {
        throw new Error(`Database health check failed: ${payload.database.error || "unknown error"}`);
    }

    console.log(`Health check passed for ${targetUrl}`);
} catch (error) {
    console.error(`Health check failed for ${targetUrl}`);
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
} finally {
    clearTimeout(timeoutId);
}
