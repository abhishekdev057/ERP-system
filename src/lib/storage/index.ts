import "server-only";
import { storageConfig } from "@/lib/storage/config";
import { LocalObjectStorage } from "@/lib/storage/local-storage";
import { S3ObjectStorage } from "@/lib/storage/s3-storage";
import type { ObjectStorage, StorageObjectRef } from "@/lib/storage/types";

export * from "@/lib/storage/keys";
export * from "@/lib/storage/types";

let storage: ObjectStorage | null = null;

export function getObjectStorage(): ObjectStorage {
  if (!storage) {
    storage = storageConfig.provider === "s3"
      ? new S3ObjectStorage()
      : new LocalObjectStorage();
  }
  return storage;
}

export function requirePublicObjectUrl(ref: StorageObjectRef): string {
  if (!ref.publicUrl) {
    throw new Error(
      "Public object URL is unavailable. Configure S3_PUBLIC_BASE_URL for S3-compatible storage.",
    );
  }
  return ref.publicUrl;
}
