const path = require("path");

const appRoot = __dirname;
const port = Number.parseInt(process.env.PORT || "3000", 10) || 3000;
const host = process.env.HOSTNAME || "127.0.0.1";

module.exports = {
    apps: [
        {
            name: "nexora-app",
            cwd: appRoot,
            script: "node_modules/next/dist/bin/next",
            args: `start -p ${port} -H ${host}`,
            exec_mode: "fork",
            instances: 1,
            autorestart: true,
            min_uptime: "15s",
            max_restarts: 20,
            exp_backoff_restart_delay: 200,
            restart_delay: 3000,
            kill_timeout: 30000,
            listen_timeout: 60000,
            max_memory_restart: process.env.PM2_MAX_MEMORY_RESTART || "1800M",
            out_file: path.join(appRoot, "logs", "pm2-out.log"),
            error_file: path.join(appRoot, "logs", "pm2-error.log"),
            merge_logs: true,
            env: {
                NODE_ENV: "production",
                NEXT_TELEMETRY_DISABLED: "1",
                PORT: String(port),
                HOSTNAME: host,
                NODE_OPTIONS: process.env.NODE_OPTIONS || "--max-old-space-size=1536",
                PDF_RENDER_MAX_CONCURRENCY: process.env.PDF_RENDER_MAX_CONCURRENCY || "1",
                SHARED_BROWSER_IDLE_CLOSE_MS: process.env.SHARED_BROWSER_IDLE_CLOSE_MS || "45000",
                IMAGE_EXTRACTION_ROUTE_CONCURRENCY: process.env.IMAGE_EXTRACTION_ROUTE_CONCURRENCY || "1",
                IMAGE_EXTRACTION_HIGH_THROUGHPUT_THRESHOLD:
                    process.env.IMAGE_EXTRACTION_HIGH_THROUGHPUT_THRESHOLD || "4",
                SERVER_EXTRACT_BATCH_SIZE: process.env.SERVER_EXTRACT_BATCH_SIZE || "6",
                SERVER_EXTRACT_MAX_CONCURRENT_BATCHES:
                    process.env.SERVER_EXTRACT_MAX_CONCURRENT_BATCHES || "1",
            },
        },
    ],
};
