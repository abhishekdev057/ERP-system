import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { createRevision } from "@/lib/build-studio";
import { generateBuild } from "@/lib/build-studio-ai";
import { decryptConnectionConfig } from "@/lib/build-studio-vault";

export async function POST(request: NextRequest, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const body = await request.json().catch(() => ({}));
        const prompt = String(body?.prompt || "").trim().slice(0, 8000);
        if (!prompt) return NextResponse.json({ error: "Tell AI what to build or change." }, { status: 400 });
        const project = await prisma.buildProject.findFirst({ where: { id: params.projectId, organizationId: auth.organizationId } });
        if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

        let provider = "nexora-gemini";
        let config;
        const connectionId = typeof body?.connectionId === "string" ? body.connectionId : null;
        if (connectionId) {
            const connection = await prisma.integrationConnection.findFirst({ where: { id: connectionId, organizationId: auth.organizationId, category: "AI" } });
            if (!connection) return NextResponse.json({ error: "AI connection not found." }, { status: 404 });
            provider = connection.provider;
            config = decryptConnectionConfig(connection.encryptedConfig);
        }
        const organization = await prisma.organization.findUnique({
            where: { id: auth.organizationId },
            select: { name: true, orgType: true, tagline: true, description: true, location: true, boards: true, classLevels: true, subjects: true, brandTone: true, notesForAI: true },
        });
        const projectFlows = await prisma.syncFlow.findMany({
            where: { projectId: project.id },
            select: { name: true, direction: true, resource: true, enabled: true, connection: { select: { name: true, provider: true } } },
        });
        const hasSyncedData = Boolean(
            project.externalData &&
            typeof project.externalData === "object" &&
            !Array.isArray(project.externalData) &&
            Object.keys(project.externalData as Record<string, unknown>).length > 0,
        );
        const generated = await generateBuild({
            prompt,
            project,
            provider,
            config,
            organizationContext: JSON.stringify(organization || {}),
            syncFlows: projectFlows.map((flow) => ({
                name: flow.name,
                direction: flow.direction as "PULL" | "PUSH",
                resource: flow.resource,
                connectionName: flow.connection.name,
                connectionProvider: flow.connection.provider,
                enabled: flow.enabled,
            })),
            hasSyncedData,
        });
        const updated = await prisma.buildProject.update({
            where: { id: project.id },
            data: { html: generated.html, css: generated.css, javascript: generated.javascript, sourceFiles: generated.files, integrationRequirements: generated.integrationRequirements, lastPrompt: prompt, aiProvider: provider, aiModel: config?.model || null },
            include: { _count: { select: { revisions: true, syncFlows: true } } },
        });
        await createRevision(project.id, auth.userId, { ...generated, sourceFiles: generated.files, prompt, label: generated.summary });
        return NextResponse.json({
            project: updated,
            summary: generated.summary,
            integrationRequirements: generated.integrationRequirements,
            completedStages: ["Requirements checked", "Project files planned", `${generated.files.length} files generated`, "Sandbox preview validated", "Version saved"],
        });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[build-studio/generate]", error);
        return NextResponse.json({ error: error instanceof Error ? error.message : "AI could not update this build." }, { status: 500 });
    }
}
