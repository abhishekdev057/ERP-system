import type { CSSProperties } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import {
    Building2,
    CalendarDays,
    Check,
    ChevronDown,
    Layers,
    Mail,
    Phone,
    Plus,
    Trash2,
    UserPlus,
    Users,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    CORE_ORG_DEFAULT_TOOL_IDS,
    TOOL_REGISTRY,
    normalizeToolIds,
} from "@/lib/tool-registry";
import { getAppIcon } from "@/components/apps/AppIcon";
import {
    AdminEmpty,
    AdminBanner,
    DatabaseUnavailable,
    Field,
    Meter,
    Pill,
    SectionLabel,
    adminInputClass,
    formatAdminDate,
    type AdminTone,
} from "@/components/admin/AdminUI";
import UserAvatar from "@/components/ui/UserAvatar";
import { OpenDetailsOnHash } from "@/components/admin/OpenOnHash";
import { InstituteGrid } from "./InstituteGrid";
import { ConfirmSubmitButton, CopyButton, SubmitButton } from "@/components/admin/AdminActions";

const CATEGORY_LABELS: Record<string, string> = {
    academic: "Academic Core",
    creative: "Creative & Publishing",
    operations: "Operations",
    communication: "Communication",
    attendance: "Attendance",
    devices: "Apps",
};

const TOOL_STATUS_TONES: Record<string, AdminTone> = {
    live: "ok",
    beta: "brand",
    planned: "neutral",
};

// How many tool icons an institute card shows before "+N more".
const GRANTED_PREVIEW_LIMIT = 13;

const TYPE_COLORS: Record<string, string> = {
    Coaching: "#17233F",
    School: "#2C5E3F",
    College: "#6C3D5F",
    University: "#7D2B22",
    "Independent Educator": "#16606A",
};

const ECOSYSTEM_TOOLS = TOOL_REGISTRY.map((tool) => ({
    ...tool,
    icon: getAppIcon(tool.id),
}));

function groupedTools() {
    return ECOSYSTEM_TOOLS.reduce<Record<string, typeof ECOSYSTEM_TOOLS>>((groups, tool) => {
        groups[tool.category] = groups[tool.category] || [];
        groups[tool.category].push(tool);
        return groups;
    }, {});
}

async function ensureSystemAdminAction() {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== "SYSTEM_ADMIN") {
        throw new Error("Only system admins can perform this action.");
    }
}

async function generateOrganizationId() {
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const id = Math.floor(100000 + Math.random() * 900000).toString();
        const existing = await prisma.organization.findUnique({
            where: { id },
            select: { id: true },
        });
        if (!existing) return id;
    }

    throw new Error("Could not generate a unique institute ID. Please retry.");
}

export default async function AdminWorkspacesPage() {
    const session = await getServerSession(authOptions);

    if (session?.user?.role !== "SYSTEM_ADMIN") {
        redirect("/");
    }

    let organizations: any[] = [];

    try {
        organizations = await prisma.organization.findMany({
            include: {
                users: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        username: true,
                        visiblePassword: true,
                        role: true,
                        designation: true,
                        allowedTools: true,
                    },
                    orderBy: { createdAt: "asc" },
                },
                _count: {
                    select: {
                        pdfDocuments: true,
                        books: true,
                        students: true,
                        generatedMedia: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });
    } catch (err) {
        console.warn("[admin/workspaces] Database unreachable:", (err as Error).message ?? err);
        return (
            <div className="page-container page-container-wide">
                <AdminBanner photo="university" title="Institutes" />
                <DatabaseUnavailable retryHref="/admin/workspaces" />
            </div>
        );
    }

    async function createOrganization(formData: FormData) {
        "use server";
        await ensureSystemAdminAction();

        const name = String(formData.get("name") || "").trim();
        if (!name) return;

        const allowedTools = normalizeToolIds(formData.getAll("tools"));
        const id = await generateOrganizationId();
        const orgType = String(formData.get("orgType") || "").trim() || undefined;
        const location = String(formData.get("location") || "").trim() || undefined;
        const contactEmail = String(formData.get("contactEmail") || "").trim().toLowerCase() || undefined;
        const contactPhone = String(formData.get("contactPhone") || "").trim() || undefined;
        const primaryContactName = String(formData.get("primaryContactName") || "").trim() || undefined;
        const adminName = String(formData.get("adminName") || "").trim();
        const adminEmail = String(formData.get("adminEmail") || "").trim().toLowerCase();
        const adminUsername = String(formData.get("adminUsername") || "").trim();
        const adminPassword = String(formData.get("adminPassword") || "").trim();
        const shouldCreateAdmin = Boolean(adminEmail || (adminUsername && adminPassword));

        await prisma.$transaction(async (tx) => {
            await tx.organization.create({
                data: {
                    id,
                    name,
                    orgType,
                    location,
                    contactEmail,
                    contactPhone,
                    primaryContactName,
                    allowedTools,
                },
            });

            if (!shouldCreateAdmin) return;

            const passwordHash = adminPassword
                ? await bcrypt.hash(adminPassword, 10)
                : undefined;

            await tx.user.create({
                data: {
                    role: "ORG_ADMIN",
                    name: adminName || primaryContactName || `${name} Admin`,
                    organizationId: id,
                    email: adminEmail || undefined,
                    username: adminUsername || undefined,
                    password: passwordHash,
                    visiblePassword: adminPassword || undefined,
                    designation: "ADMIN",
                    onboardingDone: false,
                },
            });
        });

        revalidatePath("/admin/workspaces");
        revalidatePath("/admin/users");
    }

    async function deleteOrganization(formData: FormData) {
        "use server";
        await ensureSystemAdminAction();

        const orgId = String(formData.get("orgId") || "").trim();
        if (!orgId) return;

        await prisma.organization.delete({ where: { id: orgId } });
        revalidatePath("/admin/workspaces");
    }

    async function toggleToolAccess(formData: FormData) {
        "use server";
        await ensureSystemAdminAction();

        const orgId = String(formData.get("orgId") || "").trim();
        const tool = String(formData.get("tool") || "").trim();
        const currentTools = normalizeToolIds(formData.getAll("currentTools"));
        if (!orgId || !tool) return;

        const nextTools = currentTools.includes(tool)
            ? currentTools.filter((entry) => entry !== tool)
            : normalizeToolIds([...currentTools, tool]);

        await prisma.organization.update({
            where: { id: orgId },
            data: { allowedTools: nextTools },
        });

        const members = await prisma.user.findMany({
            where: { organizationId: orgId, role: "MEMBER" },
            select: { id: true, allowedTools: true },
        });

        await Promise.all(
            members.map((member) =>
                prisma.user.update({
                    where: { id: member.id },
                    data: {
                        allowedTools: normalizeToolIds(member.allowedTools).filter((entry) =>
                            nextTools.includes(entry)
                        ),
                    },
                })
            )
        );

        revalidatePath("/admin/workspaces");
        revalidatePath("/org/tools");
    }

    const toolGroups = groupedTools();
    const toolGroupEntries = Object.entries(toolGroups);
    const totalMembers = organizations.reduce((sum, org) => sum + org.users.length, 0);
    const totalStudents = organizations.reduce((sum, org) => sum + org._count.students, 0);
    const defaultToolCount = CORE_ORG_DEFAULT_TOOL_IDS.length;

    return (
        <div className="page-container page-container-wide">
            <AdminBanner
                photo="university"
                title={<>The institutes <em>on Nexora</em></>}
                description="Add an institute, set up its first admin, and choose which tools it can use. Its admin can then share only those tools with staff."
                actions={<a href="#create-institute" className="adm-banner-btn"><Plus aria-hidden="true" /> New institute</a>}
                stats={[
                    { label: "Institutes", value: organizations.length.toLocaleString("en-IN") },
                    { label: "Students", value: totalStudents.toLocaleString("en-IN") },
                    { label: "Admins and staff", value: totalMembers.toLocaleString("en-IN") },
                    { label: "Tools in the catalog", value: ECOSYSTEM_TOOLS.length },
                ]}
            />
            <OpenDetailsOnHash id="create-institute" />

            <div className="flex flex-col gap-6">
                {/* ── Create institute ─────────────────────────────── */}
                <details id="create-institute" className="surface group scroll-mt-24 overflow-hidden" open={organizations.length === 0}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 transition hover:bg-parchment/50 sm:px-5 [&::-webkit-details-marker]:hidden">
                        <span className="flex min-w-0 items-center gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-marigold-500 text-white">
                                <Plus className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0">
                                <span className="block text-base font-bold leading-tight text-ink">Create an institute</span>
                                <span className="mt-0.5 block text-xs text-ink-soft">
                                    It gets a 6-digit login ID. You can add its first admin and pick its tools here too.
                                </span>
                            </span>
                        </span>
                        <ChevronDown className="h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>

                    <form action={createOrganization} className="space-y-6 border-t border-parchment-line px-4 py-5 sm:px-5">
                        <fieldset className="space-y-3">
                            <legend className="contents">
                                <SectionLabel>1. Institute details</SectionLabel>
                            </legend>
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                <Field label="Institute name" htmlFor="org-name">
                                    <input id="org-name" name="name" required placeholder="Vidya Classes Dadar" className={adminInputClass} />
                                </Field>
                                <Field label="Institute type" htmlFor="org-type">
                                    <select id="org-type" name="orgType" className={adminInputClass}>
                                        <option value="Coaching">Coaching</option>
                                        <option value="School">School</option>
                                        <option value="College">College</option>
                                        <option value="University">University</option>
                                        <option value="Independent Educator">Independent Educator</option>
                                    </select>
                                </Field>
                                <Field label="Location" htmlFor="org-location">
                                    <input id="org-location" name="location" placeholder="Dadar, Mumbai" className={adminInputClass} />
                                </Field>
                                <Field label="Primary contact" htmlFor="org-contact-name">
                                    <input id="org-contact-name" name="primaryContactName" placeholder="Director / owner name" className={adminInputClass} />
                                </Field>
                                <Field label="Contact email" htmlFor="org-contact-email">
                                    <input id="org-contact-email" name="contactEmail" type="email" placeholder="office@institute.com" className={adminInputClass} />
                                </Field>
                                <Field label="Contact phone" htmlFor="org-contact-phone">
                                    <input id="org-contact-phone" name="contactPhone" type="tel" placeholder="+91 …" className={adminInputClass} />
                                </Field>
                            </div>
                        </fieldset>

                        <fieldset className="space-y-3 rounded-xl border border-dashed border-parchment-line bg-parchment/50 p-4">
                            <legend className="contents">
                                <SectionLabel aside={<Pill>Optional</Pill>}>
                                    <span className="inline-flex items-center gap-1.5"><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> 2. First admin</span>
                                </SectionLabel>
                            </legend>
                            <p className="text-xs leading-5 text-ink-soft">
                                An email creates a Google-login invite. A username + password creates institute-ID credentials instead.
                            </p>
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                <Field label="Admin name" htmlFor="org-admin-name">
                                    <input id="org-admin-name" name="adminName" placeholder="Full name" className={adminInputClass} autoComplete="off" />
                                </Field>
                                <Field label="Google email" htmlFor="org-admin-email">
                                    <input id="org-admin-email" name="adminEmail" type="email" placeholder="admin@gmail.com" className={adminInputClass} autoComplete="off" />
                                </Field>
                                <Field label="Username" htmlFor="org-admin-username">
                                    <input id="org-admin-username" name="adminUsername" placeholder="admin_dadar" className={`${adminInputClass} font-mono`} autoComplete="off" />
                                </Field>
                                <Field label="Password" htmlFor="org-admin-password">
                                    <input id="org-admin-password" name="adminPassword" placeholder="Credential password" className={`${adminInputClass} font-mono`} autoComplete="off" />
                                </Field>
                            </div>
                        </fieldset>

                        <fieldset className="space-y-3">
                            <legend className="contents">
                                <SectionLabel aside={<span className="text-[13px] font-semibold text-ink-soft">{defaultToolCount} pre-selected</span>}>
                                    3. Tools it can use
                                </SectionLabel>
                            </legend>
                            <ol className="grid gap-2 text-xs leading-5 text-ink-soft sm:grid-cols-3">
                                <li className="rounded-lg border border-parchment-line bg-white px-3 py-2">
                                    <strong className="text-ink">System admin</strong> gives tools to the institute.
                                </li>
                                <li className="rounded-lg border border-parchment-line bg-white px-3 py-2">
                                    <strong className="text-ink">Org admin</strong> shares only those tools with members.
                                </li>
                                <li className="rounded-lg border border-parchment-line bg-white px-3 py-2">
                                    <strong className="text-ink">Members</strong> start with no tools until someone gives them.
                                </li>
                            </ol>
                            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                                {toolGroupEntries.map(([category, tools]) => (
                                    <div key={category} className="rounded-xl border border-parchment-line bg-parchment/40 p-3">
                                        <SectionLabel aside={<span className="text-[13px] font-semibold text-ink-soft">{tools.length}</span>}>
                                            {CATEGORY_LABELS[category] || category}
                                        </SectionLabel>
                                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-1">
                                            {tools.map((tool) => {
                                                const Icon = tool.icon;
                                                return (
                                                    <label
                                                        key={tool.id}
                                                        className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-parchment-line bg-white p-2.5 transition hover:border-marigold-300 has-[:checked]:border-marigold-400 has-[:checked]:bg-marigold-50/60"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            name="tools"
                                                            value={tool.id}
                                                            defaultChecked={CORE_ORG_DEFAULT_TOOL_IDS.includes(tool.id)}
                                                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-parchment-line accent-marigold-600"
                                                        />
                                                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                                                        <span className="min-w-0 flex-1">
                                                            <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                                                                {tool.shortLabel}
                                                                {tool.status !== "live" ? (
                                                                    <Pill tone={TOOL_STATUS_TONES[tool.status]} className="px-1.5 py-0.5 text-[11px] capitalize">
                                                                        {tool.status}
                                                                    </Pill>
                                                                ) : null}
                                                            </span>
                                                            <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-ink-soft">
                                                                {tool.description}
                                                            </span>
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </fieldset>

                        <div className="flex flex-col gap-2 border-t border-dashed border-parchment-line pt-4 sm:flex-row sm:items-center sm:justify-end">
                            <SubmitButton className="btn btn-primary" pendingLabel="Creating institute…">
                                <Building2 className="h-4 w-4" aria-hidden="true" /> Create institute
                            </SubmitButton>
                        </div>
                    </form>
                </details>

                {/* ── Institute list ───────────────────────────────── */}
                {organizations.length === 0 ? (
                    <AdminEmpty icon={Building2} title="No institutes yet" description="Create the first one above. It gets a login ID straight away." />
                ) : (
                    <InstituteGrid
                        items={organizations.map((org) => {
                            const orgTools = normalizeToolIds(org.allowedTools);
                            const admins = org.users.filter((user: any) => user.role === "ORG_ADMIN");
                            const members = org.users.filter((user: any) => user.role === "MEMBER");
                            const visibleUsers = org.users.slice(0, 3);
                            const hiddenUserCount = org.users.length - visibleUsers.length;
                            const grantedTools = ECOSYSTEM_TOOLS.filter((tool) => orgTools.includes(tool.id));
                            const place = [org.orgType, org.location].filter(Boolean).join(", ");

                            return {
                                id: org.id,
                                type: org.orgType || "",
                                search: [org.name, org.id, org.orgType, org.location, org.primaryContactName, org.contactEmail, org.contactPhone].filter(Boolean).join(" ").toLowerCase(),
                                card: (
                                    <article className="adm-inst" style={{ "--inst": TYPE_COLORS[org.orgType] || "#17233F" } as CSSProperties}>
                                        <header>
                                            <span className="adm-inst-mark" aria-hidden="true">
                                                {org.logo ? (
                                                    // eslint-disable-next-line @next/next/no-img-element -- user-uploaded asset from our own storage
                                                    <img src={org.logo} alt="" />
                                                ) : (org.name || "?").trim().charAt(0).toUpperCase()}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <h3 title={org.name}>{org.name}</h3>
                                                {place ? <p className="truncate">{place}</p> : null}
                                            </div>
                                            <span className="adm-inst-id">ID {org.id}<CopyButton text={org.id} label="Copy institute ID" /></span>
                                        </header>

                                        <dl>
                                            {[
                                                { label: "Students", value: org._count.students },
                                                { label: "PDFs", value: org._count.pdfDocuments },
                                                { label: "Books", value: org._count.books },
                                                { label: "Media", value: org._count.generatedMedia },
                                            ].map((item) => (
                                                <div key={item.label}>
                                                    <dt>{item.label}</dt>
                                                    <dd>{item.value.toLocaleString("en-IN")}</dd>
                                                </div>
                                            ))}
                                        </dl>

                                        <div className="grid flex-1 gap-x-8 gap-y-6 px-5 py-5 md:grid-cols-2 sm:px-[22px]">
                                            <div className="min-w-0">
                                                <h4 className="text-[15px] font-bold text-ink">
                                                    {admins.length} admin{admins.length === 1 ? "" : "s"}, {members.length} member{members.length === 1 ? "" : "s"}
                                                </h4>
                                                {org.users.length === 0 ? (
                                                    <p className="mt-2 text-sm text-ink-soft">Nobody can sign in yet. Add an admin from the Access directory.</p>
                                                ) : (
                                                    <ul className="mt-3 space-y-3">
                                                        {visibleUsers.map((user: any) => (
                                                            <li key={user.id} className="flex items-center gap-3">
                                                                <UserAvatar name={user.name} email={user.email || user.username} sizeClass="h-9 w-9" className="shrink-0" />
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-sm font-bold text-ink">{user.name || user.username || user.email || "Unnamed"}</p>
                                                                    <p className="truncate text-[13px] text-ink-soft">{user.role === "ORG_ADMIN" ? "Admin" : "Member"}, {user.email || user.username || "no login ID"}</p>
                                                                </div>
                                                            </li>
                                                        ))}
                                                        {hiddenUserCount > 0 ? (
                                                            <li><a href="/admin/users" className="text-sm font-bold text-marigold-700 hover:underline">{hiddenUserCount} more in the Access directory</a></li>
                                                        ) : null}
                                                    </ul>
                                                )}
                                            </div>

                                            <div className="min-w-0">
                                                <h4 className="mb-3 text-[15px] font-bold text-ink">{grantedTools.length} of {ECOSYSTEM_TOOLS.length} tools</h4>
                                                <Meter percent={(grantedTools.length / ECOSYSTEM_TOOLS.length) * 100} tone="brand" label={`Tools ${org.name} can use`} />
                                                {grantedTools.length > 0 ? (
                                                    <ul className="adm-mods">
                                                        {grantedTools.slice(0, GRANTED_PREVIEW_LIMIT).map((tool) => (
                                                            <li key={tool.id} title={tool.label}><tool.icon aria-hidden="true" /><span className="sr-only">{tool.label}</span></li>
                                                        ))}
                                                        {grantedTools.length > GRANTED_PREVIEW_LIMIT ? <li className="px-2">+{grantedTools.length - GRANTED_PREVIEW_LIMIT}</li> : null}
                                                    </ul>
                                                ) : (
                                                    <p className="mt-3 text-sm text-ink-soft">No tools yet, so nobody here can use anything.</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Manage modules */}
                                        <details className="group/modules border-t border-parchment-line">
                                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-ink transition hover:bg-parchment/50 sm:px-5 [&::-webkit-details-marker]:hidden">
                                                <span className="inline-flex items-center gap-2">
                                                    <Layers className="h-4 w-4 text-ink-soft" aria-hidden="true" /> Choose tools
                                                </span>
                                                <ChevronDown className="h-4 w-4 text-ink-soft transition-transform group-open/modules:rotate-180" aria-hidden="true" />
                                            </summary>
                                            <div className="space-y-4 bg-parchment/40 px-4 pb-4 pt-1 sm:px-5">
                                                <p className="text-[13px] leading-5 text-ink-soft">
                                                    Click a tool to give it or take it away. Taking it away also removes it from every member of this institute.
                                                </p>
                                                {toolGroupEntries.map(([category, tools]) => (
                                                    <div key={category}>
                                                        <p className="mb-2 text-[13px] font-bold text-ink">
                                                            {CATEGORY_LABELS[category] || category}
                                                        </p>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {tools.map((tool) => {
                                                                const hasAccess = orgTools.includes(tool.id);
                                                                const Icon = tool.icon;
                                                                return (
                                                                    <form action={toggleToolAccess} key={tool.id}>
                                                                        <input type="hidden" name="orgId" value={org.id} />
                                                                        <input type="hidden" name="tool" value={tool.id} />
                                                                        {orgTools.map((entry) => (
                                                                            <input key={entry} type="hidden" name="currentTools" value={entry} />
                                                                        ))}
                                                                        <SubmitButton
                                                                            title={hasAccess ? `Revoke ${tool.label}` : `Grant ${tool.label}`}
                                                                            aria-label={hasAccess ? `Revoke ${tool.label}` : `Grant ${tool.label}`}
                                                                            className={
                                                                                hasAccess
                                                                                    ? "h-9 rounded-lg border border-ink bg-ink px-3 text-[13px] font-bold text-white transition hover:bg-ink/85"
                                                                                    : "h-9 rounded-lg border border-parchment-line bg-white px-3 text-[13px] font-bold text-ink-soft transition hover:border-marigold-300 hover:text-ink"
                                                                            }
                                                                        >
                                                                            {hasAccess ? (
                                                                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                                                            ) : (
                                                                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                                                            )}
                                                                            {tool.shortLabel}
                                                                        </SubmitButton>
                                                                    </form>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </details>

                                        {/* Footer */}
                                        <footer className="flex flex-col gap-2 border-t border-parchment-line bg-parchment/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                                            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-soft">
                                                <span className="inline-flex items-center gap-1">
                                                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Created {formatAdminDate(org.createdAt)}
                                                </span>
                                                {org.primaryContactName ? (
                                                    <span className="inline-flex min-w-0 items-center gap-1">
                                                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                        <span className="truncate">{org.primaryContactName}</span>
                                                    </span>
                                                ) : null}
                                                {org.contactEmail ? (
                                                    <a href={`mailto:${org.contactEmail}`} className="inline-flex min-w-0 items-center gap-1 hover:text-ink">
                                                        <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                        <span className="truncate">{org.contactEmail}</span>
                                                    </a>
                                                ) : null}
                                                {org.contactPhone ? (
                                                    <a href={`tel:${org.contactPhone}`} className="inline-flex items-center gap-1 hover:text-ink">
                                                        <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {org.contactPhone}
                                                    </a>
                                                ) : null}
                                            </div>
                                            <form action={deleteOrganization} className="shrink-0 self-end sm:self-auto">
                                                <input type="hidden" name="orgId" value={org.id} />
                                                <ConfirmSubmitButton
                                                    title={`Delete ${org.name}?`}
                                                    description="This permanently deletes the institute and its content — documents, students, books and media. Its user accounts are kept but detached from any institute. This can't be undone."
                                                    confirmLabel="Delete institute"
                                                    className="h-8 rounded-lg px-2.5 text-xs font-bold text-seal-600 transition hover:bg-seal-50 hover:text-seal-700"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                                                </ConfirmSubmitButton>
                                            </form>
                                        </footer>
                                    </article>
                                ),
                            };
                        })}
                    />
                )}
            </div>
        </div>
    );
}
