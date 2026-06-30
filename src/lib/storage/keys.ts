import { randomUUID } from "crypto";

const SAFE_SEGMENT = /[^a-zA-Z0-9._-]+/g;

export function sanitizeStorageSegment(value: unknown, fallback = "unknown"): string {
  const sanitized = String(value || "")
    .trim()
    .replace(SAFE_SEGMENT, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return sanitized || fallback;
}

export function normalizeObjectKey(value: string): string {
  const normalized = value
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .map((segment) => sanitizeStorageSegment(segment))
    .join("/");

  if (!normalized) throw new Error("Storage object key cannot be empty.");
  return normalized;
}

export function fileExtensionFor(contentType: string, originalName?: string): string {
  const byMime: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
    "application/pdf": "pdf",
    "video/mp4": "mp4",
    "video/webm": "webm",
  };
  if (byMime[contentType]) return byMime[contentType];

  const extension = String(originalName || "").split(".").pop();
  return sanitizeStorageSegment(extension, "bin").toLowerCase();
}

export function createStorageObjectKey(input: {
  organizationId?: string | null;
  userId: string;
  scope: string;
  contentType: string;
  originalName?: string;
}): string {
  const organizationId = sanitizeStorageSegment(input.organizationId || "system");
  const userId = sanitizeStorageSegment(input.userId);
  const scope = sanitizeStorageSegment(input.scope);
  const extension = fileExtensionFor(input.contentType, input.originalName);
  return normalizeObjectKey(
    `orgs/${organizationId}/users/${userId}/${scope}/${Date.now()}-${randomUUID()}.${extension}`,
  );
}
