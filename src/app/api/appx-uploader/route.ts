import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import {
    getAppxDashboard,
    queueAppxVideos,
    runAppxUpload,
    saveAppxConnection,
    saveAppxMapping,
    refreshAppxSession,
    testAppxConnection,
    updateAppxJob,
    type AppxConnectionInput,
} from "@/lib/appx-uploader";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function appxAuth() {
    const auth = await enforceToolAccess(["appx-uploader", "media-studio"]);
    if (!auth.organizationId) throw NextResponse.json({ error: "APPX Uploader requires an organization workspace." }, { status: 400 });
    if (auth.role !== "ORG_ADMIN" && auth.role !== "SYSTEM_ADMIN") {
        throw NextResponse.json({ error: "Only an organization administrator can manage APPX credentials and uploads." }, { status: 403 });
    }
    return auth;
}

export async function GET() {
    try {
        const auth = await appxAuth();
        return NextResponse.json(await getAppxDashboard(auth));
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[appx-uploader/get]", error);
        return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load APPX Uploader." }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await appxAuth();
        const body = await request.json().catch(() => ({}));
        const action = String(body?.action || "");
        if (action === "save-connection") {
            const connection = await saveAppxConnection(auth.organizationId!, auth.userId, body.connection as AppxConnectionInput);
            return NextResponse.json({ connection: { id: connection.id, status: connection.status, maskedConfig: connection.maskedConfig } });
        }
        if (action === "test-connection") return NextResponse.json(await testAppxConnection(auth.organizationId!));
        if (action === "keep-alive") return NextResponse.json(await refreshAppxSession(auth.organizationId!));
        if (action === "queue") return NextResponse.json(await queueAppxVideos(auth, Array.isArray(body.assetKeys) ? body.assetKeys.map(String) : []));
        if (action === "update-job") return NextResponse.json({ job: await updateAppxJob(auth.organizationId!, String(body.jobId || ""), { title: body.title, subject: body.subject }) });
        if (action === "save-mapping") return NextResponse.json({ mapping: await saveAppxMapping(auth.organizationId!, { subject: body.subject, remoteCourseId: body.remoteCourseId, remoteSectionId: body.remoteSectionId }) });
        if (action === "upload") return NextResponse.json({ job: await runAppxUpload(auth, String(body.jobId || "")) });
        return NextResponse.json({ error: "Unknown APPX uploader action." }, { status: 400 });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[appx-uploader/post]", error);
        return NextResponse.json({ error: error instanceof Error ? error.message : "APPX action failed." }, { status: 500 });
    }
}
