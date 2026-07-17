import { NextResponse } from "next/server";
import { requireSession, type AuthedSession } from "@/lib/api-auth";

export async function requireBuildStudioAdmin(): Promise<AuthedSession & { organizationId: string }> {
    const auth = await requireSession();
    if (auth.role !== "ORG_ADMIN" || !auth.organizationId) {
        throw NextResponse.json({ error: "Only an organization admin can manage Build Studio." }, { status: 403 });
    }
    return auth as AuthedSession & { organizationId: string };
}
