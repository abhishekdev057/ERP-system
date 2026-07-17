import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { BUILD_DATA_SOURCES } from "@/lib/build-studio";

export async function GET() {
    try {
        const auth = await requireBuildStudioAdmin();
        const flows = await prisma.syncFlow.findMany({
            where: { organizationId: auth.organizationId },
            orderBy: { updatedAt: "desc" },
            include: { connection: { select: { id: true, name: true, provider: true, status: true } }, project: { select: { id: true, name: true } } },
        });
        return NextResponse.json({ flows });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not load sync flows." }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireBuildStudioAdmin();
        const body = await request.json().catch(() => ({}));
        const name = String(body?.name || "").trim().slice(0, 100);
        const direction = body?.direction === "PUSH" ? "PUSH" : "PULL";
        const resource = String(body?.resource || "organization");
        const endpoint = String(body?.endpoint || "").trim().slice(0, 1000);
        if (!name || !body?.projectId || !body?.connectionId) return NextResponse.json({ error: "Name, project, and connection are required." }, { status: 400 });
        if (direction === "PUSH" && !BUILD_DATA_SOURCES.includes(resource as (typeof BUILD_DATA_SOURCES)[number])) return NextResponse.json({ error: "Choose a valid Nexora resource." }, { status: 400 });
        const [project, connection] = await Promise.all([
            prisma.buildProject.findFirst({ where: { id: String(body.projectId), organizationId: auth.organizationId } }),
            prisma.integrationConnection.findFirst({ where: { id: String(body.connectionId), organizationId: auth.organizationId, category: "DATA" } }),
        ]);
        if (!project || !connection) return NextResponse.json({ error: "Project or data connection not found." }, { status: 404 });
        const flow = await prisma.syncFlow.create({
            data: {
                organizationId: auth.organizationId,
                projectId: project.id,
                connectionId: connection.id,
                name,
                direction,
                resource,
                endpoint,
                method: direction === "PUSH" ? "POST" : "GET",
            },
            include: { connection: { select: { id: true, name: true, provider: true, status: true } }, project: { select: { id: true, name: true } } },
        });
        return NextResponse.json({ flow }, { status: 201 });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not create sync flow." }, { status: 500 });
    }
}
