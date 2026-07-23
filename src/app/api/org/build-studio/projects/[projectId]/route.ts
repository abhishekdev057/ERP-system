import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { compileBuildSourceFiles, createRevision, getBuildSourceFiles, normalizeBuildSourceFiles, normalizeDataSources } from "@/lib/build-studio";

export async function GET(_request: NextRequest, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const project = await prisma.buildProject.findFirst({
            where: { id: params.projectId, organizationId: auth.organizationId },
            include: {
                revisions: { orderBy: { version: "desc" }, take: 20, select: { id: true, version: true, label: true, prompt: true, createdAt: true } },
                syncFlows: { orderBy: { updatedAt: "desc" }, include: { connection: { select: { id: true, name: true, provider: true, status: true } } } },
            },
        });
        if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
        return NextResponse.json({ project });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not load project." }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const existing = await prisma.buildProject.findFirst({ where: { id: params.projectId, organizationId: auth.organizationId } });
        if (!existing) return NextResponse.json({ error: "Project not found." }, { status: 404 });
        const body = await request.json().catch(() => ({}));
        const submittedFiles = body?.sourceFiles
            ? normalizeBuildSourceFiles(body.sourceFiles)
            : getBuildSourceFiles({
                ...existing,
                html: typeof body?.html === "string" ? body.html.slice(0, 250_000) : existing.html,
                css: typeof body?.css === "string" ? body.css.slice(0, 250_000) : existing.css,
                javascript: typeof body?.javascript === "string" ? body.javascript.slice(0, 250_000) : existing.javascript,
            });
        const compiled = compileBuildSourceFiles(submittedFiles);
        const { html, css, javascript } = compiled;
        const project = await prisma.buildProject.update({
            where: { id: existing.id },
            data: {
                ...(typeof body?.name === "string" ? { name: body.name.trim().slice(0, 100) || existing.name } : {}),
                ...(typeof body?.description === "string" ? { description: body.description.trim().slice(0, 1000) || null } : {}),
                ...(typeof body?.status === "string" && ["DRAFT", "PUBLISHED"].includes(body.status) ? { status: body.status, publishedAt: body.status === "PUBLISHED" ? new Date() : null } : {}),
                ...(Array.isArray(body?.dataSources) ? { dataSources: normalizeDataSources(body.dataSources) } : {}),
                ...(Array.isArray(body?.connectionIds) ? { connectionIds: body.connectionIds.filter((id: unknown): id is string => typeof id === "string").slice(0, 20) } : {}),
                html, css, javascript, sourceFiles: submittedFiles,
            },
            include: { _count: { select: { revisions: true, syncFlows: true } } },
        });
        if (body?.saveRevision !== false) {
            await createRevision(project.id, auth.userId, { html, css, javascript, sourceFiles: submittedFiles, label: String(body?.revisionLabel || "Manual save").slice(0, 120) });
        }
        return NextResponse.json({ project });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[build-studio/project] PATCH", error);
        return NextResponse.json({ error: "Could not save project." }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const result = await prisma.buildProject.deleteMany({ where: { id: params.projectId, organizationId: auth.organizationId } });
        if (!result.count) return NextResponse.json({ error: "Project not found." }, { status: 404 });
        return NextResponse.json({ ok: true });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not delete project." }, { status: 500 });
    }
}
