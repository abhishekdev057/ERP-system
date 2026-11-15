import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { listOrgPeople } from "@/lib/org-people";

export const dynamic = "force-dynamic";

/**
 * GET /api/org/people
 * Staff of the caller's institute (admins + members) for teacher / assignee
 * pickers. Only names, designations and roles — no contact details.
 */
export async function GET() {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) {
            return NextResponse.json({ people: [] });
        }
        return NextResponse.json({ people: await listOrgPeople(auth.organizationId) });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[org/people] GET failed:", error);
        return NextResponse.json({ error: "Could not load staff." }, { status: 500 });
    }
}
