import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import {
    ArrowRight,
    BookOpen,
    BrushCleaning,
    Bus,
    CalendarCheck,
    CheckCircle2,
    ClipboardList,
    Cpu,
    GraduationCap,
    Headphones,
    MonitorPlay,
    PenSquare,
    Radio,
    ScanLine,
    Sparkles,
    UserRoundCog,
    Users,
    Video,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TOOL_REGISTRY, normalizeToolIds } from "@/lib/tool-registry";
import UserAvatar from "@/components/ui/UserAvatar";
import { PageSection, PageShell, PageStack } from "@/components/ui/PageShell";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";

const TOOL_ICONS: Record<string, LucideIcon> = {
    "pdf-to-pdf": Sparkles,
    library: BookOpen,
    students: GraduationCap,
    members: Users,
    "media-studio": BrushCleaning,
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

const TOOL_TONES: Record<string, string> = {
    academic: "from-sky-50 via-white to-blue-50",
    creative: "from-indigo-50 via-white to-sky-50",
    operations: "from-emerald-50 via-white to-teal-50",
    communication: "from-violet-50 via-white to-indigo-50",
    attendance: "from-amber-50 via-white to-orange-50",
    devices: "from-slate-100 via-white to-cyan-50",
};

const ALL_TOOLS = TOOL_REGISTRY.map((tool) => ({
    ...tool,
    icon: TOOL_ICONS[tool.id] || Radio,
    tone: TOOL_TONES[tool.category] || "from-slate-100 via-white to-cyan-50",
}));

export default async function OrgToolsPage() {
    const session = await getServerSession(authOptions);
    const orgId = (session?.user as any)?.organizationId;

    const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: { allowedTools: true },
    });

    const members = await prisma.user.findMany({
        where: { organizationId: orgId, role: { not: "SYSTEM_ADMIN" } },
        select: {
            id: true,
            name: true,
            username: true,
            email: true,
            image: true,
            allowedTools: true,
            role: true,
            designation: true,
            staffRole: true,
        },
        orderBy: { createdAt: "asc" },
    });

    const orgTools = normalizeToolIds(org?.allowedTools || []);
    const enabledOrgTools = ALL_TOOLS.filter((tool) => orgTools.includes(tool.id));
    const explicitMemberAccessCount = members.filter(
        (member) => member.role === "MEMBER" && normalizeToolIds(member.allowedTools).length > 0
    ).length;

    async function saveUserTools(formData: FormData) {
        "use server";
        const s = await getServerSession(authOptions);
        const adminOrgId = (s?.user as any)?.organizationId;
        const adminRole = (s?.user as any)?.role;
        const userId = String(formData.get("userId") || "").trim();

        if ((adminRole !== "ORG_ADMIN" && adminRole !== "SYSTEM_ADMIN") || !adminOrgId || !userId) {
            return;
        }

        const target = await prisma.user.findUnique({
            where: { id: userId },
            select: { organizationId: true, role: true },
        });

        if (!target || target.organizationId !== adminOrgId || target.role !== "MEMBER") {
            return;
        }

        const orgRecord = await prisma.organization.findUnique({
            where: { id: adminOrgId },
            select: { allowedTools: true },
        });

        const allowedByOrg = normalizeToolIds(orgRecord?.allowedTools || []);
        const selectedTools = normalizeToolIds(formData.getAll("tools"));
        const validTools = selectedTools.filter((toolId) => allowedByOrg.includes(toolId));

        await prisma.user.update({
            where: { id: userId },
            data: { allowedTools: validTools },
        });

        revalidatePath("/org/tools");
    }

    return (
        <PageShell>
            <PageStack gap="lg">
                <PageSection tone="premium" padding="lg">
                    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_360px] xl:items-start">
                        <div>
                            <span className="eyebrow">Organization Governance</span>
                            <h1 className="heading-xl mt-3">Tool access control</h1>
                            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                                Platform admin grants module families to the institute. Workspace admins then assign
                                exact access to each member. Members do not inherit everything automatically anymore.
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                {enabledOrgTools.length > 0 ? (
                                    enabledOrgTools.slice(0, 10).map((tool) => (
                                        <span key={tool.id} className="pill pill-active">
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            {tool.shortLabel}
                                        </span>
                                    ))
                                ) : (
                                    <span className="pill">No tools granted yet</span>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                            <div className="dashboard-mini-card">
                                <span>Institute tools</span>
                                <strong>{enabledOrgTools.length}</strong>
                                <p>Product areas granted by system admin.</p>
                            </div>
                            <div className="dashboard-mini-card">
                                <span>Members</span>
                                <strong>{members.length}</strong>
                                <p>People whose module access can be governed here.</p>
                            </div>
                            <div className="dashboard-mini-card">
                                <span>Explicit grants</span>
                                <strong>{explicitMemberAccessCount}</strong>
                                <p>Members with direct module access assigned.</p>
                            </div>
                        </div>
                    </div>
                </PageSection>

                <section className="grid gap-4 xl:grid-cols-4">
                    {ALL_TOOLS.map((tool) => {
                        const Icon = tool.icon;
                        const enabled = orgTools.includes(tool.id);

                        return (
                            <article
                                key={tool.id}
                                className={`surface surface-premium p-5 ${enabled ? "" : "opacity-70"}`}
                            >
                                <div className={`rounded-[22px] border border-white/80 bg-gradient-to-br ${tool.tone} p-4 shadow-[0_18px_44px_-32px_rgba(15,23,42,0.2)]`}>
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/80 bg-white/85 text-slate-700">
                                            <Icon className="h-5 w-5" />
                                        </div>
                                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] ${enabled ? "bg-slate-950 text-white" : "bg-white/80 text-slate-500"}`}>
                                            {enabled ? "Enabled" : tool.status}
                                        </span>
                                    </div>
                                    <h2 className="mt-4 text-lg font-bold text-slate-950">{tool.label}</h2>
                                    <p className="mt-2 text-sm leading-6 text-slate-600">{tool.description}</p>
                                </div>
                            </article>
                        );
                    })}
                </section>

                {members.length === 0 ? (
                    <PageSection tone="premium" padding="lg" className="text-center text-slate-400">
                        No members in your organization yet.
                    </PageSection>
                ) : (
                    <PageStack gap="md">
                        {members.map((member) => {
                            const isAdmin = member.role === "ORG_ADMIN";
                            const memberTools = normalizeToolIds(member.allowedTools).filter((tool) =>
                                orgTools.includes(tool)
                            );
                            const effectiveTools = isAdmin ? orgTools : memberTools;

                            return (
                                <PageSection key={member.id} tone="premium" padding="lg">
                                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <UserAvatar
                                                src={member.image}
                                                name={member.name}
                                                email={member.email || member.username}
                                                sizeClass="h-10 w-10"
                                            />
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-semibold text-slate-900">
                                                        {member.name || "Unnamed"}
                                                    </p>
                                                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] ${isAdmin ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>
                                                        {isAdmin ? "Workspace Admin" : "Workspace Member"}
                                                    </span>
                                                    {member.designation ? (
                                                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 ring-1 ring-slate-200">
                                                            {member.designation}
                                                        </span>
                                                    ) : null}
                                                </div>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    {member.email || member.username}
                                                </p>
                                                <p className="mt-2 text-xs text-slate-500">
                                                    {isAdmin
                                                        ? "Workspace admins receive every institute-level module."
                                                        : memberTools.length === 0
                                                            ? "No member tools assigned yet."
                                                            : `${memberTools.length} explicit tool area(s) assigned.`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-3 lg:w-[340px]">
                                            <div className="rounded-2xl border border-slate-200 bg-white/85 p-3">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Access now</p>
                                                <p className="mt-2 text-lg font-bold text-slate-950">{effectiveTools.length}</p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-200 bg-white/85 p-3">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Mode</p>
                                                <p className="mt-2 text-sm font-bold text-slate-950">
                                                    {isAdmin ? "Admin" : "Explicit"}
                                                </p>
                                            </div>
                                            <div className="rounded-2xl border border-slate-200 bg-white/85 p-3">
                                                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Scope</p>
                                                <p className="mt-2 text-sm font-bold text-slate-950">
                                                    {isAdmin ? "Locked" : "Editable"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <form action={saveUserTools} className="mt-5">
                                        <input type="hidden" name="userId" value={member.id} />
                                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                            {ALL_TOOLS.filter((tool) => orgTools.includes(tool.id)).map((tool) => {
                                                const checked = isAdmin || effectiveTools.includes(tool.id);
                                                const Icon = tool.icon;

                                                return (
                                                    <label
                                                        key={tool.id}
                                                        className={`rounded-[22px] border p-4 transition ${checked
                                                            ? "border-slate-900 bg-slate-950 text-white"
                                                            : "border-slate-200 bg-white/90 text-slate-600 hover:border-slate-300"
                                                            } ${isAdmin ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            name="tools"
                                                            value={tool.id}
                                                            defaultChecked={checked}
                                                            disabled={isAdmin}
                                                            className="hidden"
                                                        />
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${checked ? "bg-white/12 text-white" : "bg-slate-100 text-slate-700"}`}>
                                                                <Icon className="h-4 w-4" />
                                                            </div>
                                                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] ${checked ? "bg-white/12 text-white" : "bg-slate-100 text-slate-500"}`}>
                                                                {checked ? "On" : "Off"}
                                                            </span>
                                                        </div>
                                                        <p className="mt-4 text-sm font-semibold">
                                                            {tool.shortLabel}
                                                        </p>
                                                        <p className={`mt-2 text-xs leading-5 ${checked ? "text-slate-200" : "text-slate-500"}`}>
                                                            {tool.description}
                                                        </p>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                                                <Users className="h-3.5 w-3.5" />
                                                {isAdmin
                                                    ? "Workspace admins are controlled by institute-level grants."
                                                    : effectiveTools.length === 0
                                                        ? "This member currently has no module access."
                                                        : "This member has explicit module access."}
                                            </div>
                                            <button
                                                type="submit"
                                                className="btn btn-primary text-xs"
                                                disabled={isAdmin}
                                            >
                                                Save for {member.name?.split(" ")[0] || member.username || "member"}
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </form>
                                </PageSection>
                            );
                        })}
                    </PageStack>
                )}
            </PageStack>

            <WorkflowBridge
                title="Org settings"
                links={[
                    { label: "Members", href: "/org/members", icon: Users, description: "Manage staff roles and accounts" },
                    { label: "Org Overview", href: "/org", icon: UserRoundCog, description: "Institute profile and KPIs" },
                    { label: "Content Studio", href: "/content-studio", icon: Sparkles, description: "Launch all studio workspaces" },
                    { label: "Students Hub", href: "/content-studio/students", icon: GraduationCap, description: "Manage student pipeline" },
                ]}
            />
        </PageShell>
    );
}
