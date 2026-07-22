import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  storageRefFromAsset,
  uploadReadWhere,
} from "@/lib/resumable-uploads";
import { getObjectStorage } from "@/lib/storage";
import { localPrivateFileResponse } from "@/lib/storage/local-file-response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: { uploadId: string } }) {
  try {
    const auth = await enforceToolAccess("documents-media");
    const asset = await prisma.storedAsset.findFirst({
      where: { ...uploadReadWhere(auth, params.uploadId), status: "COMPLETE" },
    });
    if (!asset) return NextResponse.json({ error: "File not found." }, { status: 404 });

    if (asset.storageProvider === "s3") {
      const downloadUrl = await getObjectStorage().createPresignedDownload(
        storageRefFromAsset(asset),
        900,
        {
          fileName: asset.fileName,
          contentType: asset.mimeType || "application/octet-stream",
          disposition: "attachment",
        },
      );
      if (!downloadUrl) throw new Error("A download URL could not be created.");
      return NextResponse.redirect(downloadUrl);
    }

    return localPrivateFileResponse({
      request,
      storageKey: asset.storageKey,
      fileName: asset.fileName,
      contentType: asset.mimeType || "application/octet-stream",
      disposition: "attachment",
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[asset-download] Failed to stream file:", error);
    return NextResponse.json({ error: "Could not download this file." }, { status: 500 });
  }
}
