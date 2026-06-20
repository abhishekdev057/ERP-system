import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import OrganizationProfileClient from "@/app/org/profile/client";
import { PageSection, PageShell } from "@/components/ui/PageShell";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function OrganizationProfilePage() {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    const organizationId = (session?.user as any)?.organizationId as string | undefined;

    if (role !== "ORG_ADMIN") {
        redirect("/");
    }

    if (!organizationId) {
        return (
            <PageShell>
                <EmptyState
                    title="No organization assigned"
                    description="This account is not linked to an organization. Contact your system admin."
                    size="lg"
                />
            </PageShell>
        );
    }

    const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
            id: true,
            name: true,
            logo: true,
            orgType: true,
            tagline: true,
            description: true,
            location: true,
            website: true,
            contactEmail: true,
            contactPhone: true,
            primaryContactName: true,
            audienceSummary: true,
            boards: true,
            classLevels: true,
            subjects: true,
            languages: true,
            documentTypes: true,
            workflowNeeds: true,
            creativeNeeds: true,
            aiGoals: true,
            brandTone: true,
            notesForAI: true,
            _count: {
                select: {
                    users: true,
                    pdfDocuments: true,
                    books: true,
                },
            },
        },
    });

    if (!organization) {
        return (
            <PageShell>
                <EmptyState
                    title="Organization not found"
                    description="We could not locate your organization record. Try refreshing or contact support."
                    size="lg"
                />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <OrganizationProfileClient organization={organization} />
        </PageShell>
    );
}
