import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "fs/promises";
import path from "path";
import { getStorageBucket, storageConfig } from "@/lib/storage/config";
import { normalizeObjectKey } from "@/lib/storage/keys";
import type {
  ObjectStorage,
  PresignedUpload,
  PresignedUploadInput,
  PutObjectInput,
  StorageObjectRef,
} from "@/lib/storage/types";

function rootFor(visibility: StorageObjectRef["visibility"]) {
  return visibility === "public"
    ? storageConfig.local.publicRoot
    : storageConfig.local.privateRoot;
}

function localPathFor(key: string, visibility: StorageObjectRef["visibility"]) {
  return path.join(rootFor(visibility), ...normalizeObjectKey(key).split("/"));
}

export class LocalObjectStorage implements ObjectStorage {
  readonly provider = "local" as const;

  async putObject(input: PutObjectInput): Promise<StorageObjectRef> {
    const key = normalizeObjectKey(input.key);
    const filePath = localPathFor(key, input.visibility);
    const temporaryPath = `${filePath}.uploading-${randomUUID()}`;
    await mkdir(path.dirname(filePath), { recursive: true });
    try {
      await writeFile(temporaryPath, input.body);
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }

    const publicUrl = input.visibility === "public"
      ? `${storageConfig.local.publicBaseUrl}/${key}`
      : undefined;

    return {
      provider: this.provider,
      bucket: getStorageBucket(input.visibility),
      key,
      contentType: input.contentType,
      visibility: input.visibility,
      sizeBytes: input.body.byteLength,
      publicUrl,
      createdAt: new Date().toISOString(),
    };
  }

  async deleteObject(ref: StorageObjectRef): Promise<void> {
    await rm(localPathFor(ref.key, ref.visibility), { force: true });
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUpload> {
    const key = normalizeObjectKey(input.key);
    return {
      provider: this.provider,
      directUpload: false,
      method: "PUT",
      uploadUrl: null,
      headers: { "content-type": input.contentType },
      expiresAt: null,
      object: {
        provider: this.provider,
        bucket: getStorageBucket(input.visibility),
        key,
        contentType: input.contentType,
        visibility: input.visibility,
        publicUrl: input.visibility === "public" ? `${storageConfig.local.publicBaseUrl}/${key}` : undefined,
        createdAt: new Date().toISOString(),
      },
    };
  }

  async createPresignedDownload(ref: StorageObjectRef): Promise<string | null> {
    return ref.visibility === "public"
      ? ref.publicUrl || `${storageConfig.local.publicBaseUrl}/${normalizeObjectKey(ref.key)}`
      : null;
  }
}
