import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";
import { BUILD_DATA_SOURCES, loadOrganizationResource, type BuildDataSource } from "@/lib/build-studio";

export async function GET(request: NextRequest, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) return NextResponse.json({ error: "Organization access required." }, { status: 403 });
        const project = await prisma.buildProject.findFirst({ where: { id: params.projectId, organizationId: auth.organizationId } });
        if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
        const resource = String(request.nextUrl.searchParams.get("resource") || "");
        if (resource === "synced") return NextResponse.json({ data: project.externalData || {} });
        if (!BUILD_DATA_SOURCES.includes(resource as BuildDataSource) || !project.dataSources.includes(resource)) {
            return NextResponse.json({ error: "This resource is not linked to the project." }, { status: 403 });
        }
        const data = await loadOrganizationResource(auth.organizationId, resource as BuildDataSource);
        return NextResponse.json({ data });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not load linked data." }, { status: 500 });
    }
}
