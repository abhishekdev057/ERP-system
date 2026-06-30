import path from "path";
import type { StorageProvider, StorageVisibility } from "@/lib/storage/types";

function cleanBaseUrl(value: string | undefined): string | null {
  const normalized = String(value || "").trim().replace(/\/$/, "");
  return normalized || null;
}

export const storageConfig = {
  provider: (process.env.OBJECT_STORAGE_PROVIDER === "s3" ? "s3" : "local") as StorageProvider,
  local: {
    publicRoot: process.env.LOCAL_PUBLIC_STORAGE_ROOT || path.join(process.cwd(), "public", "uploads", "storage"),
    privateRoot: process.env.LOCAL_PRIVATE_STORAGE_ROOT || path.join(process.cwd(), ".nexora-storage", "private"),
    publicBaseUrl: cleanBaseUrl(process.env.LOCAL_PUBLIC_STORAGE_BASE_URL) || "/uploads/storage",
  },
  s3: {
    endpoint: cleanBaseUrl(process.env.S3_ENDPOINT),
    region: process.env.S3_REGION || "auto",
    publicBucket: process.env.S3_PUBLIC_BUCKET || "",
    privateBucket: process.env.S3_PRIVATE_BUCKET || "",
    publicBaseUrl: cleanBaseUrl(process.env.S3_PUBLIC_BASE_URL),
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE
      ? process.env.S3_FORCE_PATH_STYLE === "true"
      : Boolean(process.env.S3_ENDPOINT),
    accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    sessionToken: process.env.S3_SESSION_TOKEN || "",
  },
};

export function getStorageBucket(visibility: StorageVisibility): string {
  if (storageConfig.provider === "local") {
    return visibility === "public" ? "local-public" : "local-private";
  }

  const bucket = visibility === "public"
    ? storageConfig.s3.publicBucket
    : storageConfig.s3.privateBucket;

  if (!bucket) {
    throw new Error(`Missing ${visibility === "public" ? "S3_PUBLIC_BUCKET" : "S3_PRIVATE_BUCKET"}.`);
  }

  return bucket;
}

export function assertS3StorageConfigured() {
  if (!storageConfig.s3.publicBucket || !storageConfig.s3.privateBucket) {
    throw new Error("S3 storage requires S3_PUBLIC_BUCKET and S3_PRIVATE_BUCKET.");
  }

  if (!storageConfig.s3.accessKeyId || !storageConfig.s3.secretAccessKey) {
    throw new Error("S3 storage requires S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.");
  }
  if (storageConfig.s3.endpoint && !storageConfig.s3.publicBaseUrl) {
    throw new Error("S3_PUBLIC_BASE_URL is required when using a custom S3_ENDPOINT.");
  }
}
