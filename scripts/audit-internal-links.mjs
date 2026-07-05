import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

const ROOT = process.cwd();
const SOURCE_ROOT = join(ROOT, "src");
const APP_ROOT = join(SOURCE_ROOT, "app");
const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx"]);

function walk(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function routeFromPage(pagePath) {
    const localPath = relative(APP_ROOT, pagePath).split(sep).join("/");
    const segments = localPath
        .replace(/\/?page\.(?:js|jsx|ts|tsx)$/, "")
        .split("/")
        .filter(Boolean)
        .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")));
    return segments.length === 0 ? "/" : `/${segments.join("/")}`;
}

function routeMatcher(route) {
    if (route === "/") return /^\/$/;
    const pattern = route
        .split("/")
        .filter(Boolean)
        .map((segment) => {
            if (/^\[\[\.\.\..+\]\]$/.test(segment)) return "(?:.+)?";
            if (/^\[\.\.\..+\]$/.test(segment)) return ".+";
            if (/^\[.+\]$/.test(segment)) return "[^/]+";
            return escapeRegExp(segment);
        })
        .join("/");
    return new RegExp(`^/${pattern}/?$`);
}

const pageRoutes = walk(APP_ROOT)
    .filter((path) => /(?:^|\/)page\.(?:js|jsx|ts|tsx)$/.test(path))
    .map(routeFromPage);
const pageMatchers = pageRoutes.map((route) => ({ route, matcher: routeMatcher(route) }));

const navigationPatterns = [
    /\bhref\s*(?:=|:)\s*(["'`])([^"'`]+)\1/g,
    /\broute\s*:\s*(["'`])([^"'`]+)\1/g,
    /\brouter\.(?:push|replace)\(\s*(["'`])([^"'`]+)\1/g,
    /\bredirect\(\s*(["'`])([^"'`]+)\1/g,
    /\bpersistAndNavigate\(\s*(["'`])([^"'`]+)\1/g,
    /\bwindow\.location\.(?:href|assign)\s*=\s*(["'`])([^"'`]+)\1/g,
];

function normalizeTarget(rawTarget) {
    if (!rawTarget.startsWith("/") || rawTarget.startsWith("//")) return null;
    const withDynamicSegments = rawTarget.replace(/\$\{[^}]+\}/g, "__dynamic__");
    const target = withDynamicSegments.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
    if (
        target.startsWith("/api/") ||
        target === "/api" ||
        target.startsWith("/uploads/") ||
        target.startsWith("/_next/")
    ) {
        return null;
    }
    if (/\.[a-z0-9]{2,8}$/i.test(target)) return null;
    return target;
}

function routeExists(target) {
    return pageMatchers.some(({ matcher }) => matcher.test(target));
}

const sourceFiles = walk(SOURCE_ROOT).filter((path) => SOURCE_EXTENSIONS.has(extname(path)));
const findings = new Map();
let candidateCount = 0;

for (const filePath of sourceFiles) {
    const source = readFileSync(filePath, "utf8");
    for (const pattern of navigationPatterns) {
        pattern.lastIndex = 0;
        for (const match of source.matchAll(pattern)) {
            const target = normalizeTarget(match[2]);
            if (!target) continue;
            candidateCount += 1;
            if (routeExists(target)) continue;

            const line = source.slice(0, match.index).split("\n").length;
            const key = `${filePath}:${line}:${target}`;
            findings.set(key, {
                file: relative(ROOT, filePath),
                line,
                target,
            });
        }
    }
}

if (findings.size > 0) {
    console.error(`Internal link audit failed: ${findings.size} unresolved route(s).`);
    for (const finding of findings.values()) {
        console.error(`- ${finding.file}:${finding.line} -> ${finding.target}`);
    }
    process.exitCode = 1;
} else {
    console.log(
        `Internal link audit passed: ${candidateCount} navigation reference(s) checked against ${pageRoutes.length} app route(s).`
    );
}
