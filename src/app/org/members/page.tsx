import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { WifiOff } from "lucide-react";
import { OrgMembersClient } from "./client";
import { PageShell, PageSection } from "@/components/ui/PageShell";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";
import { normalizeToolIds } from "@/lib/tool-registry";

export default async function OrgMembersPage() {
    const session = await getServerSession(authOptions);
    const orgId = (session?.user as any)?.organizationId;
    const role = (session?.user as any)?.role;
    const canManageMembers = role === "ORG_ADMIN" && Boolean(orgId);

    let org: any = null;
    let members: any[] = [];

    try {
        if (orgId) {
            [org, members] = await Promise.all([
                prisma.organization.findUnique({
                    where: { id: orgId },
                    select: { id: true, name: true, allowedTools: true }
                }),
                prisma.user.findMany({
                    where: { organizationId: orgId },
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true, name: true, email: true, username: true,
                        role: true, designation: true, image: true,
                        visiblePassword: true, allowedTools: true, createdAt: true,
                        salaryMonthly: true, dateOfJoining: true,
                    }
                }),
            ]);
        }
    } catch (err) {
        console.warn("[org/members] Database unreachable:", (err as Error).message ?? err);
        return (
            <PageShell>
                <PageSection tone="premium" padding="lg">
                    <div className="flex flex-col items-start gap-4 max-w-md py-8">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                            <WifiOff className="h-6 w-6 text-slate-500" />
                        </div>
                        <div>
                            <span className="eyebrow">Members</span>
                            <h1 className="heading-xl mt-3">Database unreachable</h1>
                            <p className="text-sm text-muted mt-3 leading-relaxed">
                                The server could not connect to the database right now. This is usually a temporary network issue. Please refresh the page in a moment.
                            </p>
                        </div>
                        <a href="/org/members" className="btn btn-secondary text-xs">Try again</a>
                    </div>
                </PageSection>
            </PageShell>
        );
    }

    const orgAllowedTools = normalizeToolIds(org?.allowedTools || []);

    async function addMemberByEmail(formData: FormData) {
        "use server";
        const s = await getServerSession(authOptions);
        const adminOrgId = (s?.user as any)?.organizationId;
        const actorRole = (s?.user as any)?.role;
        if (actorRole !== "ORG_ADMIN" || !adminOrgId) return;
        const name = formData.get("name") as string;
        const email = formData.get("email") as string;
        const designation = ((formData.get("designation") as string) || "").trim() || null;
        const salaryRaw = (formData.get("salaryMonthly") as string) || "";
        const salaryMonthly = Number.parseInt(salaryRaw, 10);
        const dateOfJoiningRaw = (formData.get("dateOfJoining") as string) || "";
        const parsedDateOfJoining = dateOfJoiningRaw ? new Date(dateOfJoiningRaw) : null;
        const dateOfJoining =
            parsedDateOfJoining && !Number.isNaN(parsedDateOfJoining.getTime())
                ? parsedDateOfJoining
                : null;
        const requestedTools = formData.getAll("tools").map((item) => String(item));
        const orgRecord = await prisma.organization.findUnique({
            where: { id: adminOrgId },
            select: { allowedTools: true },
        });
        const allowedByOrg = normalizeToolIds(orgRecord?.allowedTools || []);
        const validTools = normalizeToolIds(requestedTools).filter((tool) => allowedByOrg.includes(tool));
        if (!email) return;
        await prisma.user.create({
            data: {
                name,
                email,
                organizationId: adminOrgId,
                role: "MEMBER",
                designation,
                salaryMonthly: Number.isFinite(salaryMonthly) ? salaryMonthly : null,
                dateOfJoining,
                allowedTools: validTools,
                onboardingDone: false,
            }
        });
        revalidatePath("/org/members");
    }

    async function addMemberByCredentials(formData: FormData) {
        "use server";
        const s = await getServerSession(authOptions);
        const adminOrgId = (s?.user as any)?.organizationId;
        const actorRole = (s?.user as any)?.role;
        if (actorRole !== "ORG_ADMIN" || !adminOrgId) return;
        const name = formData.get("name") as string;
        const username = formData.get("username") as string;
        const rawPassword = formData.get("password") as string;
        const designation = ((formData.get("designation") as string) || "").trim() || null;
        const salaryRaw = (formData.get("salaryMonthly") as string) || "";
        const salaryMonthly = Number.parseInt(salaryRaw, 10);
        const dateOfJoiningRaw = (formData.get("dateOfJoining") as string) || "";
        const parsedDateOfJoining = dateOfJoiningRaw ? new Date(dateOfJoiningRaw) : null;
        const dateOfJoining =
            parsedDateOfJoining && !Number.isNaN(parsedDateOfJoining.getTime())
                ? parsedDateOfJoining
                : null;
        const requestedTools = formData.getAll("tools").map((item) => String(item));
        const orgRecord = await prisma.organization.findUnique({
            where: { id: adminOrgId },
            select: { allowedTools: true },
        });
        const allowedByOrg = normalizeToolIds(orgRecord?.allowedTools || []);
        const validTools = normalizeToolIds(requestedTools).filter((tool) => allowedByOrg.includes(tool));
        if (!username || !rawPassword) return;
        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        await prisma.user.create({
            data: {
                name, username, password: hashedPassword,
                visiblePassword: rawPassword,
                organizationId: adminOrgId,
                role: "MEMBER",
                designation,
                salaryMonthly: Number.isFinite(salaryMonthly) ? salaryMonthly : null,
                dateOfJoining,
                allowedTools: validTools,
                onboardingDone: false,
            }
        });
        revalidatePath("/org/members");
    }

    async function removeMember(formData: FormData) {
        "use server";
        const s = await getServerSession(authOptions);
        const adminOrgId = (s?.user as any)?.organizationId;
        const actorRole = (s?.user as any)?.role;
        const userId = formData.get("userId") as string;
        if (actorRole !== "ORG_ADMIN" || !userId || !adminOrgId) return;
        const target = await prisma.user.findUnique({ where: { id: userId } });
        if (!target || target.organizationId !== adminOrgId) return; // Security guard
        if (target.role === "ORG_ADMIN") return;
        await prisma.user.delete({ where: { id: userId } });
        revalidatePath("/org/members");
    }

    return (
        <PageShell>
            <OrgMembersClient
                orgName={org?.name || ""}
                members={members as any}
                orgAllowedTools={orgAllowedTools}
                canManageMembers={canManageMembers}
                addMemberByEmail={addMemberByEmail}
                addMemberByCredentials={addMemberByCredentials}
                removeMember={removeMember}
            />
            <WorkflowBridge
                title="Member management"
                links={[
                    { label: "Tool Access", href: "/org/tools", description: "Grant or revoke workspace tools" },
                    { label: "Org Overview", href: "/org", description: "Institute profile and stats" },
                    { label: "Staff Hub", href: "/content-studio/members", description: "Member workspace identities" },
                    { label: "Students Hub", href: "/content-studio/students", description: "Manage student pipeline" },
                ]}
            />
        </PageShell>
    );
}
