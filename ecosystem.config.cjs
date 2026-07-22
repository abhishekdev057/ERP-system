const fs = require("fs");
const path = require("path");

const appRoot = __dirname;

// Read and parse .env file to prevent PM2 environment caching issues
const envConfig = {};
try {
    const envPath = path.join(appRoot, ".env");
    if (fs.existsSync(envPath)) {
        const envFileContent = fs.readFileSync(envPath, "utf-8");
        envFileContent.split(/\r?\n/).forEach((line) => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith("#")) {
                const equalIndex = trimmed.indexOf("=");
                if (equalIndex > 0) {
                    const key = trimmed.substring(0, equalIndex).trim();
                    let val = trimmed.substring(equalIndex + 1).trim();
                    // Remove quotes if present
                    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                        val = val.substring(1, val.length - 1);
                    }
                    envConfig[key] = val;
                }
            }
        });
    }
} catch (err) {
    console.error("Error reading .env file in ecosystem.config.cjs:", err);
}

const port = Number.parseInt(envConfig.PORT || process.env.PORT || "3000", 10) || 3000;
const host = envConfig.HOSTNAME || process.env.HOSTNAME || "127.0.0.1";
const distDir = envConfig.NEXT_DIST_DIR || process.env.NEXT_DIST_DIR || ".next";

module.exports = {
    apps: [
        {
            name: "nexora-app",
            cwd: appRoot,
            script: "node_modules/next/dist/bin/next",
            args: `start -p ${port} -H ${host}`,
            // Cluster mode allows PM2 to start the replacement worker, wait
            // for it to listen, and only then retire the old worker.
            exec_mode: "cluster",
            instances: 1,
            autorestart: true,
            min_uptime: "15s",
            max_restarts: 20,
            exp_backoff_restart_delay: 200,
            restart_delay: 3000,
            kill_timeout: 30000,
            listen_timeout: 60000,
            max_memory_restart: envConfig.PM2_MAX_MEMORY_RESTART || process.env.PM2_MAX_MEMORY_RESTART || "1800M",
            out_file: path.join(appRoot, "logs", "pm2-out.log"),
            error_file: path.join(appRoot, "logs", "pm2-error.log"),
            merge_logs: true,
            env: {
                NODE_ENV: "production",
                NEXT_TELEMETRY_DISABLED: "1",
                PORT: String(port),
                HOSTNAME: host,
                NEXT_DIST_DIR: distDir,
                NODE_OPTIONS: envConfig.NODE_OPTIONS || process.env.NODE_OPTIONS || "--max-old-space-size=1536",
                PDF_RENDER_MAX_CONCURRENCY: envConfig.PDF_RENDER_MAX_CONCURRENCY || process.env.PDF_RENDER_MAX_CONCURRENCY || "1",
                SHARED_BROWSER_IDLE_CLOSE_MS: envConfig.SHARED_BROWSER_IDLE_CLOSE_MS || process.env.SHARED_BROWSER_IDLE_CLOSE_MS || "45000",
                IMAGE_EXTRACTION_ROUTE_CONCURRENCY: envConfig.IMAGE_EXTRACTION_ROUTE_CONCURRENCY || process.env.IMAGE_EXTRACTION_ROUTE_CONCURRENCY || "1",
                IMAGE_EXTRACTION_HIGH_THROUGHPUT_THRESHOLD:
                    envConfig.IMAGE_EXTRACTION_HIGH_THROUGHPUT_THRESHOLD || process.env.IMAGE_EXTRACTION_HIGH_THROUGHPUT_THRESHOLD || "4",
                SERVER_EXTRACT_BATCH_SIZE: envConfig.SERVER_EXTRACT_BATCH_SIZE || process.env.SERVER_EXTRACT_BATCH_SIZE || "6",
                SERVER_EXTRACT_MAX_CONCURRENT_BATCHES:
                    envConfig.SERVER_EXTRACT_MAX_CONCURRENT_BATCHES || process.env.SERVER_EXTRACT_MAX_CONCURRENT_BATCHES || "1",
                ...envConfig,
            },
        },
    ],
};
