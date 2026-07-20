import { createHash, createHmac } from "crypto";
import {
  assertS3StorageConfigured,
  getStorageBucket,
  storageConfig,
} from "@/lib/storage/config";
import { normalizeObjectKey } from "@/lib/storage/keys";
import type {
  ObjectStorage,
  MultipartUpload,
  MultipartUploadPart,
  PresignedDownloadOptions,
  PresignedUpload,
  PresignedUploadInput,
  PutObjectInput,
  StorageObjectRef,
} from "@/lib/storage/types";

const SERVICE = "s3";
const ALGORITHM = "AWS4-HMAC-SHA256";
const EMPTY_SHA256 = createHash("sha256").update("").digest("hex");

function sha256(value: string | Buffer | Uint8Array) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}

function signingKey(secret: string, date: string, region: string) {
  const dateKey = hmac(`AWS4${secret}`, date);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, SERVICE);
  return hmac(serviceKey, "aws4_request");
}

function encode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeKey(key: string) {
  return normalizeObjectKey(key).split("/").map(encode).join("/");
}

function amzTimestamp(date = new Date()) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

function canonicalQuery(params: URLSearchParams) {
  return Array.from(params.entries())
    .sort(([leftKey, leftValue], [rightKey, rightValue]) =>
      leftKey.localeCompare(rightKey) || leftValue.localeCompare(rightValue),
    )
    .map(([key, value]) => `${encode(key)}=${encode(value)}`)
    .join("&");
}

function normalizeHeaders(headers: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(headers)
      .map(([key, value]) => [key.trim().toLowerCase(), value.trim().replace(/\s+/g, " ")])
      .sort(([left], [right]) => left.localeCompare(right)),
  );
}

function canonicalHeaderBlock(headers: Record<string, string>) {
  const normalized = normalizeHeaders(headers);
  return {
    canonical: Object.entries(normalized).map(([key, value]) => `${key}:${value}\n`).join(""),
    signed: Object.keys(normalized).join(";"),
    normalized,
  };
}

function objectUrl(bucket: string, key: string) {
  const encodedKey = encodeKey(key);
  if (storageConfig.s3.endpoint) {
    const endpoint = new URL(storageConfig.s3.endpoint);
    const usePathStyle = storageConfig.s3.forcePathStyle;
    if (usePathStyle) {
      endpoint.pathname = `${endpoint.pathname.replace(/\/$/, "")}/${encode(bucket)}/${encodedKey}`;
    } else {
      endpoint.hostname = `${bucket}.${endpoint.hostname}`;
      endpoint.pathname = `${endpoint.pathname.replace(/\/$/, "")}/${encodedKey}`;
    }
    return endpoint;
  }

  return new URL(`https://${bucket}.s3.${storageConfig.s3.region}.amazonaws.com/${encodedKey}`);
}

function publicObjectUrl(key: string): string | undefined {
  if (storageConfig.s3.publicBaseUrl) {
    return `${storageConfig.s3.publicBaseUrl}/${encodeKey(key)}`;
  }
  if (!storageConfig.s3.endpoint && storageConfig.s3.region !== "auto") {
    return objectUrl(storageConfig.s3.publicBucket, key).toString();
  }
  return undefined;
}

function credentialScope(dateStamp: string) {
  return `${dateStamp}/${storageConfig.s3.region}/${SERVICE}/aws4_request`;
}

function authorizationHeader(input: {
  method: string;
  url: URL;
  headers: Record<string, string>;
  payloadHash: string;
  timestamp: string;
}) {
  const dateStamp = input.timestamp.slice(0, 8);
  const headerBlock = canonicalHeaderBlock(input.headers);
  const canonicalRequest = [
    input.method,
    input.url.pathname,
    canonicalQuery(input.url.searchParams),
    headerBlock.canonical,
    headerBlock.signed,
    input.payloadHash,
  ].join("\n");
  const scope = credentialScope(dateStamp);
  const stringToSign = [ALGORITHM, input.timestamp, scope, sha256(canonicalRequest)].join("\n");
  const signature = createHmac(
    "sha256",
    signingKey(storageConfig.s3.secretAccessKey, dateStamp, storageConfig.s3.region),
  ).update(stringToSign).digest("hex");

  return `${ALGORITHM} Credential=${storageConfig.s3.accessKeyId}/${scope}, SignedHeaders=${headerBlock.signed}, Signature=${signature}`;
}

async function signedRequest(input: {
  method: "PUT" | "DELETE" | "POST";
  bucket: string;
  key: string;
  body?: Buffer | Uint8Array;
  contentType?: string;
  metadata?: Record<string, string>;
  query?: Record<string, string>;
}) {
  const url = objectUrl(input.bucket, input.key);
  for (const [key, value] of Object.entries(input.query || {})) {
    url.searchParams.set(key, value);
  }
  const timestamp = amzTimestamp();
  const payloadHash = input.body ? sha256(input.body) : EMPTY_SHA256;
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": timestamp,
  };
  if (input.contentType) headers["content-type"] = input.contentType;
  if (storageConfig.s3.sessionToken) headers["x-amz-security-token"] = storageConfig.s3.sessionToken;
  for (const [key, value] of Object.entries(input.metadata || {})) {
    headers[`x-amz-meta-${key.toLowerCase()}`] = value;
  }
  headers.authorization = authorizationHeader({
    method: input.method,
    url,
    headers,
    payloadHash,
    timestamp,
  });

  const requestHeaders = { ...headers };
  delete requestHeaders.host;
  const response = await fetch(url, {
    method: input.method,
    headers: requestHeaders,
    body: input.body ? new Uint8Array(input.body) : undefined,
  });
  if (!response.ok) {
    const details = (await response.text()).slice(0, 600);
    throw new Error(`S3 ${input.method} failed (${response.status}): ${details || response.statusText}`);
  }
  return response;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function createPresignedUrl(input: {
  method: "GET" | "PUT";
  bucket: string;
  key: string;
  expiresInSeconds: number;
  headers?: Record<string, string>;
  query?: Record<string, string>;
}) {
  const url = objectUrl(input.bucket, input.key);
  for (const [key, value] of Object.entries(input.query || {})) {
    url.searchParams.set(key, value);
  }
  const timestamp = amzTimestamp();
  const dateStamp = timestamp.slice(0, 8);
  const scope = credentialScope(dateStamp);
  const headers: Record<string, string> = { host: url.host, ...input.headers };
  const headerBlock = canonicalHeaderBlock(headers);

  url.searchParams.set("X-Amz-Algorithm", ALGORITHM);
  url.searchParams.set("X-Amz-Credential", `${storageConfig.s3.accessKeyId}/${scope}`);
  url.searchParams.set("X-Amz-Date", timestamp);
  url.searchParams.set("X-Amz-Expires", String(input.expiresInSeconds));
  url.searchParams.set("X-Amz-SignedHeaders", headerBlock.signed);
  if (storageConfig.s3.sessionToken) {
    url.searchParams.set("X-Amz-Security-Token", storageConfig.s3.sessionToken);
  }

  const canonicalRequest = [
    input.method,
    url.pathname,
    canonicalQuery(url.searchParams),
    headerBlock.canonical,
    headerBlock.signed,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [ALGORITHM, timestamp, scope, sha256(canonicalRequest)].join("\n");
  const signature = createHmac(
    "sha256",
    signingKey(storageConfig.s3.secretAccessKey, dateStamp, storageConfig.s3.region),
  ).update(stringToSign).digest("hex");
  url.searchParams.set("X-Amz-Signature", signature);
  return url.toString();
}

export class S3ObjectStorage implements ObjectStorage {
  readonly provider = "s3" as const;

  constructor() {
    assertS3StorageConfigured();
  }

  async putObject(input: PutObjectInput): Promise<StorageObjectRef> {
    const key = normalizeObjectKey(input.key);
    const bucket = getStorageBucket(input.visibility);
    await signedRequest({
      method: "PUT",
      bucket,
      key,
      body: input.body,
      contentType: input.contentType,
      metadata: input.metadata,
    });

    return {
      provider: this.provider,
      bucket,
      key,
      contentType: input.contentType,
      visibility: input.visibility,
      sizeBytes: input.body.byteLength,
      publicUrl: input.visibility === "public" ? publicObjectUrl(key) : undefined,
      createdAt: new Date().toISOString(),
    };
  }

  async deleteObject(ref: StorageObjectRef): Promise<void> {
    await signedRequest({
      method: "DELETE",
      bucket: ref.bucket || getStorageBucket(ref.visibility),
      key: normalizeObjectKey(ref.key),
    });
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUpload> {
    const key = normalizeObjectKey(input.key);
    const bucket = getStorageBucket(input.visibility);
    const expiresInSeconds = Math.min(Math.max(input.expiresInSeconds || 900, 60), 3600);
    const uploadHeaders = {
      "content-type": input.contentType,
      ...Object.fromEntries(
        Object.entries(input.metadata || {}).map(([key, value]) => [
          `x-amz-meta-${key.toLowerCase()}`,
          value,
        ]),
      ),
    };

    return {
      provider: this.provider,
      directUpload: true,
      method: "PUT",
      uploadUrl: createPresignedUrl({
        method: "PUT",
        bucket,
        key,
        expiresInSeconds,
        headers: uploadHeaders,
      }),
      headers: uploadHeaders,
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
      object: {
        provider: this.provider,
        bucket,
        key,
        contentType: input.contentType,
        visibility: input.visibility,
        publicUrl: input.visibility === "public" ? publicObjectUrl(key) : undefined,
        createdAt: new Date().toISOString(),
      },
    };
  }

  async createMultipartUpload(input: PresignedUploadInput): Promise<MultipartUpload> {
    const key = normalizeObjectKey(input.key);
    const bucket = getStorageBucket(input.visibility);
    const response = await signedRequest({
      method: "POST",
      bucket,
      key,
      contentType: input.contentType,
      metadata: input.metadata,
      query: { uploads: "" },
    });
    const responseBody = await response.text();
    const uploadId = responseBody.match(/<UploadId>([^<]+)<\/UploadId>/)?.[1];
    if (!uploadId) {
      throw new Error("S3 multipart upload did not return an upload id.");
    }

    return {
      uploadId,
      object: {
        provider: this.provider,
        bucket,
        key,
        contentType: input.contentType,
        visibility: input.visibility,
        publicUrl: input.visibility === "public" ? publicObjectUrl(key) : undefined,
        createdAt: new Date().toISOString(),
      },
    };
  }

  async uploadMultipartPart(input: {
    object: StorageObjectRef;
    uploadId: string;
    partNumber: number;
    body: Buffer | Uint8Array;
  }): Promise<MultipartUploadPart> {
    const response = await signedRequest({
      method: "PUT",
      bucket: input.object.bucket,
      key: input.object.key,
      body: input.body,
      query: {
        partNumber: String(input.partNumber),
        uploadId: input.uploadId,
      },
    });
    const etag = response.headers.get("etag");
    if (!etag) throw new Error("S3 upload part did not return an ETag.");
    return { partNumber: input.partNumber, etag, sizeBytes: input.body.byteLength };
  }

  async completeMultipartUpload(input: {
    object: StorageObjectRef;
    uploadId: string;
    parts: MultipartUploadPart[];
  }): Promise<StorageObjectRef> {
    const orderedParts = [...input.parts].sort((left, right) => left.partNumber - right.partNumber);
    const xml = `<CompleteMultipartUpload>${orderedParts.map((part) => (
      `<Part><PartNumber>${part.partNumber}</PartNumber><ETag>${escapeXml(part.etag)}</ETag></Part>`
    )).join("")}</CompleteMultipartUpload>`;
    await signedRequest({
      method: "POST",
      bucket: input.object.bucket,
      key: input.object.key,
      body: Buffer.from(xml),
      contentType: "application/xml",
      query: { uploadId: input.uploadId },
    });
    return {
      ...input.object,
      sizeBytes: orderedParts.reduce((total, part) => total + part.sizeBytes, 0),
    };
  }

  async abortMultipartUpload(input: {
    object: StorageObjectRef;
    uploadId: string;
  }): Promise<void> {
    await signedRequest({
      method: "DELETE",
      bucket: input.object.bucket,
      key: input.object.key,
      query: { uploadId: input.uploadId },
    });
  }

  async createPresignedDownload(
    ref: StorageObjectRef,
    expiresInSeconds = 900,
    options?: PresignedDownloadOptions,
  ): Promise<string> {
    if (ref.visibility === "public" && ref.publicUrl && !options?.fileName) return ref.publicUrl;
    const disposition = options?.disposition || "attachment";
    const query: Record<string, string> = {};
    if (options?.fileName) {
      query["response-content-disposition"] = `${disposition}; filename*=UTF-8''${encodeURIComponent(options.fileName)}`;
    }
    if (options?.contentType) {
      query["response-content-type"] = options.contentType;
    }
    return createPresignedUrl({
      method: "GET",
      bucket: ref.bucket || getStorageBucket(ref.visibility),
      key: normalizeObjectKey(ref.key),
      expiresInSeconds: Math.min(Math.max(expiresInSeconds, 60), 3600),
      query,
    });
  }
}
