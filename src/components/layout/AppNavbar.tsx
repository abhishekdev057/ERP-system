"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import type { LucideIcon } from "lucide-react";
import {
    Building2,
    Braces,
    ChevronDown,
    ClipboardCheck,
    FolderKanban,
    GraduationCap,
    Hammer,
    LayoutDashboard,
    LockKeyhole,
    Settings2,
    LogOut,
    Menu,
    Search,
    Sparkles,
    Users,
    X,
} from "lucide-react";
import { getAppIcon } from "@/components/apps/AppIcon";
import UserAvatar from "@/components/ui/UserAvatar";
import { getRoleHome } from "@/lib/access-control";
import { APP_LANES, getAppsByLane } from "@/lib/app-registry";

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

const LANE_ICONS: Record<(typeof APP_LANES)[number]["id"], LucideIcon> = {
    academic: GraduationCap,
    operations: ClipboardCheck,
    "create-publish": Sparkles,
};

const systemGroups: NavGroup[] = [
    {
        id: "system-overview",
        label: "System",
        icon: LayoutDashboard,
        children: [
            { id: "platform-health", href: "/admin/dashboard", label: "Platform health", icon: LayoutDashboard },
            { id: "institutes", href: "/admin/workspaces", label: "Institutes", icon: Building2 },
            { id: "app-requests", href: "/admin/app-requests", label: "App requests", icon: Hammer },
            { id: "access-directory", href: "/admin/users", label: "Access directory", icon: Users },
        ],
    },
];

// Sidebar navigation only lists apps that can actually be opened today.
// Planned/not-yet-built apps still appear in the Command Center catalog.
const appGroups: NavGroup[] = APP_LANES.map((lane) => ({
    id: `apps-${lane.id}`,
    label: lane.shortLabel,
    icon: LANE_ICONS[lane.id],
    children: getAppsByLane(lane.id)
        .filter((app): app is typeof app & { route: string } => Boolean(app.route))
        .map((app) => ({
            id: `app-${app.id}`,
            href: app.route,
            label: app.shortName,
            icon: getAppIcon(app.id),
            permission: app.permission,
        })),
}));

const organizationGroups: NavGroup[] = [
    {
        id: "org-overview",
        label: "Overview",
        icon: LayoutDashboard,
        children: [
            { id: "organization-profile", href: "/org/profile", label: "Institute profile", icon: Building2 },
            { id: "app-directory", href: "/org/workspaces", label: "Apps & Website", icon: FolderKanban },
            { id: "build-studio", href: "/org/build-studio", label: "Build Studio", icon: Braces },
            { id: "command-center", href: "/content-studio", label: "Command Center", icon: Sparkles },
        ],
    },
    ...appGroups,
];

const memberGroups: NavGroup[] = [
    {
        id: "member-overview",
        label: "Overview",
        icon: LayoutDashboard,
        children: [
            { id: "member-home", href: "/member", label: "My overview", icon: LayoutDashboard },
            { id: "member-command-center", href: "/content-studio", label: "Command Center", icon: Sparkles },
        ],
    },
    ...appGroups,
];

const EMPTY_TOOL_IDS: string[] = [];

function itemIsActive(pathname: string, href: string) {
    if (href === "/member" || href === "/content-studio") {
        return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
}

function hasPermission(item: NavItem, allowed: Set<string>) {
    if (!item.permission) return true;
    if (Array.isArray(item.permission)) {
        return item.permission.some((permission) => allowed.has(permission));
    }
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
        "member-overview": true,
        "apps-academic": true,
        "apps-operations": true,
        "apps-create-publish": true,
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
            ? "Institute admin"
            : session?.user?.designation
                ? session.user.designation.replaceAll("_", " ").toLowerCase()
                : "Member";
    const organizationName = session?.user?.organizationName ||
        (role === "SYSTEM_ADMIN" ? "Nexora platform" : "Your organization");
    // The institute's own logo (Organization.logo), shown as-is with no box
    // behind it; falls back to the generic icon if missing or broken.
    const organizationLogo = role === "SYSTEM_ADMIN" ? null : session?.user?.organizationLogo || null;
    const [logoFailed, setLogoFailed] = useState(false);
    useEffect(() => {
        setLogoFailed(false);
    }, [organizationLogo]);
    const showOrganizationLogo = Boolean(organizationLogo) && !logoFailed;
    const activePageLabel = pathname === "/org/tools"
        ? "Access control"
        : pathname === "/admin/settings"
        ? "Settings"
        : activeItem?.label || "Workspace";

    useEffect(() => {
        setMobileOpen(false);
        // Bring the current page's link into view when the list is long.
        document.querySelector<HTMLElement>(".nx-sidebar .nx-nav-children > a.is-active")
            ?.scrollIntoView({ block: "nearest" });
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

    const side = role === "SYSTEM_ADMIN" ? "admin" : undefined;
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
                {role === "SYSTEM_ADMIN" ? navGroups.flatMap((group) => group.children).map((item) => {
                    const Icon = item.icon;
                    const active = activeItem?.id === item.id;
                    return (
                        <Link key={item.id} href={item.href} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
                            <Icon aria-hidden="true" />
                            <span>{item.label}</span>
                        </Link>
                    );
                }) : navGroups.map((group) => {
                    const GroupIcon = group.icon;
                    const expanded = expandedGroups[group.id] !== false;
                    const groupActive = group.children.some((item) => item.id === activeItem?.id);
                    return (
                        <section key={group.id} className={`nx-nav-group ${groupActive ? "has-active" : ""}`}>
                            <button
                                type="button"
                                className="nx-nav-group-trigger"
                                aria-expanded={expanded}
                                onClick={() => setExpandedGroups((current) => ({
                                    ...current,
                                    [group.id]: !expanded,
                                }))}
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
                                            <Link key={item.id} href={item.href} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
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
                {role === "SYSTEM_ADMIN" ? (
                    <Link
                        href="/admin/settings"
                        className={`nx-sidebar-utility ${pathname === "/admin/settings" ? "is-active" : ""}`}
                        aria-current={pathname === "/admin/settings" ? "page" : undefined}
                    >
                        <Settings2 aria-hidden="true" />
                        <span>Settings</span>
                    </Link>
                ) : null}
                {role === "ORG_ADMIN" ? (
                    <Link
                        href="/org/tools"
                        className={`nx-sidebar-utility ${pathname === "/org/tools" ? "is-active" : ""}`}
                    >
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
                    <button
                        type="button"
                        onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                        aria-label="Sign out"
                    >
                        <LogOut aria-hidden="true" />
                    </button>
                </div>
            </div>
        </>
    );

    return (
        <>
            <aside className="nx-sidebar" data-side={side}>{navigation}</aside>

            <header className="nx-topbar">
                <button
                    type="button"
                    className="nx-mobile-menu"
                    onClick={() => setMobileOpen(true)}
                    aria-label="Open navigation"
                >
                    <Menu aria-hidden="true" />
                </button>
                <div className="nx-topbar-context">
                    <span className={`nx-topbar-org-icon${showOrganizationLogo ? " has-logo" : ""}`}>
                        {showOrganizationLogo ? (
                            // eslint-disable-next-line @next/next/no-img-element -- user-uploaded asset from our own storage
                            <img
                                src={organizationLogo!}
                                alt={`${organizationName} logo`}
                                onError={() => setLogoFailed(true)}
                            />
                        ) : (
                            <Building2 aria-hidden="true" />
                        )}
                    </span>
                    <span>
                        <strong>{organizationName}</strong>
                        <small>{activePageLabel}</small>
                    </span>
                </div>
                <button
                    type="button"
                    className="nx-global-search"
                    onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
                >
                    <Search aria-hidden="true" />
                    <span>
                        {role === "SYSTEM_ADMIN"
                            ? "Search institutes and platform records…"
                            : "Search apps, books, and people…"}
                    </span>
                    <kbd>⌘ K</kbd>
                </button>
            </header>

            {mobileOpen ? (
                <div className="nx-mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation">
                    <button
                        type="button"
                        className="nx-mobile-backdrop"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close navigation"
                    />
                    <aside className="nx-mobile-drawer" data-side={side}>
                        <button
                            type="button"
                            className="nx-mobile-close"
                            onClick={() => setMobileOpen(false)}
                            aria-label="Close navigation"
                        >
                            <X aria-hidden="true" />
                        </button>
                        {navigation}
                    </aside>
                </div>
            ) : null}
        </>
    );
}
