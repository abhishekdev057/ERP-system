import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { ChevronDown, Radio } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TOOL_REGISTRY, normalizeToolIds } from "@/lib/tool-registry";
import { humanize } from "@/lib/utils";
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
                    <p>Choose which apps each person can open. Open a name, tick the apps, and save.</p>
                </div>
            </header>

            <section className="nx-member-access-list">
                <header>
                    <div>
                        <h2>Your team</h2>
                        <p>
                            {orgTools.length === 0
                                ? "No apps are switched on for your institute yet. Contact Nexora support to add them."
                                : `${orgTools.length} apps are available. ${membersWithExplicitAccess} of ${members.filter((member) => member.role === "MEMBER").length} members have at least one.`}
                        </p>
                    </div>
                </header>

                {members.map((member) => {
                    const isAdmin = member.role === "ORG_ADMIN";
                    const assigned = isAdmin ? orgToolIds : normalizeToolIds(member.allowedTools).filter((toolId) => orgToolIds.includes(toolId));
                    const name = member.name || member.username || member.email || "Unnamed member";
                    const appName = (tool: (typeof orgTools)[number]) => tool.id === "library" ? "Books" : tool.shortLabel;
                    const assignedNames = orgTools.filter((tool) => assigned.includes(tool.id)).map(appName);
                    const identity = (
                        <>
                            <UserAvatar src={member.image} name={member.name} email={member.email} alt="" sizeClass="h-11 w-11" textClassName="text-sm" />
                            <span className="min-w-0 flex-1">
                                <strong>{name}</strong>
                                <small>{isAdmin ? "Admin" : humanize(member.staffRole || member.designation) || "Member"}</small>
                            </span>
                            <em>
                                {isAdmin
                                    ? "Can open everything"
                                    : assignedNames.length === 0
                                        ? "No apps yet"
                                        : assignedNames.slice(0, 4).join(", ") + (assignedNames.length > 4 ? ` and ${assignedNames.length - 4} more` : "")}
                            </em>
                        </>
                    );

                    if (isAdmin) {
                        return <div key={member.id} className="surface nx-person-row"><div className="nx-person-summary">{identity}</div></div>;
                    }
                    return (
                        <details key={member.id} className="surface nx-person-row">
                            <summary className="nx-person-summary">
                                {identity}
                                <ChevronDown aria-hidden="true" />
                            </summary>
                            <form action={saveUserTools}>
                                <input type="hidden" name="userId" value={member.id} />
                                <div className="nx-access-options">
                                    {orgTools.map((tool) => (
                                        <label key={tool.id}>
                                            <input type="checkbox" name="tools" value={tool.id} defaultChecked={assigned.includes(tool.id)} />
                                            <span><strong>{appName(tool)}</strong></span>
                                        </label>
                                    ))}
                                </div>
                                <footer><button type="submit" className="btn btn-primary">Save access for {name.split(" ")[0]}</button></footer>
                            </form>
                        </details>
                    );
                })}
            </section>
        </div>
    );
}
