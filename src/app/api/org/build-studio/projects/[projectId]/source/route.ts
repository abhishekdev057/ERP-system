import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { readAssignedNativeSources } from "@/lib/build-studio-native-source";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireBuildStudioAdmin();
        const project = await prisma.buildProject.findFirst({
            where: { id: params.projectId, organizationId: auth.organizationId },
            select: { id: true, nativeRoute: true, nativeSourcePaths: true },
        });
        if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
        if (!project.nativeRoute || !project.nativeSourcePaths.length) {
            return NextResponse.json({ error: "This project does not have server-linked native source files." }, { status: 404 });
        }
        const files = await readAssignedNativeSources(project.nativeSourcePaths);
        return NextResponse.json({ nativeRoute: project.nativeRoute, files });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[build-studio/native-source]", error);
        return NextResponse.json({ error: error instanceof Error ? error.message : "Could not read native project source." }, { status: 500 });
    }
}
