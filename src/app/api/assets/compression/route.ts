import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  cancelVideoCompressionJob,
  compressionPresetOptions,
  createVideoCompressionJob,
  getVideoCompressionCapability,
  recoverAndScheduleVideoCompressionJobs,
  serializeVideoCompressionJob,
} from "@/lib/video-compression";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("documents-media");
    if (!auth.organizationId) {
      return NextResponse.json({ error: "An organization is required for video compression." }, { status: 400 });
    }
    await recoverAndScheduleVideoCompressionJobs(auth.organizationId);
    const sourceAssetId = String(request.nextUrl.searchParams.get("sourceAssetId") || "").trim();
    const [capability, jobs] = await Promise.all([
      getVideoCompressionCapability(),
      prisma.videoCompressionJob.findMany({
        where: {
          organizationId: auth.organizationId,
          ...(sourceAssetId ? { sourceAssetId } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: sourceAssetId ? 20 : 100,
      }),
    ]);
    return NextResponse.json({
      capability,
      presets: compressionPresetOptions(),
      jobs: jobs.map(serializeVideoCompressionJob),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("[video-compression] Failed to load jobs:", error);
    return NextResponse.json({ error: "Could not load video compression jobs." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("documents-media");
    const body = await request.json();
    const sourceAssetId = String(body.sourceAssetId || "").trim();
    if (!sourceAssetId) return NextResponse.json({ error: "Choose an uploaded video." }, { status: 400 });
    const result = await createVideoCompressionJob(auth, sourceAssetId, body.preset);
    return NextResponse.json({
      created: result.created,
      job: serializeVideoCompressionJob(result.job),
    }, { status: result.created ? 201 : 200 });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: (error as Error).message || "Could not start video compression." }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("documents-media");
    const body = await request.json();
    const jobId = String(body.jobId || "").trim();
    if (!jobId) return NextResponse.json({ error: "Compression job is required." }, { status: 400 });
    const job = await cancelVideoCompressionJob(auth, jobId);
    return NextResponse.json({ job: serializeVideoCompressionJob(job) });
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: (error as Error).message || "Could not cancel compression." }, { status: 400 });
  }
}
