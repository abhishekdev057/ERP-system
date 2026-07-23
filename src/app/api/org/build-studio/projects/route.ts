import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { createStarterProject, normalizeDataSources } from "@/lib/build-studio";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const auth = await requireBuildStudioAdmin();
        const projects = await prisma.buildProject.findMany({
            where: { organizationId: auth.organizationId },
            orderBy: { updatedAt: "desc" },
            include: { _count: { select: { revisions: true, syncFlows: true } } },
        });
        return NextResponse.json({ projects });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[build-studio/projects] GET", error);
        return NextResponse.json({ error: "Could not load projects." }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireBuildStudioAdmin();
        const body = await request.json().catch(() => ({}));
        const name = String(body?.name || "").trim().slice(0, 100);
        const description = String(body?.description || "").trim().slice(0, 1000);
        if (!name) return NextResponse.json({ error: "Project name is required." }, { status: 400 });
        const starter = createStarterProject(name, description);
        const project = await prisma.buildProject.create({
            data: {
                organizationId: auth.organizationId,
                createdById: auth.userId,
                name,
                description: description || null,
                projectType: ["WEBSITE", "WEB_APP", "INTERNAL_TOOL"].includes(body?.projectType) ? body.projectType : "WEB_APP",
                projectSubtype: typeof body?.projectSubtype === "string" ? body.projectSubtype.trim().slice(0, 60) || null : null,
                dataSources: normalizeDataSources(body?.dataSources),
                ...starter,
                revisions: {
                    create: { createdById: auth.userId, version: 1, label: "Starter workspace", ...starter },
                },
            },
            include: { _count: { select: { revisions: true, syncFlows: true } } },
        });
        return NextResponse.json({ project }, { status: 201 });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[build-studio/projects] POST", error);
        return NextResponse.json({ error: "Could not create project." }, { status: 500 });
    }
}
