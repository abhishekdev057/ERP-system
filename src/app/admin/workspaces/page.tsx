import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import {
    BookOpen,
    BrushCleaning,
    Building2,
    Bus,
    CalendarCheck,
    CheckSquare,
    ClipboardList,
    Cpu,
    GraduationCap,
    Headphones,
    MonitorPlay,
    PenSquare,
    Radio,
    ScanLine,
    Sparkles,
    Square,
    Stamp,
    UserPlus,
    UserRoundCog,
    Users,
    Video,
    WifiOff,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    CORE_ORG_DEFAULT_TOOL_IDS,
    TOOL_REGISTRY,
    normalizeToolIds,
} from "@/lib/tool-registry";
import { CopyButton, DeleteOrgButton } from "./client-actions";

const TOOL_ICONS: Record<string, LucideIcon> = {
    "pdf-to-pdf": Sparkles,
    slides: MonitorPlay,
    "documents-media": ClipboardList,
    library: BookOpen,
    classes: GraduationCap,
    "omr-evaluation": ScanLine,
    students: GraduationCap,
    members: Users,
    "media-studio": BrushCleaning,
    "media-gallery": BrushCleaning,
    "media-scheduler": CalendarCheck,
    watermark: Stamp,
    youtube: Video,
    "youtube-comments": Headphones,
    "youtube-polls": ClipboardList,
    whatsapp: Radio,
    telegram: Radio,
    instagram: Radio,
    facebook: Radio,
    x: Radio,
    whiteboard: PenSquare,
    attendance: CalendarCheck,
    transport: Bus,
    "teacher-app": UserRoundCog,
    "school-app": Users,
    "streaming-recording": Video,
    "smart-board-app": MonitorPlay,
    "call-analysis": Headphones,
    "task-followups": ClipboardList,
    timetable: CalendarCheck,
    "blackbox-omr-scanner": ScanLine,
    "physical-ai-robotics": Cpu,
};

const CATEGORY_LABELS: Record<string, string> = {
    academic: "Academic Core",
    creative: "Creative & Publishing",
    operations: "Operations",
    communication: "Communication",
    attendance: "Attendance",
    devices: "Apps, Devices & Physical AI",
};

const TOOL_TONES: Record<string, string> = {
    live: "bg-emerald-50 text-emerald-700 border-emerald-200",
    beta: "bg-marigold-50 text-marigold-700 border-marigold-200",
    planned: "bg-slate-100 text-slate-600 border-slate-200",
};

const ECOSYSTEM_TOOLS = TOOL_REGISTRY.map((tool) => ({
    ...tool,
    icon: TOOL_ICONS[tool.id] || Radio,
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
                <header className="page-header mb-8 items-start">
                    <div>
                        <span className="eyebrow flex items-center gap-2 text-marigold-600">
                            <Building2 className="h-4 w-4" /> System Admin
                        </span>
                        <h1 className="heading-xl mt-3">Institute Command Center</h1>
                    </div>
                </header>
                <div className="flex flex-col items-start gap-4 surface surface-premium rounded-[28px] p-8 max-w-md">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                        <WifiOff className="h-6 w-6 text-slate-500" />
                    </div>
                    <div>
                        <p className="text-base font-bold text-slate-900">Database unreachable</p>
                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                            The server could not connect to the database right now. This is usually a temporary network issue. Please refresh the page in a moment.
                        </p>
                    </div>
                    <a href="/admin/workspaces" className="btn btn-secondary text-xs">Try again</a>
                </div>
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
    const totalMembers = organizations.reduce((sum, org) => sum + org.users.length, 0);
    const totalGrantedTools = organizations.reduce(
        (sum, org) => sum + normalizeToolIds(org.allowedTools).length,
        0
    );

    return (
        <div className="page-container page-container-wide">
            <header className="page-header mb-8 items-start">
                <div className="max-w-4xl">
                    <span className="eyebrow flex items-center gap-2 text-marigold-600">
                        <Building2 className="h-4 w-4" /> System Admin
                    </span>
                    <h1 className="heading-xl mt-3">Institute Command Center</h1>
                    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                        Create institutes, bootstrap the first workspace admin, and control the ecosystem modules
                        available to each organization before their admins assign member-level access.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <span className="tool-chip">Institutes: {organizations.length}</span>
                        <span className="tool-chip">Users: {totalMembers}</span>
                        <span className="tool-chip">Module grants: {totalGrantedTools}</span>
                    </div>
                </div>
            </header>

            <section className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_420px]">
                <div className="surface surface-premium rounded-[28px] p-6">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h2 className="text-xl font-bold text-slate-950">Create institute</h2>
                            <p className="mt-1 text-sm leading-6 text-slate-600">
                                The institute gets a 6-digit login ID. Add a first workspace admin now, or create users later.
                            </p>
                        </div>
                        <span className="rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-marigold-700">
                            Invite-ready
                        </span>
                    </div>

                    <form action={createOrganization} className="mt-6 space-y-6">
                        <div className="grid gap-4 md:grid-cols-2">
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Institute name</span>
                                <input name="name" required placeholder="Sigma Institute Jaipur" className="input h-11" />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Institute type</span>
                                <select name="orgType" className="input h-11">
                                    <option value="Coaching">Coaching</option>
                                    <option value="School">School</option>
                                    <option value="College">College</option>
                                    <option value="University">University</option>
                                    <option value="Independent Educator">Independent Educator</option>
                                </select>
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Location</span>
                                <input name="location" placeholder="Jaipur, Rajasthan" className="input h-11" />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Primary contact</span>
                                <input name="primaryContactName" placeholder="Director / owner name" className="input h-11" />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Contact email</span>
                                <input name="contactEmail" type="email" placeholder="admin@institute.com" className="input h-11" />
                            </label>
                            <label className="space-y-1.5">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Contact phone</span>
                                <input name="contactPhone" placeholder="+91 ..." className="input h-11" />
                            </label>
                        </div>

                        <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
                            <div className="flex items-center gap-2">
                                <UserPlus className="h-4 w-4 text-marigold-600" />
                                <h3 className="text-sm font-bold text-slate-950">Optional first workspace admin</h3>
                            </div>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                                Email creates a Google-login invite. Username + password creates institute-ID credentials.
                            </p>
                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                                <input name="adminName" placeholder="Admin full name" className="input h-11" />
                                <input name="adminEmail" type="email" placeholder="Admin Google email" className="input h-11" />
                                <input name="adminUsername" placeholder="Credential username" className="input h-11 font-mono" />
                                <input name="adminPassword" placeholder="Credential password" className="input h-11 font-mono" />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <h3 className="text-sm font-bold text-slate-950">Workspace permissions</h3>
                                <p className="mt-1 text-xs leading-5 text-slate-500">
                                    Every workspace is granted independently. Organization admins can only assign members from this exact set.
                                </p>
                            </div>
                            <div className="grid gap-4 lg:grid-cols-2">
                                {Object.entries(toolGroups).map(([category, tools]) => (
                                    <div key={category} className="rounded-[24px] border border-slate-200 bg-white/85 p-4">
                                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                                            {CATEGORY_LABELS[category] || category}
                                        </p>
                                        <div className="mt-3 grid gap-2">
                                            {tools.map((tool) => {
                                                const Icon = tool.icon;
                                                const defaultChecked = CORE_ORG_DEFAULT_TOOL_IDS.includes(tool.id);
                                                return (
                                                    <label key={tool.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-marigold-200 hover:bg-marigold-50/40">
                                                        <input
                                                            type="checkbox"
                                                            name="tools"
                                                            value={tool.id}
                                                            defaultChecked={defaultChecked}
                                                            className="mt-1 h-4 w-4 rounded border-slate-300 text-marigold-600 focus:ring-marigold-500"
                                                        />
                                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-slate-700 ring-1 ring-slate-200">
                                                            <Icon className="h-4 w-4" />
                                                        </span>
                                                        <span className="min-w-0">
                                                            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                                                                {tool.shortLabel}
                                                                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${TOOL_TONES[tool.status]}`}>
                                                                    {tool.status}
                                                                </span>
                                                            </span>
                                                            <span className="mt-1 block text-xs leading-5 text-slate-500">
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
                        </div>

                        <div className="flex justify-end">
                            <button type="submit" className="btn btn-primary">
                                Create institute and apply blueprint
                            </button>
                        </div>
                    </form>
                </div>

                <aside className="space-y-4">
                    <div className="surface rounded-[28px] p-5">
                        <h2 className="text-base font-bold text-slate-950">Access model</h2>
                        <div className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
                            <p><strong className="text-slate-900">System Admin</strong> grants each workspace independently to institutes.</p>
                            <p><strong className="text-slate-900">Organization Admin</strong> assigns only those granted workspaces to members.</p>
                            <p><strong className="text-slate-900">Members</strong> get no automatic tools; they only use explicit grants.</p>
                            <p><strong className="text-slate-900">Virtual apps/hardware</strong> are modeled as access-controlled modules now, APIs later.</p>
                        </div>
                    </div>

                    <div className="surface rounded-[28px] p-5">
                        <h2 className="text-base font-bold text-slate-950">Ecosystem lanes</h2>
                        <div className="mt-4 grid gap-3">
                            {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                                const count = toolGroups[key]?.length || 0;
                                return (
                                    <div key={key} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                                        <span className="text-sm font-semibold text-slate-700">{label}</span>
                                        <span className="tool-chip">{count}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </aside>
            </section>

            <section className="mt-8">
                {organizations.length === 0 ? (
                    <div className="surface rounded-[28px] py-20 text-center text-slate-400">
                        <Building2 className="mx-auto mb-4 h-12 w-12 opacity-30" />
                        <p className="font-medium">No institutes yet.</p>
                        <p className="mt-1 text-sm">Create your first institute above.</p>
                    </div>
                ) : (
                    <div className="grid gap-5 xl:grid-cols-2">
                        {organizations.map((org) => {
                            const orgTools = normalizeToolIds(org.allowedTools);
                            const admins = org.users.filter((user: any) => user.role === "ORG_ADMIN");
                            const members = org.users.filter((user: any) => user.role === "MEMBER");

                            return (
                                <article key={org.id} className="surface surface-premium overflow-hidden rounded-[28px]">
                                    <div className="border-b border-slate-100 p-6">
                                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                            <div>
                                                <h3 className="text-xl font-bold text-slate-950">{org.name}</h3>
                                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-600">
                                                        ID: {org.id}
                                                    </span>
                                                    <CopyButton text={org.id} />
                                                    {org.orgType ? <span className="tool-chip">{org.orgType}</span> : null}
                                                    {org.location ? <span className="tool-chip">{org.location}</span> : null}
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-right sm:min-w-[180px]">
                                                <span className="tool-chip justify-center">{org._count.pdfDocuments} PDFs</span>
                                                <span className="tool-chip justify-center">{org._count.students} Students</span>
                                                <span className="tool-chip justify-center">{org._count.books} Books</span>
                                                <span className="tool-chip justify-center">{org._count.generatedMedia} Media</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid gap-5 p-6 lg:grid-cols-[1fr_1.1fr]">
                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                                                People
                                            </p>
                                            <div className="mt-3 space-y-2">
                                                {org.users.slice(0, 5).map((user: any) => (
                                                    <div key={user.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-bold text-slate-800">{user.name || user.username || user.email || "Unnamed"}</p>
                                                            <p className="truncate text-xs text-slate-500">{user.email || user.username || "No login ID"}</p>
                                                        </div>
                                                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${user.role === "ORG_ADMIN" ? "bg-marigold-100 text-marigold-700" : "bg-slate-100 text-slate-600"}`}>
                                                            {user.role === "ORG_ADMIN" ? "Admin" : "Member"}
                                                        </span>
                                                    </div>
                                                ))}
                                                {org.users.length === 0 ? (
                                                    <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                                                        No users provisioned yet.
                                                    </div>
                                                ) : null}
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <span className="tool-chip">Admins: {admins.length}</span>
                                                <span className="tool-chip">Members: {members.length}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                                                Institute-level modules
                                            </p>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {ECOSYSTEM_TOOLS.map((tool) => {
                                                    const hasAccess = orgTools.includes(tool.id);
                                                    return (
                                                        <form action={toggleToolAccess} key={tool.id} className="inline-block">
                                                            <input type="hidden" name="orgId" value={org.id} />
                                                            <input type="hidden" name="tool" value={tool.id} />
                                                            {orgTools.map((entry) => (
                                                                <input key={entry} type="hidden" name="currentTools" value={entry} />
                                                            ))}
                                                            <button
                                                                type="submit"
                                                                title={hasAccess ? `Revoke ${tool.label}` : `Grant ${tool.label}`}
                                                                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${hasAccess
                                                                    ? "border-slate-950 bg-slate-950 text-white"
                                                                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-400"
                                                                    }`}
                                                            >
                                                                {hasAccess ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                                                                {tool.shortLabel}
                                                            </button>
                                                        </form>
                                                    );
                                                })}
                                            </div>
                                            <p className="mt-3 text-xs leading-5 text-slate-500">
                                                Revoking a module here also removes it from member-level grants.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-6 py-3">
                                        <span className="text-xs text-slate-400">
                                            Created {new Date(org.createdAt).toLocaleDateString("en-IN")}
                                        </span>
                                        <form action={deleteOrganization}>
                                            <input type="hidden" name="orgId" value={org.id} />
                                            <DeleteOrgButton orgName={org.name} />
                                        </form>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
