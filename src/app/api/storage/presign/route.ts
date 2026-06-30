import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import {
  createStorageObjectKey,
  getObjectStorage,
  type StorageVisibility,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const ALLOWED_SCOPES = new Set([
  "avatars",
  "logos",
  "documents",
  "books",
  "media",
  "student-assets",
]);
const PUBLIC_SCOPES = new Set(["avatars", "logos", "media"]);
const MAX_DIRECT_UPLOAD_BYTES = 250 * 1024 * 1024;

function isAllowedContentType(scope: string, contentType: string) {
  if (scope === "avatars" || scope === "logos") {
    return ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(contentType);
  }
  if (scope === "books") return contentType === "application/pdf";
  if (scope === "media") return contentType.startsWith("image/") || contentType.startsWith("video/");
  return contentType === "application/pdf" || contentType.startsWith("image/");
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession();
    const body = await request.json();
    const scope = String(body.scope || "").trim().toLowerCase();
    const contentType = String(body.contentType || "application/octet-stream").trim().toLowerCase();
    const originalName = String(body.fileName || "upload.bin").trim();
    const sizeBytes = Number(body.sizeBytes || 0);
    const visibility: StorageVisibility = body.visibility === "public" ? "public" : "private";

    if (!ALLOWED_SCOPES.has(scope)) {
      return NextResponse.json({ error: "Unsupported storage scope" }, { status: 400 });
    }
    if (!isAllowedContentType(scope, contentType)) {
      return NextResponse.json({ error: "Unsupported file type for this storage scope" }, { status: 400 });
    }
    if (scope === "logos" && auth.role !== "ORG_ADMIN" && auth.role !== "SYSTEM_ADMIN") {
      return NextResponse.json({ error: "Only administrators can upload logos" }, { status: 403 });
    }
    if (visibility === "public" && !PUBLIC_SCOPES.has(scope)) {
      return NextResponse.json({ error: "This upload scope must remain private" }, { status: 400 });
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_DIRECT_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Upload size must be between 1 byte and 250 MB" }, { status: 400 });
    }

    const key = createStorageObjectKey({
      organizationId: auth.organizationId,
      userId: auth.userId,
      scope,
      contentType,
      originalName,
    });
    const upload = await getObjectStorage().createPresignedUpload({
      key,
      contentType,
      visibility,
      expiresInSeconds: 900,
      metadata: {
        "nexora-user-id": auth.userId,
        "nexora-organization-id": auth.organizationId || "system",
        "nexora-scope": scope,
      },
    });

    return NextResponse.json({
      ...upload,
      maxSizeBytes: MAX_DIRECT_UPLOAD_BYTES,
      note: upload.directUpload
        ? "Upload the file body directly with the returned PUT URL and headers."
        : "Local development uses existing proxy upload routes; direct uploads activate when OBJECT_STORAGE_PROVIDER=s3.",
    });
  } catch (error) {
    if (error instanceof NextResponse) throw error;
    console.error("Storage presign error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create upload URL" },
      { status: 500 },
    );
  }
}
