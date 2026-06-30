export type StorageProvider = "local" | "s3";
export type StorageVisibility = "public" | "private";

export type StorageObjectRef = {
  provider: StorageProvider;
  bucket: string;
  key: string;
  contentType: string;
  visibility: StorageVisibility;
  sizeBytes?: number;
  publicUrl?: string;
  createdAt: string;
};

export type PutObjectInput = {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  visibility: StorageVisibility;
  metadata?: Record<string, string>;
};

export type PresignedUploadInput = {
  key: string;
  contentType: string;
  visibility: StorageVisibility;
  expiresInSeconds?: number;
  metadata?: Record<string, string>;
};

export type PresignedUpload = {
  provider: StorageProvider;
  directUpload: boolean;
  method: "PUT";
  uploadUrl: string | null;
  headers: Record<string, string>;
  expiresAt: string | null;
  object: StorageObjectRef;
};

export interface ObjectStorage {
  readonly provider: StorageProvider;
  putObject(input: PutObjectInput): Promise<StorageObjectRef>;
  deleteObject(ref: StorageObjectRef): Promise<void>;
  createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUpload>;
  createPresignedDownload(ref: StorageObjectRef, expiresInSeconds?: number): Promise<string | null>;
}
