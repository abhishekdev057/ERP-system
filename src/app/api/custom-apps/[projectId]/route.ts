import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";

export async function GET(_request: Request, { params }: { params: { projectId: string } }) {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) return NextResponse.json({ error: "Organization access required." }, { status: 403 });
        const project = await prisma.buildProject.findFirst({
            where: {
                id: params.projectId,
                organizationId: auth.organizationId,
                OR: [{ status: "PUBLISHED" }, { nativeRoute: { not: null } }],
            },
            select: { id: true, name: true, description: true, html: true, css: true, javascript: true, sourceFiles: true, dataSources: true, nativeRoute: true, updatedAt: true },
        });
        if (!project) return NextResponse.json({ error: "Published app not found." }, { status: 404 });
        return NextResponse.json({ project });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not open this app." }, { status: 500 });
    }
}
