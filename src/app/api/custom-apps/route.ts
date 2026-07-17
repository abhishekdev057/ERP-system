import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";

export async function GET() {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) return NextResponse.json({ apps: [] });
        const apps = await prisma.buildProject.findMany({
            where: { organizationId: auth.organizationId, status: "PUBLISHED" },
            orderBy: { updatedAt: "desc" },
            select: { id: true, name: true, description: true, projectType: true, updatedAt: true },
        });
        return NextResponse.json({ apps });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: "Could not load custom apps." }, { status: 500 });
    }
}
