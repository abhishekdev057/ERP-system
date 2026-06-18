import fs from "fs";
import path from "path";
import puppeteer, { Browser, LaunchOptions, Page } from "puppeteer";
import { getServerRuntimeProfile } from "@/lib/server-runtime-profile";

const runtimeProfile = getServerRuntimeProfile();
const ENABLE_UNSAFE_FILE_ACCESS = process.env.PDF_RENDER_ALLOW_UNSAFE_FILE_ACCESS === "1";
const DEFAULT_BROWSER_ARGS = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-software-rasterizer",
    "--no-zygote",
    "--hide-scrollbars",
    ...(ENABLE_UNSAFE_FILE_ACCESS
        ? [
              "--allow-file-access-from-files",
              "--disable-web-security",
          ]
        : []),
];

const SHARED_BROWSER_IDLE_CLOSE_MS = Math.max(
    30_000,
    Number.parseInt(
        process.env.SHARED_BROWSER_IDLE_CLOSE_MS || String(runtimeProfile.recommended.sharedBrowserIdleCloseMs),
        10
    ) || runtimeProfile.recommended.sharedBrowserIdleCloseMs
);
const SERVER_BROWSER_PROTOCOL_TIMEOUT_MS = Math.max(
    180_000,
    Number.parseInt(process.env.SERVER_BROWSER_PROTOCOL_TIMEOUT_MS || "300000", 10) || 300_000
);
const PDF_RENDER_MAX_CONCURRENCY = Math.max(
    1,
    Number.parseInt(
        process.env.PDF_RENDER_MAX_CONCURRENCY || String(runtimeProfile.recommended.pdfRenderConcurrency),
        10
    ) || runtimeProfile.recommended.pdfRenderConcurrency
);

let sharedBrowserPromise: Promise<Browser> | null = null;
let sharedBrowser: Browser | null = null;
let sharedBrowserLaunchedAt: number | null = null;
let sharedBrowserLastUsedAt: number | null = null;
let browserIdleTimer: NodeJS.Timeout | null = null;
let activeRenderTasks = 0;
let queuedRenderTasks = 0;
let renderLaunchCount = 0;
let renderLaunchFailures = 0;

const renderWaitQueue: Array<() => void> = [];

function getExecutableCandidates(): string[] {
    const envCandidates = [
        process.env.PUPPETEER_EXECUTABLE_PATH,
        process.env.CHROME_BIN,
        process.env.CHROMIUM_PATH,
        process.env.GOOGLE_CHROME_BIN,
    ].filter((value): value is string => Boolean(value && value.trim()));

    const systemCandidates = [
        "/usr/bin/google-chrome-stable",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-beta",
        "/usr/bin/google-chrome-unstable",
        "/opt/google/chrome/chrome",
        "/opt/google/chrome/google-chrome",
        "/usr/bin/chrome",
        "/usr/bin/chromium-browser",
        "/usr/bin/chromium",
        "/usr/bin/chromium-headless-shell",
        "/usr/lib/chromium/chrome",
        "/usr/lib64/chromium/chrome",
        "/snap/bin/chromium",
    ];

    const candidates = [...envCandidates];

    try {
        const bundledPath = puppeteer.executablePath();
        if (bundledPath) {
            candidates.push(bundledPath);
        }
    } catch {
        // Ignore bundled-browser lookup failures and continue with other candidates.
    }

    for (const candidate of systemCandidates) {
        if (fs.existsSync(candidate)) {
            candidates.push(candidate);
        }
    }

    return Array.from(new Set(candidates.map((candidate) => path.resolve(candidate))));
}

async function createBrowserInstance(context: string, options: LaunchOptions = {}): Promise<Browser> {
    const attempted: string[] = [];
    const launchArgs = Array.from(new Set([...(options.args || []), ...DEFAULT_BROWSER_ARGS]));
    const candidates = getExecutableCandidates();

    for (const executablePath of candidates) {
        attempted.push(executablePath);
        try {
            return await puppeteer.launch({
                headless: true,
                ...options,
                args: launchArgs,
                executablePath,
                protocolTimeout: Math.max(SERVER_BROWSER_PROTOCOL_TIMEOUT_MS, options.protocolTimeout || 0),
            });
        } catch (error) {
            console.warn(`[BrowserLauncher] Failed to launch ${context} with ${executablePath}:`, error);
        }
    }

    try {
        return await puppeteer.launch({
            headless: true,
            ...options,
            args: launchArgs,
            protocolTimeout: Math.max(SERVER_BROWSER_PROTOCOL_TIMEOUT_MS, options.protocolTimeout || 0),
        });
    } catch (error) {
        const attemptedList = attempted.length > 0 ? attempted.join(", ") : "default Puppeteer browser";
        const reason = error instanceof Error ? error.message : String(error);
        const linuxHint = process.platform === "linux"
            ? " On Ubuntu/Debian, install the required Chrome dependencies first, for example: " +
              "`bash scripts/install-puppeteer-deps-ubuntu.sh` or inspect missing libraries with " +
              "`ldd <chrome-binary> | grep not`."
            : "";
        throw new Error(
            `Unable to launch a headless browser for ${context}. Tried: ${attemptedList}. ` +
            `Set PUPPETEER_EXECUTABLE_PATH to a valid Chrome/Chromium binary on the server. ` +
            `Last error: ${reason}${linuxHint}`
        );
    }
}

async function closeSharedBrowser() {
    if (browserIdleTimer) {
        clearTimeout(browserIdleTimer);
        browserIdleTimer = null;
    }

    const browserToClose = sharedBrowser;
    sharedBrowser = null;
    sharedBrowserPromise = null;
    sharedBrowserLaunchedAt = null;

    if (browserToClose) {
        try {
            await browserToClose.close();
        } catch (error) {
            console.warn("[BrowserLauncher] Failed to close shared browser cleanly:", error);
        }
    }
}

function scheduleSharedBrowserClose() {
    if (browserIdleTimer) {
        clearTimeout(browserIdleTimer);
        browserIdleTimer = null;
    }

    if (!sharedBrowser || activeRenderTasks > 0) {
        return;
    }

    browserIdleTimer = setTimeout(() => {
        void closeSharedBrowser();
    }, SHARED_BROWSER_IDLE_CLOSE_MS);
}

async function getSharedBrowser(context: string): Promise<Browser> {
    if (browserIdleTimer) {
        clearTimeout(browserIdleTimer);
        browserIdleTimer = null;
    }

    if (sharedBrowser) {
        sharedBrowserLastUsedAt = Date.now();
        return sharedBrowser;
    }

    if (!sharedBrowserPromise) {
        renderLaunchCount += 1;
        sharedBrowserPromise = createBrowserInstance(context, {
            protocolTimeout: SERVER_BROWSER_PROTOCOL_TIMEOUT_MS,
        })
            .then((browser) => {
                sharedBrowser = browser;
                sharedBrowserLaunchedAt = Date.now();
                sharedBrowserLastUsedAt = Date.now();
                browser.on("disconnected", () => {
                    sharedBrowser = null;
                    sharedBrowserPromise = null;
                    sharedBrowserLaunchedAt = null;
                    sharedBrowserLastUsedAt = null;
                });
                return browser;
            })
            .catch((error) => {
                renderLaunchFailures += 1;
                sharedBrowserPromise = null;
                throw error;
            });
    }

    const browser = await sharedBrowserPromise;
    sharedBrowserLastUsedAt = Date.now();
    return browser;
}

async function acquireRenderSlot() {
    if (activeRenderTasks < PDF_RENDER_MAX_CONCURRENCY) {
        activeRenderTasks += 1;
        return;
    }

    queuedRenderTasks += 1;
    await new Promise<void>((resolve) => {
        renderWaitQueue.push(resolve);
    });
    queuedRenderTasks = Math.max(0, queuedRenderTasks - 1);
    activeRenderTasks += 1;
}

function releaseRenderSlot() {
    activeRenderTasks = Math.max(0, activeRenderTasks - 1);
    const next = renderWaitQueue.shift();
    if (next) {
        next();
        return;
    }

    scheduleSharedBrowserClose();
}

export async function launchServerBrowser(context: string, options: LaunchOptions = {}): Promise<Browser> {
    return createBrowserInstance(context, options);
}

export async function withServerBrowserPage<T>(
    context: string,
    run: (page: Page, browser: Browser) => Promise<T>
): Promise<T> {
    await acquireRenderSlot();

    try {
        const browser = await getSharedBrowser(context);
        const page = await browser.newPage();

        try {
            return await run(page, browser);
        } finally {
            try {
                await page.close();
            } catch (error) {
                console.warn(`[BrowserLauncher] Failed to close page for ${context}:`, error);
            }
            sharedBrowserLastUsedAt = Date.now();
        }
    } finally {
        releaseRenderSlot();
    }
}

export function getServerBrowserRuntimeMetrics() {
    return {
        sharedBrowser: {
            configured: true,
            active: Boolean(sharedBrowser),
            launchedAt: sharedBrowserLaunchedAt ? new Date(sharedBrowserLaunchedAt).toISOString() : null,
            lastUsedAt: sharedBrowserLastUsedAt ? new Date(sharedBrowserLastUsedAt).toISOString() : null,
            idleCloseMs: SHARED_BROWSER_IDLE_CLOSE_MS,
            protocolTimeoutMs: SERVER_BROWSER_PROTOCOL_TIMEOUT_MS,
        },
        renders: {
            active: activeRenderTasks,
            queued: renderWaitQueue.length || queuedRenderTasks,
            maxConcurrent: PDF_RENDER_MAX_CONCURRENCY,
            launches: renderLaunchCount,
            launchFailures: renderLaunchFailures,
        },
    };
}
