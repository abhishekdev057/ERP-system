"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import type { LucideIcon } from "lucide-react";
import {
    BookOpen,
    Building2,
    Bus,
    CalendarCheck2,
    CalendarDays,
    ChevronDown,
    ClipboardCheck,
    FileSearch,
    FileStack,
    FolderKanban,
    GraduationCap,
    Images,
    LayoutDashboard,
    LockKeyhole,
    LogOut,
    Menu,
    MessageSquare,
    Presentation,
    ScanLine,
    Search,
    Send,
    Sparkles,
    Users,
    Youtube,
    X,
} from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar";
import { getRoleHome } from "@/lib/access-control";

type NavItem = {
    id: string;
    href: string;
    label: string;
    icon: LucideIcon;
    permission?: string | string[];
};

type NavGroup = {
    id: string;
    label: string;
    icon: LucideIcon;
    children: NavItem[];
};

const systemGroups: NavGroup[] = [
    {
        id: "system-overview",
        label: "Overview",
        icon: LayoutDashboard,
        children: [
            { id: "platform-health", href: "/admin/dashboard", label: "Platform health", icon: LayoutDashboard },
            { id: "institutes", href: "/admin/workspaces", label: "Institutes", icon: Building2 },
            { id: "access-directory", href: "/admin/users", label: "Access directory", icon: Users },
        ],
    },
];

const organizationGroups: NavGroup[] = [
    {
        id: "org-overview",
        label: "Overview",
        icon: LayoutDashboard,
        children: [
            { id: "organization-summary", href: "/org", label: "Organization summary", icon: LayoutDashboard },
            { id: "organization-profile", href: "/org/profile", label: "Organization profile", icon: Building2 },
            { id: "members", href: "/org/members", label: "Members", icon: Users },
        ],
    },
    {
        id: "org-workspaces",
        label: "Workspaces",
        icon: FolderKanban,
        children: [
            { id: "all-workspaces", href: "/org/workspaces", label: "All workspaces", icon: FolderKanban },
            { id: "books", href: "/books", label: "Books", icon: BookOpen, permission: "library" },
            { id: "documents-media", href: "/org/assets", label: "Documents & media", icon: FileStack, permission: "documents-media" },
            { id: "extractor", href: "/content-studio/extractor", label: "Question extractor", icon: FileSearch, permission: "pdf-to-pdf" },
            { id: "slides", href: "/content-studio/slides", label: "Slides", icon: Presentation, permission: "slides" },
            { id: "media-studio", href: "/content-studio/media", label: "Media studio", icon: Sparkles, permission: "media-studio" },
            { id: "media-gallery", href: "/content-studio/media/gallery", label: "Media gallery", icon: Images, permission: "media-gallery" },
            { id: "media-scheduler", href: "/content-studio/media/scheduler", label: "Media scheduler", icon: CalendarDays, permission: "media-scheduler" },
            { id: "students", href: "/content-studio/students", label: "Students hub", icon: GraduationCap, permission: "students" },
            { id: "staff", href: "/content-studio/members", label: "Staff workspace", icon: Users, permission: "members" },
            { id: "youtube", href: "/content-studio/youtube", label: "YouTube", icon: Youtube, permission: "youtube" },
            { id: "youtube-comments", href: "/content-studio/youtube/comments", label: "YouTube comments", icon: MessageSquare, permission: "youtube-comments" },
            { id: "youtube-polls", href: "/content-studio/youtube/polls", label: "YouTube polls", icon: ClipboardCheck, permission: "youtube-polls" },
            { id: "whatsapp", href: "/content-studio/whatsapp", label: "WhatsApp", icon: MessageSquare, permission: "whatsapp" },
            { id: "telegram", href: "/content-studio/telegram", label: "Telegram", icon: Send, permission: "telegram" },
            { id: "instagram", href: "/content-studio/instagram", label: "Instagram", icon: Images, permission: "instagram" },
            { id: "facebook", href: "/content-studio/facebook", label: "Facebook", icon: MessageSquare, permission: "facebook" },
            { id: "x", href: "/content-studio/x", label: "X", icon: Send, permission: "x" },
            { id: "classes", href: "/operations/classes", label: "Classes & batches", icon: GraduationCap, permission: "classes" },
            { id: "attendance", href: "/operations/attendance", label: "Attendance", icon: CalendarCheck2, permission: "attendance" },
            { id: "timetable", href: "/operations/timetable", label: "Timetable", icon: CalendarDays, permission: "timetable" },
            { id: "transport", href: "/operations/transport", label: "Transport", icon: Bus, permission: "transport" },
            { id: "omr", href: "/operations/omr", label: "OMR evaluation", icon: ScanLine, permission: "omr-evaluation" },
            { id: "tasks", href: "/operations/tasks", label: "Tasks", icon: ClipboardCheck, permission: "task-followups" },
        ],
    },
];

const memberGroups: NavGroup[] = [
    {
        id: "member-workspace",
        label: "Workspace",
        icon: LayoutDashboard,
        children: [
            { id: "member-overview", href: "/member", label: "Overview", icon: LayoutDashboard },
            { id: "member-books", href: "/books", label: "Books", icon: BookOpen, permission: "library" },
            { id: "member-classes", href: "/operations/classes", label: "Classes", icon: GraduationCap, permission: "classes" },
            { id: "member-schedule", href: "/operations/timetable", label: "Schedule", icon: CalendarDays, permission: "timetable" },
            { id: "member-operations", href: "/operations", label: "Operations", icon: ClipboardCheck, permission: ["transport", "omr-evaluation", "task-followups", "attendance"] },
        ],
    },
];

const EMPTY_TOOL_IDS: string[] = [];

function itemIsActive(pathname: string, href: string) {
    if (href === "/org" || href === "/member") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
}

function hasPermission(item: NavItem, allowed: Set<string>) {
    if (!item.permission) return true;
    if (Array.isArray(item.permission)) return item.permission.some((permission) => allowed.has(permission));
    return allowed.has(item.permission);
}

function findActiveItem(pathname: string, groups: NavGroup[]) {
    return groups
        .flatMap((group) => group.children)
        .reduce<NavItem | undefined>((bestMatch, item) => {
            if (!itemIsActive(pathname, item.href)) return bestMatch;
            if (!bestMatch || item.href.length > bestMatch.href.length) return item;
            return bestMatch;
        }, undefined);
}

export default function AppNavbar() {
    const pathname = usePathname();
    const { data: session, status } = useSession();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
        "system-overview": true,
        "org-overview": true,
        "org-workspaces": true,
        "member-workspace": true,
    });
    const role = session?.user?.role;
    const allowedTools = session?.user?.allowedTools ?? EMPTY_TOOL_IDS;
    const allowedSet = useMemo(() => new Set(allowedTools), [allowedTools]);
    const hiddenRoute =
        pathname === "/" ||
        pathname.startsWith("/auth/") ||
        pathname.startsWith("/onboarding") ||
        pathname.startsWith("/whiteboard");

    const navGroups = useMemo(() => {
        const source = role === "SYSTEM_ADMIN"
            ? systemGroups
            : role === "ORG_ADMIN"
                ? organizationGroups
                : memberGroups;

        return source
            .map((group) => ({
                ...group,
                children: group.children.filter((item) => hasPermission(item, allowedSet)),
            }))
            .filter((group) => group.children.length > 0);
    }, [allowedSet, role]);

    const activeItem = findActiveItem(pathname, navGroups);
    const roleLabel = role === "SYSTEM_ADMIN"
        ? "System admin"
        : role === "ORG_ADMIN"
            ? "Organization admin"
            : session?.user?.designation
                ? session.user.designation.replaceAll("_", " ").toLowerCase()
                : "Member";
    const organizationName = session?.user?.organizationName || (role === "SYSTEM_ADMIN" ? "Nexora platform" : "Your organization");
    const activePageLabel = pathname === "/org/tools" ? "Access control" : activeItem?.label || "Workspace";

    useEffect(() => {
        setMobileOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!mobileOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [mobileOpen]);

    if (hiddenRoute || status !== "authenticated" || !session?.user) return null;

    const home = getRoleHome(role, session.user.onboardingDone !== false);
    const userName = session.user.name || session.user.email?.split("@")[0] || "Nexora user";

    const navigation = (
        <>
            <Link href={home} className="nx-brand" aria-label="Nexora home">
                <span className="nx-brand-mark">N</span>
                <span className="nx-brand-copy">
                    <strong>Nexora</strong>
                    <small>by Sigma Fusion</small>
                </span>
            </Link>

            <nav className="nx-sidebar-nav" aria-label="Primary navigation">
                {navGroups.map((group) => {
                    const GroupIcon = group.icon;
                    const expanded = expandedGroups[group.id] !== false;
                    const groupActive = group.children.some((item) => item.id === activeItem?.id);
                    return (
                        <section key={group.id} className={`nx-nav-group ${groupActive ? "has-active" : ""}`}>
                            <button
                                type="button"
                                className="nx-nav-group-trigger"
                                aria-expanded={expanded}
                                onClick={() => setExpandedGroups((current) => ({ ...current, [group.id]: !expanded }))}
                            >
                                <GroupIcon aria-hidden="true" />
                                <span>{group.label}</span>
                                <ChevronDown className={expanded ? "is-expanded" : ""} aria-hidden="true" />
                            </button>
                            {expanded ? (
                                <div className="nx-nav-children">
                                    {group.children.map((item) => {
                                        const Icon = item.icon;
                                        const active = activeItem?.id === item.id;
                                        return (
                                            <Link key={item.id} href={item.href} className={active ? "is-active" : ""}>
                                                <Icon aria-hidden="true" />
                                                <span>{item.label}</span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            ) : null}
                        </section>
                    );
                })}
            </nav>

            <div className="nx-sidebar-footer">
                {role === "ORG_ADMIN" ? (
                    <Link href="/org/tools" className={`nx-sidebar-utility ${pathname === "/org/tools" ? "is-active" : ""}`}>
                        <LockKeyhole aria-hidden="true" />
                        <span>Access control</span>
                    </Link>
                ) : null}
                <div className="nx-sidebar-user">
                    <Link href="/profile" className="nx-sidebar-profile" aria-label={`Open ${userName}'s profile`}>
                        <UserAvatar
                            src={session.user.image}
                            name={session.user.name}
                            email={session.user.email}
                            alt="Profile"
                            sizeClass="h-9 w-9"
                            textClassName="text-xs"
                        />
                        <span>
                            <strong>{userName}</strong>
                            <small className="capitalize">{roleLabel}</small>
                        </span>
                    </Link>
                    <button type="button" onClick={() => signOut({ callbackUrl: "/auth/signin" })} aria-label="Sign out">
                        <LogOut aria-hidden="true" />
                    </button>
                </div>
            </div>
        </>
    );

    return (
        <>
            <aside className="nx-sidebar">{navigation}</aside>

            <header className="nx-topbar">
                <button type="button" className="nx-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                    <Menu aria-hidden="true" />
                </button>
                <div className="nx-topbar-context">
                    <span className="nx-topbar-org-icon"><Building2 aria-hidden="true" /></span>
                    <span>
                        <strong>{organizationName}</strong>
                        <small>{activePageLabel}</small>
                    </span>
                </div>
                <button type="button" className="nx-global-search" onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}>
                    <Search aria-hidden="true" />
                    <span>{role === "SYSTEM_ADMIN" ? "Search institutes and platform records…" : "Search workspaces, books, and people…"}</span>
                    <kbd>⌘ K</kbd>
                </button>
            </header>

            {mobileOpen ? (
                <div className="nx-mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation">
                    <button type="button" className="nx-mobile-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
                    <aside className="nx-mobile-drawer">
                        <button type="button" className="nx-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                            <X aria-hidden="true" />
                        </button>
                        {navigation}
                    </aside>
                </div>
            ) : null}
        </>
    );
}
