import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const DOMAIN_PATTERN = /^(?!https?:\/\/)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

export async function GET() {
    try {
        const auth = await requireSession();
        if (!auth.organizationId) {
            return NextResponse.json({ websiteDomain: null, websiteDomainStatus: null });
        }
        const org = await prisma.organization.findUnique({
            where: { id: auth.organizationId },
            select: { websiteDomain: true, websiteDomainStatus: true },
        });
        return NextResponse.json(org || { websiteDomain: null, websiteDomainStatus: null });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/org/website-domain] GET failed:", error);
        return NextResponse.json({ error: "Failed to load domain" }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest) {
    try {
        const auth = await requireSession();
        if (auth.role !== "ORG_ADMIN" || !auth.organizationId) {
            return NextResponse.json({ error: "Only an organization admin can set the website domain." }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const domain = String(body?.websiteDomain || "").trim().toLowerCase();

        if (!domain) {
            return NextResponse.json({ error: "Enter a domain." }, { status: 400 });
        }
        if (!DOMAIN_PATTERN.test(domain)) {
            return NextResponse.json({ error: "Enter a plain domain like myinstitute.com (no https:// or paths)." }, { status: 400 });
        }

        const updated = await prisma.organization.update({
            where: { id: auth.organizationId },
            data: { websiteDomain: domain, websiteDomainStatus: "pending" },
            select: { websiteDomain: true, websiteDomainStatus: true },
        });

        return NextResponse.json(updated);
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("[api/org/website-domain] PATCH failed:", error);
        return NextResponse.json({ error: "Failed to save domain" }, { status: 500 });
    }
}
