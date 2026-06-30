import Link from "next/link";
import { getServerSession } from "next-auth";
import type { LucideIcon } from "lucide-react";
import {
    ArrowRight,
    BookOpen,
    Bus,
    CalendarCheck2,
    CalendarDays,
    ClipboardCheck,
    FileSearch,
    FileStack,
    GraduationCap,
    ImageIcon,
    Images,
    MessageSquare,
    Presentation,
    ScanLine,
    Send,
    Sparkles,
    Youtube,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { normalizeToolIds } from "@/lib/tool-registry";

type WorkspaceDefinition = {
    id: string;
    label: string;
    description: string;
    href: string;
    permission: string | string[];
    icon: LucideIcon;
};

const WORKSPACE_LANES: Array<{
    id: string;
    label: string;
    description: string;
    icon: LucideIcon;
    items: WorkspaceDefinition[];
}> = [
    {
        id: "academic",
        label: "Academic",
        description: "Learning material, classes, attendance, and schedules.",
        icon: GraduationCap,
        items: [
            { id: "books", label: "Books", description: "Organize curriculum books, notes, and reference PDFs.", href: "/books", permission: "library", icon: BookOpen },
            { id: "extractor", label: "Question extractor", description: "Extract structured questions and diagrams from source PDFs.", href: "/content-studio/extractor", permission: "pdf-to-pdf", icon: FileSearch },
            { id: "slides", label: "Slides", description: "Build and export presentation-ready academic decks.", href: "/content-studio/slides", permission: "slides", icon: Presentation },
            { id: "classes", label: "Classes & batches", description: "Manage classes, rooms, teachers, and capacity.", href: "/operations/classes", permission: "classes", icon: GraduationCap },
            { id: "attendance", label: "Attendance", description: "Monitor registers, absences, and exceptions.", href: "/operations/attendance", permission: "attendance", icon: CalendarCheck2 },
            { id: "timetable", label: "Timetable", description: "Coordinate periods, rooms, and substitutions.", href: "/operations/timetable", permission: "timetable", icon: CalendarDays },
        ],
    },
    {
        id: "operations",
        label: "Operations",
        description: "Day-to-day institute administration and follow-through.",
        icon: ClipboardCheck,
        items: [
            { id: "transport", label: "Transport", description: "Manage routes, vehicles, stops, and riders.", href: "/operations/transport", permission: "transport", icon: Bus },
            { id: "omr", label: "OMR evaluation", description: "Evaluate answer sheets and publish results.", href: "/operations/omr", permission: "omr-evaluation", icon: ScanLine },
            { id: "tasks", label: "Tasks", description: "Assign, track, and close operational work.", href: "/operations/tasks", permission: "task-followups", icon: ClipboardCheck },
            { id: "students", label: "Students hub", description: "Manage student records, fees, assets, and conversations.", href: "/content-studio/students", permission: "students", icon: GraduationCap },
            { id: "members", label: "Staff workspace", description: "Manage staff identities, roles, and responsibilities.", href: "/content-studio/members", permission: "members", icon: ClipboardCheck },
        ],
    },
    {
        id: "create",
        label: "Create & publish",
        description: "Documents, media, and AI-assisted publishing workflows.",
        icon: Sparkles,
        items: [
            { id: "assets", label: "Documents & media", description: "Find uploads, generated files, and published assets.", href: "/org/assets", permission: "documents-media", icon: FileStack },
            { id: "media", label: "Media studio", description: "Generate images, audio, and video from creative briefs.", href: "/content-studio/media", permission: "media-studio", icon: ImageIcon },
            { id: "gallery", label: "Media gallery", description: "Review and reuse generated assets.", href: "/content-studio/media/gallery", permission: "media-gallery", icon: Images },
            { id: "scheduler", label: "Media scheduler", description: "Plan releases, channels, and owners.", href: "/content-studio/media/scheduler", permission: "media-scheduler", icon: CalendarDays },
            { id: "youtube", label: "YouTube", description: "Prepare and publish YouTube video content.", href: "/content-studio/youtube", permission: "youtube", icon: Youtube },
            { id: "youtube-comments", label: "YouTube comments", description: "Review and reply to channel conversations.", href: "/content-studio/youtube/comments", permission: "youtube-comments", icon: MessageSquare },
            { id: "youtube-polls", label: "YouTube polls", description: "Create and operate community polls.", href: "/content-studio/youtube/polls", permission: "youtube-polls", icon: ClipboardCheck },
            { id: "whatsapp", label: "WhatsApp", description: "Manage messages, campaigns, and publishing handoffs.", href: "/content-studio/whatsapp", permission: "whatsapp", icon: MessageSquare },
            { id: "telegram", label: "Telegram", description: "Manage channels, targets, and bot delivery.", href: "/content-studio/telegram", permission: "telegram", icon: Send },
            { id: "instagram", label: "Instagram", description: "Prepare visual posts, captions, and reels.", href: "/content-studio/instagram", permission: "instagram", icon: Images },
            { id: "facebook", label: "Facebook", description: "Prepare and publish organization updates.", href: "/content-studio/facebook", permission: "facebook", icon: MessageSquare },
            { id: "x", label: "X", description: "Draft and publish concise posts and threads.", href: "/content-studio/x", permission: "x", icon: Send },
        ],
    },
];

function canUseWorkspace(permission: string | string[], allowed: Set<string>) {
    return Array.isArray(permission)
        ? permission.some((entry) => allowed.has(entry))
        : allowed.has(permission);
}

export default async function OrganizationWorkspacesPage() {
    const session = await getServerSession(authOptions);
    const allowed = new Set(normalizeToolIds(session?.user?.allowedTools || []));
    const availableCount = WORKSPACE_LANES.flatMap((lane) => lane.items)
        .filter((workspace) => canUseWorkspace(workspace.permission, allowed)).length;

    return (
        <div className="page-container page-container-wide nx-workspaces-page">
            <header className="page-header">
                <div>
                    <h1>Workspaces</h1>
                    <p>Manage academic content, daily operations, and publishing from one organized place.</p>
                </div>
            </header>

            <div className="nx-workspace-hub">
                <section className="nx-workspace-lanes" aria-label="Organization workspaces">
                    {WORKSPACE_LANES.map((lane) => {
                        const LaneIcon = lane.icon;
                        return (
                            <div key={lane.id} className="nx-workspace-lane">
                                <header>
                                    <span><LaneIcon aria-hidden="true" /></span>
                                    <div>
                                        <h2>{lane.label}</h2>
                                        <p>{lane.description}</p>
                                    </div>
                                </header>

                                <div className="nx-workspace-rows">
                                    {lane.items.map((workspace) => {
                                        const Icon = workspace.icon;
                                        const enabled = canUseWorkspace(workspace.permission, allowed);
                                        return enabled ? (
                                            <Link key={workspace.id} href={workspace.href} className="nx-workspace-row">
                                                <span className="nx-workspace-row-icon"><Icon aria-hidden="true" /></span>
                                                <span className="nx-workspace-row-copy">
                                                    <strong>{workspace.label}</strong>
                                                    <small>{workspace.description}</small>
                                                </span>
                                                <span className="nx-workspace-state"><i /> Available</span>
                                                <ArrowRight aria-hidden="true" />
                                            </Link>
                                        ) : (
                                            <div key={workspace.id} className="nx-workspace-row is-disabled" aria-disabled="true">
                                                <span className="nx-workspace-row-icon"><Icon aria-hidden="true" /></span>
                                                <span className="nx-workspace-row-copy">
                                                    <strong>{workspace.label}</strong>
                                                    <small>{workspace.description}</small>
                                                </span>
                                                <span className="nx-workspace-state">Not assigned</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </section>

                <aside className="nx-workspace-context" aria-label="Workspace access summary">
                    <div>
                        <span className="nx-context-icon"><Sparkles aria-hidden="true" /></span>
                        <h2>Organization access</h2>
                        <p>{availableCount} workspaces are currently available to this organization.</p>
                    </div>
                    <div>
                        <span className="nx-context-icon"><ClipboardCheck aria-hidden="true" /></span>
                        <h2>Member assignment</h2>
                        <p>Access control remains separate, so launching work and assigning permissions never get mixed together.</p>
                    </div>
                    <div className="nx-workspace-note">
                        <strong>About workspaces</strong>
                        <p>Each workspace has one clear responsibility. The sidebar is the source of truth for navigation.</p>
                    </div>
                </aside>
            </div>
        </div>
    );
}
