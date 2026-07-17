import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { readOrganizationAssetContent, type OrganizationAssetAuth } from "@/lib/organization-assets";
import { assertSafeExternalUrl, fetchWithTimeout, joinConnectionUrl } from "@/lib/build-studio-network";
import { decryptConnectionConfig, encryptConnectionConfig } from "@/lib/build-studio-vault";

export type AppxWorkflow = {
    initPath: string;
    uploadUrlJsonPath: string;
    uploadIdJsonPath?: string;
    remoteUrlJsonPath?: string;
    initBodyTemplate?: Record<string, unknown>;
    uploadMethod?: "PUT" | "POST";
    finalizePath?: string;
    finalizeBodyTemplate?: Record<string, unknown>;
};

export type AppxConnectionInput = {
    baseUrl: string;
    cookie?: string;
    authCheckPath: string;
    keepAlivePath?: string;
    sessionExpiresAt?: string;
    nativeCmsV4?: boolean;
    workflow?: AppxWorkflow | null;
};

class AppxSessionExpiredError extends Error {}

type UploadContext = {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    title: string;
    subject: string;
    courseId: string;
    sectionId: string;
    uploadId?: string;
};

function cleanCookie(value: string) {
    return String(value || "")
        .replace(/^cookie\s*:\s*/i, "")
        .replace(/[\r\n]/g, "")
        .trim();
}

function normalizePath(value: string, label: string, optional = false) {
    const path = String(value || "").trim();
    if (!path && optional) return "";
    if (!path) throw new Error(`${label} is required.`);
    if (/^https?:\/\//i.test(path)) throw new Error(`${label} must be a path on the APPX host, not a full URL.`);
    return path.startsWith("/") ? path : `/${path}`;
}

function normalizeWorkflow(value: AppxWorkflow): AppxWorkflow {
    const uploadMethod = value?.uploadMethod === "POST" ? "POST" : "PUT";
    const uploadUrlJsonPath = String(value?.uploadUrlJsonPath || "").trim();
    if (!uploadUrlJsonPath) throw new Error("Upload URL JSON path is required.");
    return {
        initPath: normalizePath(value?.initPath, "Initialize path"),
        uploadUrlJsonPath,
        uploadIdJsonPath: String(value?.uploadIdJsonPath || "").trim() || undefined,
        remoteUrlJsonPath: String(value?.remoteUrlJsonPath || "").trim() || undefined,
        initBodyTemplate: value?.initBodyTemplate && typeof value.initBodyTemplate === "object" ? value.initBodyTemplate : {},
        uploadMethod,
        finalizePath: normalizePath(value?.finalizePath || "", "Finalize path", true) || undefined,
        finalizeBodyTemplate: value?.finalizeBodyTemplate && typeof value.finalizeBodyTemplate === "object" ? value.finalizeBodyTemplate : {},
    };
}

function normalizeExpiry(value: string | undefined) {
    const raw = String(value || "").trim();
    if (!raw) return undefined;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) throw new Error("Session expiry must be a valid date and time.");
    return date.toISOString();
}

export function normalizeAppxConnection(input: AppxConnectionInput, requireCookie = true) {
    const baseUrl = assertSafeExternalUrl(String(input.baseUrl || "").trim()).origin;
    const cookie = cleanCookie(input.cookie || "");
    if (requireCookie && !cookie) throw new Error("APPX session cookie is required.");
    const hasWorkflowValues = Boolean(input.workflow && (
        String(input.workflow.initPath || "").trim() || String(input.workflow.uploadUrlJsonPath || "").trim()
    ));
    return {
        baseUrl,
        cookie,
        authCheckPath: normalizePath(input.authCheckPath, "Authentication check path"),
        keepAlivePath: normalizePath(input.keepAlivePath || input.authCheckPath, "Keep-alive path"),
        sessionExpiresAt: normalizeExpiry(input.sessionExpiresAt),
        nativeCmsV4: input.nativeCmsV4 === true,
        workflow: hasWorkflowValues ? normalizeWorkflow(input.workflow!) : undefined,
    };
}

function splitSetCookieHeader(value: string) {
    return value.split(/,(?=\s*[^;,=\s]+=[^;,]*)/g).map((item) => item.trim()).filter(Boolean);
}

function responseSetCookies(response: Response) {
    const headers = response.headers as Headers & { getSetCookie?: () => string[] };
    const values = headers.getSetCookie?.() || [];
    if (values.length) return values;
    const combined = response.headers.get("set-cookie");
    return combined ? splitSetCookieHeader(combined) : [];
}

function cookiePairs(cookie: string) {
    return new Map<string, string>(cookie.split(";").map((part) => part.trim()).filter(Boolean).map((part): [string, string] => {
        const index = part.indexOf("=");
        return index > 0 ? [part.slice(0, index).trim(), part.slice(index + 1).trim()] : [part, ""];
    }));
}

function mergeRotatedCookies(cookie: string, setCookies: string[]) {
    const pairs = cookiePairs(cookie);
    let expiresAt: string | undefined;
    for (const header of setCookies) {
        const [pair, ...attributes] = header.split(";");
        const index = pair.indexOf("=");
        if (index <= 0) continue;
        const name = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        const maxAge = attributes.map((item) => item.trim()).find((item) => /^max-age=/i.test(item));
        if (value && !/^max-age=0$/i.test(maxAge || "")) pairs.set(name, value);
        else pairs.delete(name);
        const expires = attributes.map((item) => item.trim()).find((item) => /^expires=/i.test(item));
        const candidate = expires?.replace(/^expires=/i, "").trim();
        if (candidate) {
            const date = new Date(candidate);
            if (!Number.isNaN(date.getTime()) && (!expiresAt || date.getTime() > new Date(expiresAt).getTime())) expiresAt = date.toISOString();
        } else if (maxAge) {
            const seconds = Number(maxAge.replace(/^max-age=/i, ""));
            if (Number.isFinite(seconds) && seconds > 0) expiresAt = new Date(Date.now() + seconds * 1000).toISOString();
        }
    }
    return { cookie: Array.from(pairs.entries()).map(([name, value]) => `${name}=${value}`).join("; "), expiresAt };
}

function safeMaskedConfig(config: ReturnType<typeof normalizeAppxConnection>, previous: Record<string, unknown> = {}, keepAliveAt?: Date) {
    return {
        baseUrl: config.baseUrl,
        hasCookie: Boolean(config.cookie),
        cookieHint: "Saved in encrypted vault",
        authCheckPath: config.authCheckPath,
        keepAlivePath: config.keepAlivePath,
        sessionExpiresAt: config.sessionExpiresAt || previous.sessionExpiresAt || null,
        lastKeepAliveAt: keepAliveAt?.toISOString() || previous.lastKeepAliveAt || null,
        workflowConfigured: Boolean(config.nativeCmsV4 || config.workflow),
        contractMode: config.nativeCmsV4 ? "APPX_CMS_V4" : config.workflow ? "CUSTOM_JSON" : null,
        workflow: config.workflow || null,
    };
}

async function persistResponseCookieRotation(connectionId: string, config: ReturnType<typeof normalizeAppxConnection>, response: Response) {
    const setCookies = responseSetCookies(response);
    if (!setCookies.length) return;
    const rotated = mergeRotatedCookies(config.cookie, setCookies);
    if (!rotated.cookie || (rotated.cookie === config.cookie && !rotated.expiresAt)) return;
    config.cookie = rotated.cookie;
    if (rotated.expiresAt) config.sessionExpiresAt = rotated.expiresAt;
    await prisma.integrationConnection.update({ where: { id: connectionId }, data: { encryptedConfig: encryptConnectionConfig(config) } });
}

function valueAtPath(payload: unknown, path: string | undefined) {
    if (!path) return undefined;
    return path.split(".").filter(Boolean).reduce<unknown>((value, key) => {
        if (!value || typeof value !== "object") return undefined;
        return (value as Record<string, unknown>)[key];
    }, payload);
}

function renderTemplate(value: unknown, context: UploadContext): unknown {
    if (Array.isArray(value)) return value.map((item) => renderTemplate(item, context));
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, renderTemplate(item, context)]));
    }
    if (typeof value !== "string") return value;
    const variables = context as unknown as Record<string, string | number | undefined>;
    const exact = value.match(/^\{\{([a-zA-Z0-9]+)\}\}$/);
    if (exact) return variables[exact[1]] ?? "";
    return value.replace(/\{\{([a-zA-Z0-9]+)\}\}/g, (_match, key) => String(variables[key] ?? ""));
}

export function inferSubject(name: string, description: string | undefined, subjects: string[]) {
    const haystack = `${name} ${description || ""}`.toLocaleLowerCase();
    return [...subjects]
        .map((subject) => subject.trim())
        .filter(Boolean)
        .sort((left, right) => right.length - left.length)
        .find((subject) => {
            const token = subject.toLocaleLowerCase();
            const index = haystack.indexOf(token);
            if (index < 0) return false;
            const nearbyPrefix = haystack.slice(Math.max(0, index - 28), index);
            // A language used for voice-over/audio is production metadata, not
            // necessarily the academic subject of the video.
            if (/(voice\s*over|audio|language|proper)\s+(in\s+)?$/i.test(nearbyPrefix)) return false;
            return true;
        }) || null;
}

async function listAppxVideoAssets(auth: OrganizationAssetAuth) {
    if (!auth.organizationId) return [];
    const [generated, uploaded] = await Promise.all([
        prisma.generatedMedia.findMany({
            where: { organizationId: auth.organizationId, type: "video", assetUrl: { not: null } },
            orderBy: { updatedAt: "desc" },
            take: 500,
            select: { id: true, prompt: true, assetUrl: true, createdAt: true, updatedAt: true },
        }),
        prisma.storedAsset.findMany({
            where: { organizationId: auth.organizationId, status: "COMPLETE", mimeType: { startsWith: "video/" } },
            orderBy: { updatedAt: "desc" },
            take: 500,
        }),
    ]);
    return [
        ...uploaded.map((item) => ({
            assetKey: `upload:${item.id}`, name: item.fileName, description: undefined as string | undefined,
            source: "uploads", size: Number(item.sizeBytes), previewUrl: undefined as string | undefined,
            mimeType: item.mimeType, shareable: Number(item.sizeBytes) <= 250 * 1024 * 1024,
            updatedAt: (item.completedAt || item.updatedAt).toISOString(),
        })),
        ...generated.map((item) => {
            const cleanPrompt = item.prompt.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
            const extension = String(item.assetUrl).split(/[?#]/)[0].split(".").pop()?.toLowerCase() || "mp4";
            return {
                assetKey: `media:${item.id}`, name: `${cleanPrompt.slice(0, 80)}.${extension}`,
                description: item.prompt, source: "generated", size: undefined as number | undefined,
                previewUrl: item.assetUrl || undefined, mimeType: extension === "mov" ? "video/quicktime" : extension === "webm" ? "video/webm" : "video/mp4",
                shareable: true, updatedAt: item.updatedAt.toISOString(),
            };
        }),
    ].sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
}

export async function getAppxDashboard(auth: OrganizationAssetAuth) {
    if (!auth.organizationId) throw new Error("An organization workspace is required.");
    const [assets, organization, jobs, mappings, connection] = await Promise.all([
        listAppxVideoAssets(auth),
        prisma.organization.findUnique({ where: { id: auth.organizationId }, select: { name: true, subjects: true } }),
        prisma.appxUploadJob.findMany({ where: { organizationId: auth.organizationId }, orderBy: { updatedAt: "desc" } }),
        prisma.appxSubjectMapping.findMany({ where: { organizationId: auth.organizationId }, orderBy: { subject: "asc" } }),
        prisma.integrationConnection.findFirst({ where: { organizationId: auth.organizationId, provider: "appx", category: "APPX" }, orderBy: { updatedAt: "desc" } }),
    ]);
    const videos = assets.filter((asset) => asset.shareable).map((asset) => ({
        ...asset,
        inferredSubject: inferSubject(asset.name, asset.description, organization?.subjects || []),
        queued: jobs.some((job) => job.assetKey === asset.assetKey),
    }));
    return {
        organization: { name: organization?.name || "Organization", subjects: organization?.subjects || [] },
        videos,
        jobs,
        mappings,
        connection: connection ? {
            id: connection.id,
            status: connection.status,
            maskedConfig: connection.maskedConfig,
            lastTestedAt: connection.lastTestedAt,
            lastError: connection.lastError,
        } : null,
    };
}

export async function saveAppxConnection(organizationId: string, userId: string, input: AppxConnectionInput) {
    const existing = await prisma.integrationConnection.findFirst({ where: { organizationId, provider: "appx", category: "APPX" } });
    const previousSecret = existing ? decryptConnectionConfig(existing.encryptedConfig) as AppxConnectionInput : null;
    const previousMasked = existing && existing.maskedConfig && typeof existing.maskedConfig === "object" ? existing.maskedConfig as Record<string, unknown> : {};
    const config = normalizeAppxConnection({
        ...input,
        cookie: input.cookie || previousSecret?.cookie || "",
        workflow: input.workflow === undefined ? previousSecret?.workflow : input.workflow,
        sessionExpiresAt: input.sessionExpiresAt || previousSecret?.sessionExpiresAt,
        nativeCmsV4: input.nativeCmsV4 ?? previousSecret?.nativeCmsV4,
    });
    const maskedConfig = JSON.parse(JSON.stringify(safeMaskedConfig(config, previousMasked))) as Prisma.InputJsonValue;
    return existing
        ? prisma.integrationConnection.update({ where: { id: existing.id }, data: { encryptedConfig: encryptConnectionConfig(config), maskedConfig, status: "NOT_TESTED", lastError: null } })
        : prisma.integrationConnection.create({ data: { organizationId, createdById: userId, name: "APPX Creator Studio", provider: "appx", category: "APPX", encryptedConfig: encryptConnectionConfig(config), maskedConfig } });
}

async function getConnection(organizationId: string) {
    const connection = await prisma.integrationConnection.findFirst({ where: { organizationId, provider: "appx", category: "APPX" } });
    if (!connection) throw new Error("Save the APPX connection first.");
    const config = normalizeAppxConnection(decryptConnectionConfig(connection.encryptedConfig) as AppxConnectionInput);
    return { connection, config };
}

function looksLikeLoginPage(response: Response, body: string) {
    const redirectedToLogin = response.redirected && /\b(login|sign-?in|auth)\b/i.test(response.url);
    const passwordForm = /type=["']password["']/i.test(body) && /\b(login|sign\s*in|password)\b/i.test(body);
    return redirectedToLogin || passwordForm;
}

export async function refreshAppxSession(organizationId: string) {
    const { connection, config } = await getConnection(organizationId);
    try {
        const response = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, config.keepAlivePath), {
            method: "GET",
            headers: { Cookie: config.cookie, Accept: "application/json,text/html;q=0.9" },
            cache: "no-store",
        });
        if (response.status === 401 || response.status === 403) throw new AppxSessionExpiredError(`APPX rejected the saved session with HTTP ${response.status}. Replace the session cookie to resume queued work.`);
        if (!response.ok) throw new Error(`APPX returned HTTP ${response.status}. Check the APPX host and keep-alive path.`);
        const contentType = response.headers.get("content-type") || "";
        const sample = contentType.includes("text/html") ? (await response.clone().text()).slice(0, 80_000) : "";
        if (looksLikeLoginPage(response, sample)) throw new AppxSessionExpiredError("APPX redirected to its login screen. Replace the expired session cookie to resume queued work.");
        const rotated = mergeRotatedCookies(config.cookie, responseSetCookies(response));
        const now = new Date();
        let nativeCmsV4 = config.nativeCmsV4;
        if (!nativeCmsV4) {
            const courseId = config.authCheckPath.match(/\/paid_course4\/overview\/(\d+)/)?.[1];
            if (courseId) {
                const contractResponse = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, `/paid_course4/coursecontentv2/${courseId}/`), {
                    method: "GET", headers: { Cookie: rotated.cookie || config.cookie, Accept: "text/html" }, cache: "no-store",
                });
                const contractHtml = contractResponse.ok ? await contractResponse.text() : "";
                nativeCmsV4 = contractHtml.includes("/paid_course4/post_addvideo") && contractHtml.includes("/paid_course4/get_all_content");
            }
        }
        const nextConfig = { ...config, cookie: rotated.cookie || config.cookie, sessionExpiresAt: rotated.expiresAt || config.sessionExpiresAt, nativeCmsV4 };
        const previousMasked = connection.maskedConfig && typeof connection.maskedConfig === "object" ? connection.maskedConfig as Record<string, unknown> : {};
        await prisma.integrationConnection.update({ where: { id: connection.id }, data: {
            encryptedConfig: encryptConnectionConfig(nextConfig),
            maskedConfig: JSON.parse(JSON.stringify(safeMaskedConfig(nextConfig, previousMasked, now))) as Prisma.InputJsonValue,
            status: "CONNECTED", lastTestedAt: now, lastError: null,
        } });
        return { status: "CONNECTED", sessionExpiresAt: nextConfig.sessionExpiresAt || null, lastKeepAliveAt: now.toISOString() };
    } catch (error) {
        const message = error instanceof Error ? error.message : "APPX connection test failed.";
        await prisma.integrationConnection.update({ where: { id: connection.id }, data: { status: error instanceof AppxSessionExpiredError ? "EXPIRED" : "ERROR", lastTestedAt: new Date(), lastError: message } });
        throw new Error(message);
    }
}

export const testAppxConnection = refreshAppxSession;

export async function queueAppxVideos(auth: OrganizationAssetAuth, assetKeys: string[]) {
    if (!auth.organizationId) throw new Error("An organization workspace is required.");
    const dashboard = await getAppxDashboard(auth);
    const selected = dashboard.videos.filter((asset) => assetKeys.includes(asset.assetKey));
    if (!selected.length) throw new Error("Choose at least one available organization video.");
    await prisma.$transaction(selected.map((asset) => prisma.appxUploadJob.upsert({
        where: { organizationId_assetKey: { organizationId: auth.organizationId!, assetKey: asset.assetKey } },
        update: {},
        create: {
            organizationId: auth.organizationId!, createdById: auth.userId, assetKey: asset.assetKey,
            fileName: asset.name, mimeType: asset.mimeType, title: asset.name.replace(/\.[^.]+$/, ""),
            subject: asset.inferredSubject, status: asset.inferredSubject ? "READY" : "NEEDS_CLASSIFICATION",
        },
    })));
    return { queued: selected.length };
}

export async function updateAppxJob(organizationId: string, jobId: string, input: { title?: string; subject?: string }) {
    const job = await prisma.appxUploadJob.findFirst({ where: { id: jobId, organizationId } });
    if (!job) throw new Error("Upload job not found.");
    const subject = input.subject === undefined ? job.subject : String(input.subject || "").trim() || null;
    const title = input.title === undefined ? job.title : String(input.title || "").trim();
    if (!title) throw new Error("Video title is required.");
    return prisma.appxUploadJob.update({ where: { id: job.id }, data: { subject, title, status: subject ? (job.status === "COMPLETE" ? "COMPLETE" : "READY") : "NEEDS_CLASSIFICATION", lastError: null } });
}

export async function saveAppxMapping(organizationId: string, input: { subject: string; remoteCourseId: string; remoteSectionId?: string }) {
    const subject = String(input.subject || "").trim();
    const remoteCourseId = String(input.remoteCourseId || "").trim();
    if (!subject || !remoteCourseId) throw new Error("Subject and APPX course ID are required.");
    return prisma.appxSubjectMapping.upsert({
        where: { organizationId_subject: { organizationId, subject } },
        update: { remoteCourseId, remoteSectionId: String(input.remoteSectionId || "").trim() || null },
        create: { organizationId, subject, remoteCourseId, remoteSectionId: String(input.remoteSectionId || "").trim() || null },
    });
}

async function runNativeCmsV4Upload(connectionId: string, config: ReturnType<typeof normalizeAppxConnection>, asset: { buffer: Buffer; fileName: string; mimeType: string }, context: UploadContext) {
    const jwtBody = new URLSearchParams({ title: context.title });
    const jwtResponse = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, "/Paid_course4/get_jwtuploadurl"), {
        method: "POST",
        headers: { Cookie: config.cookie, Accept: "application/json,text/plain;q=0.9", "Content-Type": "application/x-www-form-urlencoded" },
        body: jwtBody,
        redirect: "manual",
    }, 60_000);
    await persistResponseCookieRotation(connectionId, config, jwtResponse);
    const jwtText = await jwtResponse.text();
    const jwtUpload = (() => { try { return JSON.parse(jwtText) as Record<string, unknown>; } catch { return null; } })();
    const mediaId = String(jwtUpload?.mediaid || "").trim();
    const mediaUploadUrl = String(jwtUpload?.data || "").trim();
    if (jwtResponse.ok && Number(jwtUpload?.status) === 200 && mediaId && mediaUploadUrl) {
        assertSafeExternalUrl(mediaUploadUrl);
        const mediaResponse = await fetchWithTimeout(mediaUploadUrl, {
            method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(asset.buffer.byteLength) },
            body: new Uint8Array(asset.buffer),
        }, 300_000);
        if (!mediaResponse.ok) throw new Error(`APPX media transfer failed with HTTP ${mediaResponse.status}.`);

        const form = new FormData();
        const fields: Record<string, string> = {
            mediaid: mediaId, course_id: context.courseId, title: context.title, thumbnail: "",
            status: "PAID", drm_enabled: "0", download_link: "", guid: "",
            download_link2: "", download_link2_url: "", parent_id: context.sectionId,
            sortingparam: "0.00", max_per_video_views: "-1", max_video_watch_time: "-1",
            skip_notification: "1",
        };
        Object.entries(fields).forEach(([key, value]) => form.append(key, value));
        const publishResponse = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, "/paid_course4/post_addvideo"), {
            method: "POST", headers: { Cookie: config.cookie, Accept: "application/json,text/plain;q=0.9" }, body: form, redirect: "manual",
        }, 60_000);
        await persistResponseCookieRotation(connectionId, config, publishResponse);
        const publishText = await publishResponse.text();
        const published = (() => { try { return JSON.parse(publishText) as Record<string, unknown>; } catch { return null; } })();
        if (publishResponse.status === 401 || publishResponse.status === 403) throw new AppxSessionExpiredError("APPX rejected the session while publishing. Replace the cookie and retry; the queued video is preserved.");
        if (!publishResponse.ok || Number(published?.status) !== 200) {
            throw new Error(String(published?.msg || published?.error || `APPX publish request failed with HTTP ${publishResponse.status}.`));
        }
        const remoteId = String((published?.data as Record<string, unknown> | undefined)?.id || published?.id || mediaId).trim() || mediaId;
        return { remoteId, remoteUrl: null as string | null };
    }
    if ([301, 302, 303, 307, 308, 401, 403].includes(jwtResponse.status) || /\/login(?:[/?#]|$)/i.test(jwtResponse.headers.get("location") || "")) {
        throw new AppxSessionExpiredError("APPX redirected the media upload request to login. Replace the session cookie and retry; the queue is preserved.");
    }
    throw new Error(String(jwtUpload?.msg || jwtUpload?.message || jwtUpload?.error || "APPX could not create a media upload slot for this account."));

}

export async function runAppxUpload(auth: OrganizationAssetAuth, jobId: string) {
    if (!auth.organizationId) throw new Error("An organization workspace is required.");
    const job = await prisma.appxUploadJob.findFirst({ where: { id: jobId, organizationId: auth.organizationId } });
    if (!job) throw new Error("Upload job not found.");
    if (!job.subject) throw new Error("Classify this video before uploading.");
    const mapping = await prisma.appxSubjectMapping.findFirst({ where: { organizationId: auth.organizationId, subject: { equals: job.subject, mode: "insensitive" } } });
    if (!mapping) throw new Error(`Map ${job.subject} to an APPX course before uploading.`);
    await refreshAppxSession(auth.organizationId);
    const { connection, config } = await getConnection(auth.organizationId);
    if (!config.nativeCmsV4 && !config.workflow) throw new Error("APPX session is connected, but the verified upload request contract is not configured yet.");

    await prisma.appxUploadJob.update({ where: { id: job.id }, data: { status: "UPLOADING", progress: 5, attempts: { increment: 1 }, lastError: null } });
    try {
        const asset = await readOrganizationAssetContent(job.assetKey, auth);
        if (!asset) throw new Error("The source video is no longer available in this organization.");
        if (!asset.mimeType.startsWith("video/")) throw new Error("The selected asset is not a video.");
        const context: UploadContext = {
            fileName: asset.fileName, mimeType: asset.mimeType, sizeBytes: asset.buffer.byteLength,
            title: job.title, subject: job.subject, courseId: mapping.remoteCourseId,
            sectionId: mapping.remoteSectionId || "",
        };
        if (config.nativeCmsV4) {
            if (!context.sectionId) throw new Error(`Map ${job.subject} to its APPX folder ID before uploading.`);
            await prisma.appxUploadJob.update({ where: { id: job.id }, data: { progress: 20 } });
            const nativeResult = await runNativeCmsV4Upload(connection.id, config, asset, context);
            return prisma.appxUploadJob.update({ where: { id: job.id }, data: {
                status: "COMPLETE", progress: 100, remoteId: nativeResult.remoteId,
                remoteUrl: nativeResult.remoteUrl, completedAt: new Date(), lastError: null,
            } });
        }
        const workflow = config.workflow!;
        const initResponse = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, workflow.initPath), {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json", Cookie: config.cookie },
            body: JSON.stringify(renderTemplate(workflow.initBodyTemplate || {}, context)),
        }, 60_000);
        const initPayload = await initResponse.json().catch(() => null);
        if (!initResponse.ok) throw new Error(`APPX initialize request failed with HTTP ${initResponse.status}.`);
        const uploadUrl = String(valueAtPath(initPayload, workflow.uploadUrlJsonPath) || "").trim();
        if (!uploadUrl) throw new Error(`APPX response did not contain an upload URL at “${workflow.uploadUrlJsonPath}”.`);
        assertSafeExternalUrl(uploadUrl);
        const uploadId = String(valueAtPath(initPayload, workflow.uploadIdJsonPath) || "").trim();
        context.uploadId = uploadId;
        await prisma.appxUploadJob.update({ where: { id: job.id }, data: { progress: 25 } });
        const uploadResponse = await fetchWithTimeout(uploadUrl, {
            method: workflow.uploadMethod || "PUT",
            headers: { "Content-Type": asset.mimeType, "Content-Length": String(asset.buffer.byteLength) },
            body: new Uint8Array(asset.buffer),
        }, 300_000);
        if (!uploadResponse.ok) throw new Error(`Video transfer failed with HTTP ${uploadResponse.status}.`);
        await prisma.appxUploadJob.update({ where: { id: job.id }, data: { progress: 85 } });

        let remotePayload: unknown = initPayload;
        if (workflow.finalizePath) {
            const response = await fetchWithTimeout(joinConnectionUrl(config.baseUrl, workflow.finalizePath), {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json", Cookie: config.cookie },
                body: JSON.stringify(renderTemplate(workflow.finalizeBodyTemplate || {}, context)),
            }, 60_000);
            remotePayload = await response.json().catch(() => null);
            if (!response.ok) throw new Error(`APPX finalize request failed with HTTP ${response.status}.`);
        }
        const remoteId = String(valueAtPath(remotePayload, workflow.uploadIdJsonPath) || uploadId || "").trim() || null;
        const remoteUrl = String(valueAtPath(remotePayload, workflow.remoteUrlJsonPath) || "").trim() || null;
        return prisma.appxUploadJob.update({ where: { id: job.id }, data: { status: "COMPLETE", progress: 100, remoteId, remoteUrl, completedAt: new Date(), lastError: null } });
    } catch (error) {
        const message = error instanceof Error ? error.message : "APPX upload failed.";
        const waitingForSession = /session cookie|login screen|rejected the saved session|expired session/i.test(message);
        await prisma.appxUploadJob.update({ where: { id: job.id }, data: { status: waitingForSession ? "WAITING_FOR_SESSION" : "FAILED", lastError: message } });
        throw new Error(message);
    }
}
