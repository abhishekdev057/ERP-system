import "server-only";
import { readFile } from "fs/promises";
import { localStoredObjectPath } from "@/lib/resumable-uploads";
import { getObjectStorage, type StorageObjectRef } from "@/lib/storage";

export type OmrStoredSubmission = {
  storageProvider: string;
  storageBucket: string;
  storageKey: string;
  mimeType: string;
  sizeBytes?: number | null;
  createdAt: Date;
};

export function omrSubmissionStorageRef(submission: OmrStoredSubmission): StorageObjectRef {
  return {
    provider: submission.storageProvider === "s3" ? "s3" : "local",
    bucket: submission.storageBucket,
    key: submission.storageKey,
    contentType: submission.mimeType,
    visibility: "private",
    sizeBytes: submission.sizeBytes || undefined,
    createdAt: submission.createdAt.toISOString(),
  };
}

export async function readOmrSubmissionPdf(submission: OmrStoredSubmission) {
  if (submission.storageProvider !== "s3") {
    return readFile(localStoredObjectPath(submission.storageKey));
  }
  const url = await getObjectStorage().createPresignedDownload(
    omrSubmissionStorageRef(submission),
    300,
    { disposition: "inline", contentType: "application/pdf" },
  );
  if (!url) throw new Error("A temporary OMR PDF download could not be created.");
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not read the stored OMR PDF (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}
