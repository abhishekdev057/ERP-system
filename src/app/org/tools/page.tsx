import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import {
    CheckCircle2,
    LockKeyhole,
    Radio,
    ShieldCheck,
    Users,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TOOL_REGISTRY, normalizeToolIds } from "@/lib/tool-registry";
import UserAvatar from "@/components/ui/UserAvatar";
import { PageSection, PageShell } from "@/components/ui/PageShell";

export default async function OrgToolsPage() {
    const session = await getServerSession(authOptions);
    const orgId = session?.user?.organizationId;
    let org: { allowedTools: string[] } | null = null;
    let members: any[] = [];

    try {
        [org, members] = await Promise.all([
            prisma.organization.findUnique({ where: { id: orgId || undefined }, select: { allowedTools: true } }),
            prisma.user.findMany({
                where: { organizationId: orgId, role: { not: "SYSTEM_ADMIN" } },
                select: { id: true, name: true, username: true, email: true, image: true, allowedTools: true, role: true, designation: true, staffRole: true },
                orderBy: { createdAt: "asc" },
            }),
        ]);
    } catch (error) {
        console.warn("[org/tools] Database unreachable:", (error as Error).message);
        return (
            <PageShell>
                <PageSection tone="premium" padding="lg">
                    <div className="flex max-w-md flex-col items-start gap-4 py-8">
                        <span className="nx-context-icon"><Radio aria-hidden="true" /></span>
                        <div>
                            <h1 className="heading-xl">Access data unavailable</h1>
                            <p className="mt-3 text-sm leading-relaxed text-muted">The database could not be reached. Refresh this page in a moment.</p>
                        </div>
                    </div>
                </PageSection>
            </PageShell>
        );
    }

    const orgToolIds = normalizeToolIds(org?.allowedTools || []);
    const orgTools = TOOL_REGISTRY.filter((tool) => orgToolIds.includes(tool.id));
    const membersWithExplicitAccess = members.filter((member) => member.role === "MEMBER" && normalizeToolIds(member.allowedTools).length > 0).length;

    async function saveUserTools(formData: FormData) {
        "use server";
        const currentSession = await getServerSession(authOptions);
        const adminOrgId = currentSession?.user?.organizationId;
        const adminRole = currentSession?.user?.role;
        const userId = String(formData.get("userId") || "").trim();
        if ((adminRole !== "ORG_ADMIN" && adminRole !== "SYSTEM_ADMIN") || !adminOrgId || !userId) return;

        const target = await prisma.user.findUnique({ where: { id: userId }, select: { organizationId: true, role: true } });
        if (!target || target.organizationId !== adminOrgId || target.role !== "MEMBER") return;

        const organization = await prisma.organization.findUnique({ where: { id: adminOrgId }, select: { allowedTools: true } });
        const allowedByOrganization = normalizeToolIds(organization?.allowedTools || []);
        const selectedTools = normalizeToolIds(formData.getAll("tools"));
        await prisma.user.update({
            where: { id: userId },
            data: { allowedTools: selectedTools.filter((toolId) => allowedByOrganization.includes(toolId)) },
        });
        revalidatePath("/org/tools");
    }

    return (
        <div className="page-container page-container-wide nx-access-page">
            <header className="page-header">
                <div>
                    <h1>Access control</h1>
                    <p>Assign organization workspaces to members without mixing permissions into the day-to-day workspace screens.</p>
                </div>
            </header>

            <section className="nx-access-summary">
                <article>
                    <span><LockKeyhole aria-hidden="true" /></span>
                    <div><small>Organization workspaces</small><strong>{orgTools.length}</strong><p>Granted by system administration.</p></div>
                </article>
                <article>
                    <span><Users aria-hidden="true" /></span>
                    <div><small>Members</small><strong>{members.length}</strong><p>Admins and members in this workspace.</p></div>
                </article>
                <article>
                    <span><ShieldCheck aria-hidden="true" /></span>
                    <div><small>Explicit assignments</small><strong>{membersWithExplicitAccess}</strong><p>Members with direct workspace access.</p></div>
                </article>
            </section>

            <section className="surface nx-access-available">
                <header>
                    <div>
                        <h2>Available to the organization</h2>
                        <p>These are the only workspaces that can be assigned below.</p>
                    </div>
                </header>
                <div>
                    {orgTools.map((tool) => (
                        <span key={tool.id}><CheckCircle2 aria-hidden="true" /> {tool.id === "library" ? "Books" : tool.shortLabel}</span>
                    ))}
                    {orgTools.length === 0 ? <p>No workspaces have been granted by system administration.</p> : null}
                </div>
            </section>

            <section className="nx-member-access-list">
                <header>
                    <div>
                        <h2>Member assignments</h2>
                        <p>Organization admins always retain organization-level access. Member grants are explicit.</p>
                    </div>
                </header>

                {members.map((member) => {
                    const isAdmin = member.role === "ORG_ADMIN";
                    const assigned = isAdmin ? orgToolIds : normalizeToolIds(member.allowedTools).filter((toolId) => orgToolIds.includes(toolId));
                    return (
                        <article key={member.id} className="surface nx-member-access-row">
                            <div className="nx-member-access-identity">
                                <UserAvatar src={member.image} name={member.name} email={member.email} alt="Member" sizeClass="h-11 w-11" textClassName="text-sm" />
                                <span>
                                    <strong>{member.name || member.username || member.email || "Unnamed member"}</strong>
                                    <small>{isAdmin ? "Organization admin" : member.staffRole || member.designation || "Member"}</small>
                                </span>
                                <em>{assigned.length} workspace{assigned.length === 1 ? "" : "s"}</em>
                            </div>

                            {isAdmin ? (
                                <p className="nx-admin-access-note"><ShieldCheck aria-hidden="true" /> Organization admins use every workspace granted to the organization.</p>
                            ) : (
                                <form action={saveUserTools}>
                                    <input type="hidden" name="userId" value={member.id} />
                                    <div className="nx-access-options">
                                        {orgTools.map((tool) => (
                                            <label key={tool.id}>
                                                <input type="checkbox" name="tools" value={tool.id} defaultChecked={assigned.includes(tool.id)} />
                                                <span>
                                                    <strong>{tool.id === "library" ? "Books" : tool.shortLabel}</strong>
                                                    <small>{tool.description}</small>
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                    <footer><button type="submit" className="btn btn-primary">Save access</button></footer>
                                </form>
                            )}
                        </article>
                    );
                })}
            </section>
        </div>
    );
}
