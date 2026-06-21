"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import type { LucideIcon } from "lucide-react";
import {
    ArrowUpRight,
    BookOpen,
    CheckCircle2,
    Facebook,
    FileSearch,
    FileText,
    FolderOpen,
    GraduationCap,
    Instagram,
    LayoutPanelTop,
    LibraryBig,
    Megaphone,
    MessageCircleMore,
    MoreVertical,
    PenSquare,
    Search,
    Send,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Users,
    Youtube,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatDateTime } from "@/lib/utils";
import { PageSection, PageShell } from "@/components/ui/PageShell";
import { INSTITUTE_SUITE_TOOL_IDS } from "@/lib/tool-registry";
import { WhatsAppIcon, XIcon, FacebookIcon, InstagramIcon, YouTubeIcon, TelegramIcon } from "@/components/ui/icons";

type WorkspaceType = "IMAGE_TO_PDF" | "JSON_TO_PDF" | "PDF_TO_PDF";
type DocumentSortField = "createdAt" | "updatedAt" | "title" | "subject" | "date";
type DocumentSortDirection = "asc" | "desc";

type DocumentRecord = {
    id: string;
    title: string;
    subject: string;
    date: string;
    createdAt: string;
    updatedAt?: string;
    workspaceType?: WorkspaceType;
    assignedUserIds?: string[];
    correctionMarkCount?: number;
};

type DocumentPagination = {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    hasMore: boolean;
};

type OrgMember = {
    id: string;
    name: string | null;
    email: string | null;
    username: string | null;
    designation: string | null;
};

type StudioTool = {
    id: string;
    title: string;
    description: string;
    category: "Extraction" | "Creative" | "Publishing" | "Automation" | "Reference" | "Review";
    status: "Live" | "Beta" | "Planned";
    href?: string;
    permission?: string | string[];
    badge: string;
};

type StudioToolCategory = StudioTool["category"];

const STUDIO_TOOLS: StudioTool[] = [
    {
        id: "slides-workspace",
        title: "Slides Workspace",
        description:
            "Load saved extractor documents, preview decks in HD, download PDFs, and build custom slide templates with an integrated AI design dock.",
        category: "Creative",
        status: "Live",
        href: "/content-studio/slides",
        permission: "pdf-to-pdf",
        badge: "Deck Builder",
    },
    {
        id: "question-extractor",
        title: "Question Extractor",
        description:
            "Upload PDFs or images (single/multi), extract structure-aware questions, crop diagrams, and generate bilingual slides.",
        category: "Extraction",
        status: "Live",
        href: "/content-studio/extractor",
        permission: "pdf-to-pdf",
        badge: "PDF + Images",
    },
    {
        id: "media-studio",
        title: "Media Studio",
        description:
            "Generate institute-ready visuals and video drafts from text/reference inputs for campaigns and classroom content.",
        category: "Creative",
        status: "Beta",
        href: "/content-studio/media",
        permission: "media-studio",
        badge: "AI Media",
    },
    {
        id: "youtube-workspace",
        title: "YouTube Workspace",
        description:
            "Connect a YouTube channel, review live streams, and launch Hindi poll sequences from extractor documents.",
        category: "Publishing",
        status: "Beta",
        href: "/content-studio/youtube",
        permission: ["media-studio", "pdf-to-pdf"],
        badge: "Live Polls",
    },
    {
        id: "whatsapp-workspace",
        title: "WhatsApp Workspace",
        description:
            "Connect WhatsApp Business, work inside a live inbox, and run template campaigns from a dedicated Meta Cloud workspace.",
        category: "Automation",
        status: "Beta",
        href: "/content-studio/whatsapp",
        permission: "media-studio",
        badge: "Inbox + Campaigns",
    },
    {
        id: "telegram-workspace",
        title: "Telegram Workspace",
        description:
            "Connect a Telegram bot, manage target decks for channels/groups, review recent bot activity, and send text, image, or video payloads from one control surface.",
        category: "Automation",
        status: "Beta",
        href: "/content-studio/telegram",
        permission: "media-studio",
        badge: "Bot + Broadcast",
    },
    {
        id: "instagram-workspace",
        title: "Instagram Workspace",
        description:
            "Operate Instagram publishing with Meta Graph credentials, recent feed sync, and direct reuse of generated campaign assets from Media Studio.",
        category: "Publishing",
        status: "Beta",
        href: "/content-studio/instagram",
        permission: "media-studio",
        badge: "Feed + Reels",
    },
    {
        id: "facebook-workspace",
        title: "Facebook Workspace",
        description:
            "Manage Facebook page publishing, recent page posts, and media-backed campaign drops from one dedicated workspace.",
        category: "Publishing",
        status: "Beta",
        href: "/content-studio/facebook",
        permission: "media-studio",
        badge: "Page Publishing",
    },
    {
        id: "x-workspace",
        title: "X Workspace",
        description:
            "Connect X app credentials, review the recent timeline, and ship text or media-backed posts directly from Media Hub.",
        category: "Publishing",
        status: "Beta",
        href: "/content-studio/x",
        permission: "media-studio",
        badge: "Posts + Media",
    },
    {
        id: "students-hub",
        title: "Students Hub",
        description:
            "Manage your entire student pipeline from lead acquisition to active enrollment, track conversation histories, and view lead confidence.",
        category: "Automation",
        status: "Live",
        href: "/content-studio/students",
        permission: "students",
        badge: "Organization CRM",
    },
    {
        id: "members-hub",
        title: "Staff Members",
        description:
            "Central directory to oversee and edit the profiles, roles, and designations of all organizational staff.",
        category: "Automation",
        status: "Live",
        href: "/content-studio/members",
        permission: "members",
        badge: "Identity Manager",
    },
    {
        id: "library-workspace",
        title: "Library",
        description:
            "Browse institute books, reopen searchable references, and send prepared question or topic sets back into the suite.",
        category: "Reference",
        status: "Live",
        href: "/books",
        permission: "library",
        badge: "Knowledge Shelf",
    },
    {
        id: "whiteboard-workspace",
        title: "Whiteboard",
        description:
            "Open saved board sessions, annotate document pages, and continue focused review with autosave and export support.",
        category: "Review",
        status: "Live",
        href: "/whiteboard",
        permission: "whiteboard",
        badge: "Markup Board",
    },
];

const DOCUMENTS_PAGE_SIZE = 10;
const DEFAULT_DOCUMENT_PAGINATION: DocumentPagination = {
    total: 0,
    limit: DOCUMENTS_PAGE_SIZE,
    offset: 0,
    page: 1,
    totalPages: 1,
    hasMore: false,
};

const TOOL_CATEGORY_ORDER: StudioToolCategory[] = [
    "Extraction",
    "Creative",
    "Publishing",
    "Automation",
    "Reference",
    "Review",
];

const TOOL_CATEGORY_META: Record<StudioToolCategory, { label: string; description: string }> = {
    Extraction: {
        label: "Capture Layer",
        description: "Convert PDFs and pages into structured study-ready workspaces.",
    },
    Creative: {
        label: "Creative Layer",
        description: "Design decks, media, and polished output surfaces from source material.",
    },
    Publishing: {
        label: "Publishing Layer",
        description: "Ship content into YouTube and social distribution channels.",
    },
    Automation: {
        label: "Operations Layer",
        description: "Run outreach, inbox, members, and organizational follow-up flows.",
    },
    Reference: {
        label: "Knowledge Layer",
        description: "Keep books and reusable references inside the suite.",
    },
    Review: {
        label: "Review Layer",
        description: "Annotate, inspect, and refine outputs with focused mark-up tools.",
    },
};

function workspaceTypeLabel(workspaceType?: WorkspaceType) {
    if (workspaceType === "IMAGE_TO_PDF") return "Image";
    if (workspaceType === "JSON_TO_PDF") return "JSON";
    return "PDF";
}

function workspaceTypeTone(workspaceType?: WorkspaceType) {
    if (workspaceType === "IMAGE_TO_PDF") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (workspaceType === "JSON_TO_PDF") return "bg-sky-50 text-sky-700 border-sky-200";
    return "bg-slate-100 text-slate-700 border-slate-200";
}

function normalizeSortByParam(value: string | null): DocumentSortField {
    const candidate = String(value || "").trim();
    if (candidate === "updatedAt") return "updatedAt";
    if (candidate === "title") return "title";
    if (candidate === "subject") return "subject";
    if (candidate === "date") return "date";
    return "createdAt";
}

function normalizeSortOrderParam(value: string | null): DocumentSortDirection {
    return String(value || "").trim().toLowerCase() === "asc" ? "asc" : "desc";
}

function normalizeQueryParam(value: string | null): string {
    return String(value || "").slice(0, 160);
}

function normalizePageParam(value: string | null): number {
    const parsed = Number.parseInt(String(value || "1"), 10);
    return Number.isFinite(parsed) ? Math.max(parsed, 1) : 1;
}

function normalizeAssigneeParam(value: string | null, canAssign: boolean): string {
    if (!canAssign) return "all";
    const parsed = String(value || "").trim();
    return parsed ? parsed : "all";
}

function buildViewSearch(
    query: string,
    sortBy: DocumentSortField,
    sortOrder: DocumentSortDirection,
    assigneeFilter: string,
    canAssign: boolean,
    page: number
): string {
    const params = new URLSearchParams();
    const trimmedQuery = query.trim();
    if (trimmedQuery) params.set("q", trimmedQuery);
    if (sortBy !== "createdAt") params.set("sortBy", sortBy);
    if (sortOrder !== "desc") params.set("sortOrder", sortOrder);
    if (canAssign && assigneeFilter !== "all") params.set("assignee", assigneeFilter);
    if (page > 1) params.set("page", String(page));
    return params.toString();
}

function buildPaginationItems(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const visiblePages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sortedPages = Array.from(visiblePages)
        .filter((page) => page >= 1 && page <= totalPages)
        .sort((left, right) => left - right);
    const items: Array<number | "ellipsis"> = [];

    sortedPages.forEach((page, index) => {
        const previous = sortedPages[index - 1];
        if (index > 0 && previous !== undefined && page - previous > 1) {
            items.push("ellipsis");
        }
        items.push(page);
    });

    return items;
}

type ToolVisualTheme = {
    cardGradient: string;
    cardBorder: string;
    glowClass: string;
    highlights: string[];
    accentLabel: string;
};

const TOOL_VISUAL_THEMES: Record<string, ToolVisualTheme> = {
    "slides-workspace": {
        cardGradient: "from-cyan-50 via-white to-blue-50",
        cardBorder: "border-cyan-200/70",
        glowClass: "bg-cyan-300/40",
        highlights: ["HD preview", "Template lab", "AI visual dock"],
        accentLabel: "Slides command deck",
    },
    "question-extractor": {
        cardGradient: "from-emerald-50 via-white to-teal-50",
        cardBorder: "border-emerald-200/70",
        glowClass: "bg-emerald-300/40",
        highlights: ["Structured OCR", "Diagram crops", "Slide-ready"],
        accentLabel: "Extraction engine",
    },
    "media-studio": {
        cardGradient: "from-sky-50 via-white to-indigo-50",
        cardBorder: "border-sky-200/70",
        glowClass: "bg-sky-300/40",
        highlights: ["Gemini visuals", "Brand-aware", "Saved history"],
        accentLabel: "Creative generation",
    },
    "youtube-workspace": {
        cardGradient: "from-rose-50 via-white to-orange-50",
        cardBorder: "border-rose-200/70",
        glowClass: "bg-rose-300/40",
        highlights: ["Live streams", "Hindi polls", "Broadcast control"],
        accentLabel: "Live publishing",
    },
    "whatsapp-workspace": {
        cardGradient: "from-lime-50 via-white to-emerald-50",
        cardBorder: "border-lime-200/70",
        glowClass: "bg-lime-300/40",
        highlights: ["Inbox threads", "Template sends", "Campaign logs"],
        accentLabel: "Messaging hub",
    },
    "telegram-workspace": {
        cardGradient: "from-cyan-50 via-white to-sky-50",
        cardBorder: "border-cyan-200/70",
        glowClass: "bg-cyan-300/40",
        highlights: ["Bot status", "Target decks", "Direct sends"],
        accentLabel: "Telegram command deck",
    },
    "instagram-workspace": {
        cardGradient: "from-pink-50 via-white to-orange-50",
        cardBorder: "border-pink-200/70",
        glowClass: "bg-pink-300/40",
        highlights: ["Feed sync", "Reels", "Meta Graph"],
        accentLabel: "Instagram publishing",
    },
    "facebook-workspace": {
        cardGradient: "from-blue-50 via-white to-indigo-50",
        cardBorder: "border-blue-200/70",
        glowClass: "bg-blue-300/40",
        highlights: ["Pages", "Photo upload", "Recent posts"],
        accentLabel: "Facebook page desk",
    },
    "x-workspace": {
        cardGradient: "from-slate-100 via-white to-zinc-100",
        cardBorder: "border-slate-200/70",
        glowClass: "bg-slate-300/40",
        highlights: ["Timeline sync", "Media posts", "X API"],
        accentLabel: "X publishing desk",
    },
    "students-hub": {
        cardGradient: "from-violet-50 via-white to-purple-50",
        cardBorder: "border-violet-200/70",
        glowClass: "bg-violet-300/40",
        highlights: ["Leads", "Timelines", "Enrolment"],
        accentLabel: "Student Directory",
    },
    "members-hub": {
        cardGradient: "from-blue-50 via-white to-cyan-50",
        cardBorder: "border-blue-200/70",
        glowClass: "bg-blue-300/40",
        highlights: ["Roles", "Profiles", "Access"],
        accentLabel: "Staff Management",
    },
    "library-workspace": {
        cardGradient: "from-amber-50 via-white to-orange-50",
        cardBorder: "border-amber-200/70",
        glowClass: "bg-amber-300/40",
        highlights: ["Searchable books", "Question prep", "Topic sets"],
        accentLabel: "Reference shelf",
    },
    "whiteboard-workspace": {
        cardGradient: "from-slate-100 via-white to-cyan-50",
        cardBorder: "border-slate-200/70",
        glowClass: "bg-slate-300/40",
        highlights: ["Autosave boards", "PDF markup", "Export JSON"],
        accentLabel: "Review canvas",
    },
};

const TOOL_ICON_MAP: Record<string, React.ComponentType<any>> = {
    "slides-workspace": LayoutPanelTop,
    "question-extractor": FileSearch,
    "media-studio": Sparkles,
    "youtube-workspace": YouTubeIcon,
    "whatsapp-workspace": WhatsAppIcon,
    "telegram-workspace": TelegramIcon,
    "instagram-workspace": InstagramIcon,
    "facebook-workspace": FacebookIcon,
    "x-workspace": XIcon,
    "students-hub": GraduationCap,
    "members-hub": Users,
    "library-workspace": LibraryBig,
    "whiteboard-workspace": PenSquare,
};

const TOOL_CATEGORY_ICON_MAP: Record<StudioToolCategory, LucideIcon> = {
    Extraction: FileSearch,
    Creative: Sparkles,
    Publishing: Megaphone,
    Automation: Send,
    Reference: LibraryBig,
    Review: PenSquare,
};

function getToolVisualTheme(toolId: string): ToolVisualTheme {
    return (
        TOOL_VISUAL_THEMES[toolId] || {
            cardGradient: "from-slate-50 via-white to-slate-100",
            cardBorder: "border-slate-200/70",
            glowClass: "bg-slate-300/40",
            highlights: ["Workspace", "Studio", "Ready"],
            accentLabel: "Studio tool",
        }
    );
}

function getToolIcon(toolId: string): React.ComponentType<any> {
    return TOOL_ICON_MAP[toolId] || LayoutPanelTop;
}

const TOOL_COLOR_MAP: Record<string, string> = {
    "slides-workspace": "text-amber-500 dark:text-amber-400",
    "question-extractor": "text-indigo-500 dark:text-indigo-400",
    "media-studio": "text-violet-500 dark:text-violet-400",
    "youtube-workspace": "text-red-600 dark:text-red-500",
    "whatsapp-workspace": "text-emerald-500 dark:text-emerald-400",
    "telegram-workspace": "text-sky-500 dark:text-sky-400",
    "instagram-workspace": "text-pink-500 dark:text-pink-400",
    "facebook-workspace": "text-blue-600 dark:text-blue-500",
    "x-workspace": "text-slate-900 dark:text-slate-100",
    "students-hub": "text-indigo-600 dark:text-indigo-400",
    "members-hub": "text-teal-500 dark:text-teal-400",
    "library-workspace": "text-emerald-600 dark:text-emerald-400",
    "whiteboard-workspace": "text-purple-500 dark:text-purple-400",
};

function getToolIconColor(toolId: string): string {
    return TOOL_COLOR_MAP[toolId] || "text-slate-600 dark:text-slate-400";
}

function ToolHubHeroArt() {
    return (
        <div className="relative hidden min-h-[270px] overflow-hidden rounded-[32px] border border-white/60 bg-[linear-gradient(145deg,rgba(255,255,255,0.96),rgba(241,245,249,0.9))] p-5 shadow-[0_30px_80px_-42px_rgba(15,23,42,0.45)] xl:block">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.18),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.18),transparent_40%),linear-gradient(135deg,rgba(255,255,255,0.72),rgba(248,250,252,0.88))]" />
            <div className="absolute -right-10 top-6 h-40 w-40 rounded-full bg-sky-200/40 blur-3xl" />
            <div className="absolute left-4 bottom-0 h-28 w-28 rounded-full bg-emerald-200/35 blur-3xl" />

            <div className="relative h-full">
                <div className="absolute left-4 top-6 h-28 w-44 rounded-[26px] border border-white/80 bg-white/90 p-4 shadow-[0_20px_50px_-28px_rgba(14,116,144,0.45)]">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.24em] text-sky-700">
                        <span>Media</span>
                        <span>AI</span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="h-16 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]" />
                        <div className="h-16 rounded-2xl bg-gradient-to-br from-cyan-300 to-sky-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]" />
                        <div className="h-16 rounded-2xl bg-gradient-to-br from-indigo-300 to-violet-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]" />
                    </div>
                </div>

                <div className="absolute right-10 top-10 h-40 w-52 rotate-[7deg] rounded-[28px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(254,242,242,0.95))] p-4 shadow-[0_32px_70px_-34px_rgba(190,24,93,0.45)]">
                    <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full bg-rose-400" />
                        <div className="h-3 w-3 rounded-full bg-amber-300" />
                        <div className="h-3 w-3 rounded-full bg-emerald-400" />
                    </div>
                    <div className="mt-4 rounded-[20px] bg-gradient-to-br from-rose-500 to-orange-400 px-4 py-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.22em]">
                            <span>Live Polls</span>
                            <span>YT</span>
                        </div>
                        <div className="mt-4 space-y-2">
                            <div className="h-3 rounded-full bg-white/35" />
                            <div className="h-3 w-3/4 rounded-full bg-white/25" />
                            <div className="flex gap-2 pt-2">
                                <div className="h-9 flex-1 rounded-2xl bg-white/20" />
                                <div className="h-9 flex-1 rounded-2xl bg-white/20" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="absolute bottom-4 left-16 h-36 w-48 -rotate-[9deg] rounded-[28px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(236,253,245,0.95))] p-4 shadow-[0_30px_70px_-36px_rgba(5,150,105,0.42)]">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.24em] text-emerald-700">
                        <span>Inbox</span>
                        <span>WA</span>
                    </div>
                    <div className="mt-4 space-y-3">
                        <div className="ml-auto h-10 w-32 rounded-[20px] bg-gradient-to-r from-lime-300 to-emerald-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]" />
                        <div className="h-10 w-28 rounded-[20px] bg-white shadow-[0_10px_30px_-20px_rgba(15,23,42,0.32)]" />
                        <div className="h-10 w-36 rounded-[20px] bg-white shadow-[0_10px_30px_-20px_rgba(15,23,42,0.32)]" />
                    </div>
                </div>

                <div className="absolute bottom-8 right-20 h-24 w-32 rounded-[26px] border border-white/80 bg-[linear-gradient(160deg,rgba(255,255,255,0.95),rgba(236,253,245,0.92))] p-3 shadow-[0_22px_55px_-30px_rgba(15,23,42,0.35)]">
                    <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Extractor</div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="h-8 rounded-2xl bg-slate-200" />
                        <div className="h-8 rounded-2xl bg-emerald-200" />
                        <div className="h-8 rounded-2xl bg-teal-200" />
                        <div className="h-8 rounded-2xl bg-slate-100" />
                    </div>
                </div>
            </div>
        </div>
    );
}

function ToolCardIllustration({ toolId }: { toolId: string }) {
    switch (toolId) {
        case "slides-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(236,254,255,0.9))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-6 top-7 h-24 w-40 -rotate-[7deg] rounded-[26px] border border-white/90 bg-gradient-to-br from-cyan-500 to-blue-500 p-4 text-white shadow-[0_28px_70px_-36px_rgba(14,165,233,0.55)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em]">Slides</div>
                        <div className="mt-4 grid grid-cols-3 gap-2">
                            <div className="col-span-2 h-9 rounded-2xl bg-white/22" />
                            <div className="h-9 rounded-2xl bg-white/16" />
                            <div className="h-8 rounded-2xl bg-white/16" />
                            <div className="col-span-2 h-8 rounded-2xl bg-white/12" />
                        </div>
                    </div>
                    <div className="absolute right-6 top-8 h-20 w-24 rotate-[9deg] rounded-[22px] border border-white/90 bg-white/92 p-3 shadow-[0_24px_60px_-34px_rgba(59,130,246,0.32)]">
                        <div className="grid h-full grid-cols-2 gap-2">
                            <div className="rounded-xl bg-cyan-100" />
                            <div className="rounded-xl bg-blue-100" />
                            <div className="rounded-xl bg-slate-100" />
                            <div className="rounded-xl bg-amber-100" />
                        </div>
                    </div>
                    <div className="absolute bottom-4 right-5 rounded-full bg-cyan-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-700 shadow-[0_15px_35px_-22px_rgba(14,165,233,0.42)]">
                        Preview + PDF
                    </div>
                </div>
            );
        case "question-extractor":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(236,253,245,0.82))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute right-3 top-3 h-20 w-28 rotate-[8deg] rounded-[22px] border border-white/90 bg-white/90 p-3 shadow-[0_24px_60px_-34px_rgba(5,150,105,0.4)]">
                        <div className="h-3 w-16 rounded-full bg-emerald-400/70" />
                        <div className="mt-3 grid grid-cols-3 gap-1.5">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <div key={index} className="h-4 rounded-md bg-emerald-100" />
                            ))}
                        </div>
                    </div>
                    <div className="absolute left-6 top-7 h-24 w-36 -rotate-[9deg] rounded-[24px] border border-white/90 bg-gradient-to-br from-emerald-500 to-teal-500 p-4 text-white shadow-[0_28px_70px_-36px_rgba(13,148,136,0.52)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em]">OCR</div>
                        <div className="mt-4 space-y-2">
                            <div className="h-2.5 rounded-full bg-white/35" />
                            <div className="h-2.5 w-4/5 rounded-full bg-white/25" />
                            <div className="h-2.5 w-3/5 rounded-full bg-white/25" />
                        </div>
                    </div>
                    <div className="absolute bottom-4 right-5 rounded-full bg-emerald-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-700 shadow-[0_15px_35px_-22px_rgba(5,150,105,0.42)]">
                        Diagrams
                    </div>
                </div>
            );
        case "media-studio":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(239,246,255,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-5 top-4 h-28 w-28 rounded-full bg-sky-300/50 blur-2xl" />
                    <div className="absolute right-5 bottom-4 h-20 w-20 rounded-full bg-indigo-300/40 blur-2xl" />
                    <div className="absolute left-6 top-7 h-24 w-40 -rotate-[6deg] rounded-[26px] border border-white/90 bg-gradient-to-br from-sky-500 to-indigo-500 p-4 text-white shadow-[0_28px_70px_-36px_rgba(59,130,246,0.55)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em]">Studio</div>
                        <div className="mt-3 flex items-center gap-3">
                            <div className="h-12 w-16 rounded-2xl bg-white/20" />
                            <div className="space-y-2 flex-1">
                                <div className="h-2.5 rounded-full bg-white/30" />
                                <div className="h-2.5 w-3/4 rounded-full bg-white/20" />
                            </div>
                        </div>
                    </div>
                    <div className="absolute right-6 top-10 h-20 w-24 rotate-[9deg] rounded-[22px] border border-white/90 bg-white/90 p-3 shadow-[0_24px_60px_-34px_rgba(99,102,241,0.42)]">
                        <div className="h-full rounded-[18px] bg-gradient-to-br from-sky-100 to-indigo-100 p-2">
                            <div className="h-9 rounded-xl bg-gradient-to-r from-fuchsia-300 to-sky-300" />
                            <div className="mt-2 flex gap-1.5">
                                <div className="h-5 flex-1 rounded-lg bg-white" />
                                <div className="h-5 flex-1 rounded-lg bg-white/80" />
                            </div>
                        </div>
                    </div>
                </div>
            );
        case "youtube-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(255,247,237,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-6 top-6 h-24 w-40 -rotate-[7deg] rounded-[26px] border border-white/90 bg-gradient-to-br from-rose-500 to-orange-400 p-4 text-white shadow-[0_28px_70px_-36px_rgba(244,63,94,0.55)]">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.24em]">
                            <span>Live</span>
                            <span>YT</span>
                        </div>
                            <div className="mt-4 flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-[10px] font-bold uppercase tracking-[0.22em]">Play</div>
                                <div className="space-y-2 flex-1">
                                    <div className="h-2.5 rounded-full bg-white/35" />
                                    <div className="h-2.5 w-3/4 rounded-full bg-white/20" />
                            </div>
                        </div>
                    </div>
                    <div className="absolute right-5 top-8 w-28 rounded-[24px] border border-white/90 bg-white/95 p-3 shadow-[0_24px_60px_-34px_rgba(251,113,133,0.4)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Poll</div>
                        <div className="mt-3 space-y-2">
                            <div className="h-7 rounded-2xl bg-rose-100" />
                            <div className="h-7 rounded-2xl bg-orange-100" />
                            <div className="h-7 rounded-2xl bg-amber-100" />
                        </div>
                    </div>
                </div>
            );
        case "whatsapp-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(240,253,244,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-8 top-8 h-20 w-24 -rotate-[8deg] rounded-[22px] border border-white/90 bg-gradient-to-br from-lime-400 to-emerald-500 shadow-[0_28px_70px_-36px_rgba(16,185,129,0.52)]" />
                    <div className="absolute right-8 top-7 h-14 w-28 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(16,185,129,0.32)]">
                        <div className="h-2.5 rounded-full bg-emerald-200" />
                        <div className="mt-2 h-2.5 w-3/4 rounded-full bg-lime-200" />
                    </div>
                    <div className="absolute bottom-5 left-12 h-14 w-32 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.22)]">
                        <div className="h-2.5 rounded-full bg-slate-200" />
                        <div className="mt-2 h-2.5 w-4/5 rounded-full bg-slate-100" />
                    </div>
                    <div className="absolute bottom-4 right-8 rounded-full bg-emerald-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-700 shadow-[0_15px_35px_-22px_rgba(5,150,105,0.42)]">
                        Meta Cloud
                    </div>
                </div>
            );
        case "telegram-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(236,254,255,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-8 top-8 h-20 w-24 -rotate-[8deg] rounded-[22px] border border-white/90 bg-gradient-to-br from-cyan-400 to-sky-500 shadow-[0_28px_70px_-36px_rgba(14,165,233,0.52)]" />
                    <div className="absolute right-8 top-7 h-14 w-28 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(14,165,233,0.32)]">
                        <div className="h-2.5 rounded-full bg-sky-200" />
                        <div className="mt-2 h-2.5 w-3/4 rounded-full bg-cyan-200" />
                    </div>
                    <div className="absolute bottom-5 left-12 h-14 w-32 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.22)]">
                        <div className="h-2.5 rounded-full bg-slate-200" />
                        <div className="mt-2 h-2.5 w-4/5 rounded-full bg-slate-100" />
                    </div>
                    <div className="absolute bottom-4 right-8 rounded-full bg-sky-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-sky-700 shadow-[0_15px_35px_-22px_rgba(2,132,199,0.42)]">
                        Bot API
                    </div>
                </div>
            );
        case "instagram-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(253,242,248,0.9))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-7 top-7 h-20 w-24 -rotate-[8deg] rounded-[22px] border border-white/90 bg-gradient-to-br from-pink-500 to-orange-400 shadow-[0_28px_70px_-36px_rgba(236,72,153,0.5)]" />
                    <div className="absolute right-7 top-7 h-14 w-28 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(249,115,22,0.32)]">
                        <div className="h-2.5 rounded-full bg-pink-200" />
                        <div className="mt-2 h-2.5 w-3/4 rounded-full bg-orange-200" />
                    </div>
                    <div className="absolute bottom-5 left-12 h-14 w-32 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.2)]">
                        <div className="h-2.5 rounded-full bg-slate-200" />
                        <div className="mt-2 h-2.5 w-4/5 rounded-full bg-slate-100" />
                    </div>
                    <div className="absolute bottom-4 right-8 rounded-full bg-pink-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-pink-700 shadow-[0_15px_35px_-22px_rgba(236,72,153,0.42)]">
                        Feed + Reels
                    </div>
                </div>
            );
        case "facebook-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(239,246,255,0.9))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-7 top-7 h-20 w-24 -rotate-[8deg] rounded-[22px] border border-white/90 bg-gradient-to-br from-blue-600 to-indigo-500 shadow-[0_28px_70px_-36px_rgba(37,99,235,0.5)]" />
                    <div className="absolute right-7 top-7 h-14 w-28 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(59,130,246,0.32)]">
                        <div className="h-2.5 rounded-full bg-blue-200" />
                        <div className="mt-2 h-2.5 w-3/4 rounded-full bg-indigo-200" />
                    </div>
                    <div className="absolute bottom-5 left-12 h-14 w-32 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.2)]">
                        <div className="h-2.5 rounded-full bg-slate-200" />
                        <div className="mt-2 h-2.5 w-4/5 rounded-full bg-slate-100" />
                    </div>
                    <div className="absolute bottom-4 right-8 rounded-full bg-blue-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-blue-700 shadow-[0_15px_35px_-22px_rgba(37,99,235,0.42)]">
                        Page Post
                    </div>
                </div>
            );
        case "x-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(244,244,245,0.92))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-7 top-7 h-20 w-24 -rotate-[8deg] rounded-[22px] border border-white/90 bg-gradient-to-br from-slate-800 to-zinc-700 shadow-[0_28px_70px_-36px_rgba(24,24,27,0.45)]" />
                    <div className="absolute right-7 top-7 h-14 w-28 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(39,39,42,0.25)]">
                        <div className="h-2.5 rounded-full bg-slate-300" />
                        <div className="mt-2 h-2.5 w-3/4 rounded-full bg-zinc-200" />
                    </div>
                    <div className="absolute bottom-5 left-12 h-14 w-32 rounded-[20px] border border-white/90 bg-white/95 px-4 py-3 shadow-[0_24px_60px_-34px_rgba(15,23,42,0.2)]">
                        <div className="h-2.5 rounded-full bg-slate-200" />
                        <div className="mt-2 h-2.5 w-4/5 rounded-full bg-slate-100" />
                    </div>
                    <div className="absolute bottom-4 right-8 rounded-full bg-slate-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-700 shadow-[0_15px_35px_-22px_rgba(24,24,27,0.28)]">
                        X API
                    </div>
                </div>
            );
        case "students-hub":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(243,232,255,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute -left-6 top-4 h-28 w-28 rounded-full bg-violet-300/40 blur-2xl" />
                    <div className="absolute right-0 bottom-0 h-24 w-24 rounded-full bg-purple-300/30 blur-2xl" />
                    
                    <div className="absolute left-6 top-8 h-20 w-32 -rotate-[6deg] rounded-[24px] border border-white/90 bg-gradient-to-br from-violet-500 to-purple-600 p-3 shadow-[0_28px_70px_-36px_rgba(139,92,246,0.55)]">
                        <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-white/20" />
                            <div className="h-2 w-16 rounded-full bg-white/40" />
                        </div>
                        <div className="mt-3 space-y-2">
                            <div className="h-2 w-20 rounded-full bg-white/20" />
                            <div className="h-2 w-14 rounded-full bg-white/20" />
                        </div>
                    </div>
                    
                    <div className="absolute right-5 top-5 h-24 w-20 rotate-[12deg] rounded-[20px] border border-white/90 bg-white/95 p-2 shadow-[0_24px_60px_-34px_rgba(168,85,247,0.42)]">
                        <div className="h-10 rounded-xl bg-violet-100/80" />
                        <div className="mt-2 space-y-1.5 px-1">
                            <div className="h-1.5 rounded-full bg-slate-200" />
                            <div className="h-1.5 w-3/4 rounded-full bg-slate-200" />
                            <div className="h-1.5 w-1/2 rounded-full bg-slate-200" />
                        </div>
                    </div>
                    
                    <div className="absolute bottom-4 right-5 rounded-full bg-violet-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-violet-700 shadow-[0_15px_35px_-22px_rgba(139,92,246,0.42)]">
                        Pipelines
                    </div>
                </div>
            );
        case "members-hub":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.94),rgba(224,242,254,0.88))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-5 top-5 h-20 w-28 -rotate-[4deg] rounded-[24px] border border-white/90 bg-gradient-to-br from-blue-400 to-cyan-500 p-3 shadow-[0_28px_70px_-36px_rgba(56,189,248,0.55)]">
                        <div className="grid grid-cols-2 gap-2 h-full">
                            <div className="rounded-xl bg-white/20" />
                            <div className="rounded-xl bg-white/20" />
                        </div>
                    </div>
                    <div className="absolute left-10 top-14 h-20 w-36 rotate-[6deg] rounded-[22px] border border-white/90 bg-white/95 p-3 shadow-[0_24px_60px_-34px_rgba(14,165,233,0.35)]">
                        <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-blue-100" />
                            <div className="space-y-1.5 flex-1">
                                <div className="h-2 rounded-full bg-slate-200" />
                                <div className="h-2 w-2/3 rounded-full bg-slate-100" />
                            </div>
                        </div>
                        <div className="mt-3 flex justify-between px-1 gap-2">
                             <div className="h-1.5 flex-1 rounded-full bg-cyan-200" />
                             <div className="h-1.5 flex-1 rounded-full bg-blue-200" />
                        </div>
                    </div>
                    <div className="absolute bottom-4 right-5 rounded-full bg-blue-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-blue-700 shadow-[0_15px_35px_-22px_rgba(56,189,248,0.42)]">
                        Access Control
                    </div>
                </div>
            );
        case "library-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.96),rgba(255,247,237,0.92))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-6 top-8 h-24 w-16 -rotate-[4deg] rounded-[20px] border border-white/90 bg-gradient-to-br from-amber-500 to-orange-400 shadow-[0_28px_70px_-36px_rgba(245,158,11,0.5)]" />
                    <div className="absolute left-20 top-6 h-28 w-16 rounded-[20px] border border-white/90 bg-gradient-to-br from-orange-400 to-amber-300 shadow-[0_28px_70px_-36px_rgba(251,146,60,0.45)]" />
                    <div className="absolute left-[8.5rem] top-10 h-[5.5rem] w-16 rotate-[4deg] rounded-[20px] border border-white/90 bg-gradient-to-br from-slate-800 to-slate-600 shadow-[0_28px_70px_-36px_rgba(51,65,85,0.45)]" />
                    <div className="absolute right-6 top-8 w-28 rounded-[22px] border border-white/90 bg-white/95 p-3 shadow-[0_24px_60px_-34px_rgba(245,158,11,0.28)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Shelf</div>
                        <div className="mt-3 space-y-2">
                            <div className="h-2.5 rounded-full bg-amber-200" />
                            <div className="h-2.5 w-4/5 rounded-full bg-orange-200" />
                            <div className="h-2.5 w-3/5 rounded-full bg-slate-200" />
                        </div>
                    </div>
                    <div className="absolute bottom-4 right-6 rounded-full bg-amber-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-amber-700 shadow-[0_15px_35px_-22px_rgba(245,158,11,0.38)]">
                        Books + References
                    </div>
                </div>
            );
        case "whiteboard-workspace":
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-[linear-gradient(145deg,rgba(255,255,255,0.96),rgba(240,249,255,0.92))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <div className="absolute left-6 top-6 h-24 w-40 -rotate-[5deg] rounded-[24px] border border-slate-200 bg-slate-950 shadow-[0_28px_70px_-36px_rgba(15,23,42,0.48)]" />
                    <div className="absolute left-10 top-12 h-2.5 w-28 rounded-full bg-cyan-300/80" />
                    <div className="absolute left-10 top-[4.5rem] h-2.5 w-20 rounded-full bg-emerald-300/75" />
                    <div className="absolute left-10 top-24 h-2.5 w-24 rounded-full bg-amber-200/80" />
                    <div className="absolute right-8 top-10 h-20 w-24 rotate-[8deg] rounded-[22px] border border-white/90 bg-white/96 p-3 shadow-[0_24px_60px_-34px_rgba(14,165,233,0.24)]">
                        <div className="grid h-full grid-cols-2 gap-2">
                            <div className="rounded-xl bg-cyan-100" />
                            <div className="rounded-xl bg-slate-100" />
                            <div className="rounded-xl bg-emerald-100" />
                            <div className="rounded-xl bg-amber-100" />
                        </div>
                    </div>
                    <div className="absolute bottom-4 right-6 rounded-full bg-slate-100/95 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-700 shadow-[0_15px_35px_-22px_rgba(51,65,85,0.25)]">
                        Annotate + Review
                    </div>
                </div>
            );
        default:
            return (
                <div className="relative h-40 overflow-hidden rounded-[26px] border border-white/70 bg-white/90 p-4">
                    <div className="absolute inset-6 rounded-[22px] border border-slate-200 bg-slate-50" />
                </div>
            );
    }
}

export default function ContentStudioHomePage() {
    return (
        <Suspense fallback={<div className="page-container text-sm text-slate-600">Loading content studio...</div>}>
            <ContentStudioHomePageContent />
        </Suspense>
    );
}

function ContentStudioHomePageContent() {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session } = useSession();
    const role = (session?.user as any)?.role || "MEMBER";
    const isAdminRole = role === "ORG_ADMIN" || role === "SYSTEM_ADMIN";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];

    const [documents, setDocuments] = useState<DocumentRecord[]>([]);
    const [loadingDocs, setLoadingDocs] = useState(true);
    const [isRefreshingDocs, setIsRefreshingDocs] = useState(false);
    const [docPagination, setDocPagination] = useState<DocumentPagination>(
        DEFAULT_DOCUMENT_PAGINATION
    );
    const [query, setQuery] = useState(() => normalizeQueryParam(searchParams.get("q")));
    const [toolQuery, setToolQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<StudioToolCategory | "All">("All");
    const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
    const [currentPage, setCurrentPage] = useState(() =>
        normalizePageParam(searchParams.get("page"))
    );
    const [usingDocId, setUsingDocId] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<DocumentSortField>(() =>
        normalizeSortByParam(searchParams.get("sortBy"))
    );
    const [sortOrder, setSortOrder] = useState<DocumentSortDirection>(() =>
        normalizeSortOrderParam(searchParams.get("sortOrder"))
    );
    const [assigneeFilter, setAssigneeFilter] = useState<string>(() =>
        normalizeAssigneeParam(searchParams.get("assignee"), isAdminRole)
    );
    const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
    const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
    const [loadingOrgMembers, setLoadingOrgMembers] = useState(false);
    const [assignmentTargetDocIds, setAssignmentTargetDocIds] = useState<string[]>([]);
    const [assignmentTargetLabel, setAssignmentTargetLabel] = useState<string>("");
    const [assignmentUserIds, setAssignmentUserIds] = useState<string[]>([]);
    const [isSavingAssignment, setIsSavingAssignment] = useState(false);
    const [docsReloadToken, setDocsReloadToken] = useState(0);

    const canAccess = (permission?: string | string[]) => {
        if (!permission) return true;
        if (role === "SYSTEM_ADMIN") return true;
        if (Array.isArray(permission)) {
            return permission.some((entry) => allowedTools.includes(entry));
        }
        return allowedTools.includes(permission);
    };

    const accessibleStudioTools = useMemo(
        () => STUDIO_TOOLS.filter((tool) => canAccess(tool.permission)),
        [allowedTools, role]
    );
    const hasAnyStudioAccess =
        role === "SYSTEM_ADMIN" ||
        INSTITUTE_SUITE_TOOL_IDS.some((toolId) => allowedTools.includes(toolId));
    const canAccessDocuments = canAccess("pdf-to-pdf");
    const canAssignDocuments = isAdminRole;
    const deferredQuery = useDeferredValue(query);
    const deferredToolQuery = useDeferredValue(toolQuery);

    useEffect(() => {
        const urlQuery = normalizeQueryParam(searchParams.get("q"));
        const urlSortBy = normalizeSortByParam(searchParams.get("sortBy"));
        const urlSortOrder = normalizeSortOrderParam(searchParams.get("sortOrder"));
        const urlAssignee = normalizeAssigneeParam(searchParams.get("assignee"), canAssignDocuments);
        const urlPage = normalizePageParam(searchParams.get("page"));

        if (query !== urlQuery) setQuery(urlQuery);
        if (sortBy !== urlSortBy) setSortBy(urlSortBy);
        if (sortOrder !== urlSortOrder) setSortOrder(urlSortOrder);
        if (assigneeFilter !== urlAssignee) setAssigneeFilter(urlAssignee);
        if (currentPage !== urlPage) setCurrentPage(urlPage);
    }, [searchParams, canAssignDocuments]);

    useEffect(() => {
        const nextSearch = buildViewSearch(
            query,
            sortBy,
            sortOrder,
            assigneeFilter,
            canAssignDocuments,
            currentPage
        );
        const currentSearch = buildViewSearch(
            normalizeQueryParam(searchParams.get("q")),
            normalizeSortByParam(searchParams.get("sortBy")),
            normalizeSortOrderParam(searchParams.get("sortOrder")),
            normalizeAssigneeParam(searchParams.get("assignee"), canAssignDocuments),
            canAssignDocuments,
            normalizePageParam(searchParams.get("page"))
        );
        if (nextSearch === currentSearch) return;
        const nextHref = nextSearch ? `${pathname}?${nextSearch}` : pathname;
        router.replace(nextHref, { scroll: false });
    }, [
        pathname,
        router,
        searchParams,
        query,
        sortBy,
        sortOrder,
        assigneeFilter,
        currentPage,
        canAssignDocuments,
    ]);

    const visibleTools = useMemo(() => {
        const text = deferredToolQuery.trim().toLowerCase();
        const categoryFiltered =
            selectedCategory === "All"
                ? accessibleStudioTools
                : accessibleStudioTools.filter((tool) => tool.category === selectedCategory);
        if (!text) return categoryFiltered;
        return categoryFiltered.filter((tool) =>
            `${tool.title} ${tool.description} ${tool.category} ${tool.badge}`
                .toLowerCase()
                .includes(text)
        );
    }, [accessibleStudioTools, deferredToolQuery, selectedCategory]);
    const selectedTool = useMemo(
        () =>
            visibleTools.find((tool) => tool.id === selectedToolId) ||
            accessibleStudioTools.find((tool) => tool.id === selectedToolId) ||
            visibleTools[0] ||
            accessibleStudioTools[0] ||
            null,
        [accessibleStudioTools, selectedToolId, visibleTools]
    );
    const quickLaunchTools = useMemo(
        () => accessibleStudioTools.filter((tool) => tool.href).slice(0, 5),
        [accessibleStudioTools]
    );
    const toolCategoryCounts = useMemo(() => {
        return accessibleStudioTools.reduce<Record<StudioToolCategory, number>>(
            (accumulator, tool) => {
                accumulator[tool.category] += 1;
                return accumulator;
            },
            {
                Extraction: 0,
                Creative: 0,
                Publishing: 0,
                Automation: 0,
                Reference: 0,
                Review: 0,
            }
        );
    }, [accessibleStudioTools]);
    const liveToolCount = accessibleStudioTools.filter((tool) => tool.status === "Live").length;
    const betaToolCount = accessibleStudioTools.filter((tool) => tool.status === "Beta").length;
    const selectedToolAccess = selectedTool ? canAccess(selectedTool.permission) : false;

    useEffect(() => {
        if (selectedToolId && accessibleStudioTools.some((tool) => tool.id === selectedToolId)) {
            return;
        }
        setSelectedToolId(accessibleStudioTools[0]?.id ?? null);
    }, [accessibleStudioTools, selectedToolId]);

    useEffect(() => {
        if (!selectedToolId) return;
        if (visibleTools.length === 0) return;
        if (visibleTools.some((tool) => tool.id === selectedToolId)) return;
        setSelectedToolId(visibleTools[0]?.id ?? selectedToolId);
    }, [selectedToolId, visibleTools]);

    const selectedDocSet = useMemo(
        () => new Set(selectedDocumentIds),
        [selectedDocumentIds]
    );
    const visibleDocIds = useMemo(
        () => documents.map((doc) => doc.id),
        [documents]
    );
    const visibleSelectedCount = useMemo(
        () => visibleDocIds.filter((id) => selectedDocSet.has(id)).length,
        [visibleDocIds, selectedDocSet]
    );
    const allVisibleSelected =
        visibleDocIds.length > 0 && visibleSelectedCount === visibleDocIds.length;

    useEffect(() => {
        const controller = new AbortController();
        let isActive = true;

        async function fetchDocuments() {
            try {
                if (documents.length === 0) {
                    setLoadingDocs(true);
                } else {
                    setIsRefreshingDocs(true);
                }
                const params = new URLSearchParams();
                params.set("minimal", "true");
                params.set("limit", String(DOCUMENTS_PAGE_SIZE));
                params.set("offset", String((currentPage - 1) * DOCUMENTS_PAGE_SIZE));
                params.set("sortBy", sortBy);
                params.set("sortOrder", sortOrder);
                const trimmedQuery = deferredQuery.trim();
                if (trimmedQuery) params.set("q", trimmedQuery);
                if (canAssignDocuments && assigneeFilter !== "all") {
                    params.set("assignee", assigneeFilter);
                }

                const res = await fetch(`/api/documents?${params.toString()}`, {
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error("Failed to fetch documents");
                const data = await res.json();
                const nextDocuments = Array.isArray(data.documents) ? data.documents : [];
                const rawPagination =
                    data.pagination && typeof data.pagination === "object"
                        ? data.pagination
                        : {};
                const total = Number(rawPagination.total);
                const limit = Number(rawPagination.limit);
                const offset = Number(rawPagination.offset);
                const totalPages = Number(rawPagination.totalPages);
                const page = Number(rawPagination.page);
                const nextPagination: DocumentPagination = {
                    total: Number.isFinite(total) ? Math.max(total, 0) : nextDocuments.length,
                    limit: Number.isFinite(limit) && limit > 0 ? limit : DOCUMENTS_PAGE_SIZE,
                    offset: Number.isFinite(offset) && offset >= 0 ? offset : 0,
                    page: Number.isFinite(page) && page > 0 ? page : currentPage,
                    totalPages:
                        Number.isFinite(totalPages) && totalPages > 0
                            ? totalPages
                            : 1,
                    hasMore: Boolean(rawPagination.hasMore),
                };

                if (currentPage > nextPagination.totalPages) {
                    if (!isActive) return;
                    setCurrentPage(nextPagination.totalPages);
                    return;
                }

                if (!isActive) return;
                setDocuments(nextDocuments);
                setDocPagination(nextPagination);
            } catch (error) {
                if ((error as Error).name === "AbortError") return;
                if (!isActive) return;
                console.error(error);
                toast.error("Failed to load studio documents");
            } finally {
                if (!isActive) return;
                setLoadingDocs(false);
                setIsRefreshingDocs(false);
            }
        }

        if (canAccessDocuments) {
            fetchDocuments();
        } else {
            setLoadingDocs(false);
            setIsRefreshingDocs(false);
            setDocuments([]);
            setDocPagination(DEFAULT_DOCUMENT_PAGINATION);
        }

        return () => {
            isActive = false;
            controller.abort();
        };
    }, [
        assigneeFilter,
        canAccessDocuments,
        canAssignDocuments,
        currentPage,
        deferredQuery,
        docsReloadToken,
        sortBy,
        sortOrder,
    ]);

    useEffect(() => {
        setSelectedDocumentIds((prev) =>
            prev.filter((id) => documents.some((doc) => doc.id === id))
        );
    }, [documents]);

    useEffect(() => {
        async function fetchMembers() {
            try {
                setLoadingOrgMembers(true);
                const response = await fetch("/api/org/members");
                if (!response.ok) throw new Error("Failed to fetch members");
                const data = await response.json();
                setOrgMembers(Array.isArray(data.members) ? data.members : []);
            } catch (error) {
                console.error(error);
                setOrgMembers([]);
            } finally {
                setLoadingOrgMembers(false);
            }
        }

        if (canAssignDocuments) {
            fetchMembers();
        } else {
            setOrgMembers([]);
        }
    }, [canAssignDocuments]);

    const visibleRangeStart = docPagination.total === 0 ? 0 : docPagination.offset + 1;
    const visibleRangeEnd = docPagination.total === 0
        ? 0
        : docPagination.offset + documents.length;
    const isDocsFiltered = Boolean(deferredQuery.trim()) || assigneeFilter !== "all";
    const paginationItems = useMemo(
        () => buildPaginationItems(currentPage, Math.max(docPagination.totalPages, 1)),
        [currentPage, docPagination.totalPages]
    );

    const handleOpenTool = (tool: StudioTool) => {
        if (!tool.href) {
            toast("This tool is planned and will be enabled soon.");
            return;
        }
        if (!canAccess(tool.permission)) {
            toast.error("Tool access not granted for your account.");
            return;
        }
        router.push(tool.href);
    };

    const handleOpenDocument = (id: string) => {
        setUsingDocId(id);
        router.push(`/content-studio/extractor?load=${id}`);
    };

    const closeAssignmentModal = () => {
        setAssignmentTargetDocIds([]);
        setAssignmentTargetLabel("");
        setAssignmentUserIds([]);
    };

    const openBulkAssignmentModal = () => {
        if (selectedDocumentIds.length === 0) {
            toast.error("Select at least one document for bulk assignment.");
            return;
        }
        setAssignmentTargetDocIds(selectedDocumentIds);
        setAssignmentTargetLabel(`${selectedDocumentIds.length} selected documents`);
        setAssignmentUserIds([]);
    };

    const toggleAssignmentUser = (userId: string) => {
        setAssignmentUserIds((prev) =>
            prev.includes(userId)
                ? prev.filter((id) => id !== userId)
                : [...prev, userId]
        );
    };

    const toggleDocumentSelection = (docId: string) => {
        setSelectedDocumentIds((prev) =>
            prev.includes(docId)
                ? prev.filter((id) => id !== docId)
                : [...prev, docId]
        );
    };

    const toggleSelectAllVisible = () => {
        if (allVisibleSelected) {
            const visibleSet = new Set(visibleDocIds);
            setSelectedDocumentIds((prev) => prev.filter((id) => !visibleSet.has(id)));
            return;
        }

        setSelectedDocumentIds((prev) => {
            const next = new Set(prev);
            visibleDocIds.forEach((id) => next.add(id));
            return Array.from(next);
        });
    };

    const saveAssignments = async () => {
        if (assignmentTargetDocIds.length === 0) return;
        try {
            setIsSavingAssignment(true);
            let successCount = 0;
            let failedCount = 0;

            for (const docId of assignmentTargetDocIds) {
                try {
                    const response = await fetch(`/api/documents/${docId}/assign`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ userIds: assignmentUserIds }),
                    });

                    if (!response.ok) {
                        const payload = await response.json().catch(() => ({}));
                        throw new Error(payload.error || "Failed to save assignments");
                    }

                    successCount += 1;
                } catch (error) {
                    console.error(error);
                    failedCount += 1;
                }
            }

            if (successCount > 0) {
                const targetSet = new Set(assignmentTargetDocIds);
                setDocuments((prev) =>
                    prev.map((doc) =>
                        targetSet.has(doc.id)
                            ? { ...doc, assignedUserIds: assignmentUserIds }
                            : doc
                    )
                );
                toast.success(
                    successCount === 1
                        ? "Document assignment updated"
                        : `${successCount} documents assigned`
                );
                if (assignmentTargetDocIds.length > 1) {
                    setSelectedDocumentIds((prev) =>
                        prev.filter((id) => !targetSet.has(id))
                    );
                }
            }

            if (failedCount > 0) {
                toast.error(`${failedCount} document(s) failed to assign. Retry once.`);
                return;
            }

            closeAssignmentModal();
        } finally {
            setIsSavingAssignment(false);
        }
    };

    if (!hasAnyStudioAccess) {
        return (
            <PageShell>
                <PageSection className="text-center" padding="lg" tone="premium">
                    <h1 className="heading-xl">Institute Suite Access Required</h1>
                    <p className="text-sm text-slate-500 mt-2">
                        Ask your workspace admin to grant at least one workspace tool such as `Institute Suite`, `Media Studio`, `Library`, or `Whiteboard`.
                    </p>
                </PageSection>
            </PageShell>
        );
    }

    return (
        <>
            <PageShell width="editor" className="suite-hub-page">
                <div className="suite-hub-grid">
                    <aside className="suite-rail" aria-label="Institute Suite categories">
                        <div className="suite-rail-header">
                            <div className="suite-rail-mark">
                                <LayoutPanelTop className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="suite-kicker">Institute Suite</p>
                                <h2>Tool Layers</h2>
                            </div>
                        </div>

                        <div className="suite-category-list">
                            <button
                                type="button"
                                onClick={() => setSelectedCategory("All")}
                                className={`suite-category-item ${selectedCategory === "All" ? "is-active" : ""}`}
                            >
                                <span className="suite-category-icon">
                                    <LayoutPanelTop className="h-4 w-4" />
                                </span>
                                <span className="suite-category-copy">
                                    <strong>All Tools</strong>
                                    <small>Complete suite</small>
                                </span>
                                <span className="suite-category-count">{accessibleStudioTools.length}</span>
                            </button>

                            {TOOL_CATEGORY_ORDER.map((category) => {
                                const CategoryIcon = TOOL_CATEGORY_ICON_MAP[category];
                                return (
                                    <button
                                        key={category}
                                        type="button"
                                        onClick={() => setSelectedCategory(category)}
                                        className={`suite-category-item ${selectedCategory === category ? "is-active" : ""}`}
                                    >
                                        <span className="suite-category-icon">
                                            <CategoryIcon className="h-4 w-4" />
                                        </span>
                                        <span className="suite-category-copy">
                                            <strong>{TOOL_CATEGORY_META[category].label}</strong>
                                            <small>{category}</small>
                                        </span>
                                        <span className="suite-category-count">{toolCategoryCounts[category]}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="suite-selected-card">
                            <p className="suite-kicker">Focused Tool</p>
                            {selectedTool ? (
                                <>
                                    <div className="suite-selected-title">
                                        {(() => {
                                            const SelectedIcon = getToolIcon(selectedTool.id);
                                            return <SelectedIcon className={`h-4 w-4 ${getToolIconColor(selectedTool.id)}`} />;
                                        })()}
                                        <strong>{selectedTool.title}</strong>
                                    </div>
                                    <p>{selectedTool.description}</p>
                                    <div className="suite-selected-actions">
                                        <span className={`suite-status-chip ${selectedTool.status.toLowerCase()}`}>
                                            {selectedTool.status}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenTool(selectedTool)}
                                            className="suite-open-link"
                                            disabled={!selectedTool.href || !selectedToolAccess}
                                        >
                                            Open
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <p>No workspace selected.</p>
                            )}
                        </div>

                        {quickLaunchTools.length > 0 && (
                            <div className="suite-quick-launch">
                                <p className="suite-kicker">Quick Launch</p>
                                {quickLaunchTools.map((tool) => {
                                    const QuickIcon = getToolIcon(tool.id);
                                    return (
                                        <button
                                            key={`quick-${tool.id}`}
                                            type="button"
                                            onClick={() => handleOpenTool(tool)}
                                        >
                                            <QuickIcon className={`h-4 w-4 ${getToolIconColor(tool.id)}`} />
                                            <span>{tool.title}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </aside>

                    <main className="suite-main">
                        <section className="suite-command">
                            <div className="suite-command-head">
                                <div className="suite-command-copy">
                                    <h1>Institute Suite Command Hub</h1>
                                    <p>
                                        Manage content, automate publishing, and run your institute operations from one place.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="suite-customize-button"
                                    onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
                                >
                                    <SlidersHorizontal className="h-4 w-4" />
                                    Customize
                                </button>
                            </div>

                            <div className="suite-command-panel">
                                <div className="flex flex-wrap items-center gap-2.5 justify-start">
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm shadow-sm">
                                        <LayoutPanelTop className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{accessibleStudioTools.length}</span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Tools</span>
                                    </div>
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm shadow-sm">
                                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{liveToolCount} / {betaToolCount}</span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Live / Beta</span>
                                    </div>
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm shadow-sm">
                                        <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{canAccessDocuments ? docPagination.total : "—"}</span>
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Recent Docs</span>
                                    </div>
                                </div>
                                <label className="suite-search">
                                    <Search className="h-4 w-4" />
                                    <input
                                        value={toolQuery}
                                        onChange={(event) => setToolQuery(event.target.value)}
                                        placeholder="Search tools, features or workflows..."
                                    />
                                    <span className="suite-search-shortcut">⌘K</span>
                                </label>
                            </div>
                        </section>

                        <section className="suite-tool-board">
                            <div className="suite-section-heading">
                                <div>
                                    <p className="suite-kicker">Tool Matrix</p>
                                    <h2>{selectedCategory === "All" ? "All Suite Workspaces" : TOOL_CATEGORY_META[selectedCategory].label}</h2>
                                </div>
                                <span>{visibleTools.length} visible</span>
                            </div>

                            <div className="suite-tool-flat-grid">
                                {visibleTools.map((tool) => {
                                    const ToolIcon = getToolIcon(tool.id);
                                    const isActive = selectedTool?.id === tool.id;
                                    const isAllowed = canAccess(tool.permission);

                                    return (
                                        <article
                                            key={tool.id}
                                            className={`suite-tool-card ${isActive ? "is-active" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className="suite-tool-card-main"
                                                onClick={() => setSelectedToolId(tool.id)}
                                            >
                                                <span className="suite-tool-card-top">
                                                    <span className="suite-tool-icon">
                                                        <ToolIcon className={`h-5 w-5 ${getToolIconColor(tool.id)}`} />
                                                    </span>
                                                    <span className={`suite-status-chip ${tool.status.toLowerCase()}`}>
                                                        {tool.status}
                                                    </span>
                                                </span>
                                                <span className="suite-tool-copy">
                                                    <strong>{tool.title}</strong>
                                                    <span>{tool.description}</span>
                                                </span>
                                            </button>
                                            <div className="suite-tool-card-footer">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenTool(tool)}
                                                    disabled={!tool.href || !isAllowed}
                                                >
                                                    {tool.href ? (isAllowed ? "Open" : "Restricted") : "Planned"}
                                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {visibleTools.length === 0 && (
                                <div className="suite-empty">
                                    <Search className="h-5 w-5" />
                                    <strong>No workspace matched</strong>
                                    <span>Clear the search or switch category.</span>
                                </div>
                            )}
                        </section>
                    </main>

                    <aside className="suite-doc-panel" aria-label="Recent workspace documents">
                        <div className="suite-doc-header">
                            <div>
                                <p className="suite-kicker">Recent Work</p>
                                <h2>Workspace Documents</h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDocsReloadToken((prev) => prev + 1)}
                                className="suite-icon-button"
                                disabled={!canAccessDocuments || isRefreshingDocs}
                                aria-label="Refresh documents"
                            >
                                <SlidersHorizontal className={`h-4 w-4 ${isRefreshingDocs ? "animate-spin" : ""}`} />
                            </button>
                        </div>

                        <div className="suite-doc-controls">
                            <div className="suite-doc-filter-row suite-doc-filter-primary">
                                <label>
                                    <LayoutPanelTop className="h-3.5 w-3.5" />
                                    <select
                                        value="all-tools"
                                        onChange={() => undefined}
                                        disabled
                                    >
                                        <option value="all-tools">All Tools</option>
                                    </select>
                                </label>
                                {canAssignDocuments && (
                                    <label>
                                        <Users className="h-3.5 w-3.5" />
                                        <select
                                            value={assigneeFilter}
                                            onChange={(event) => {
                                                setAssigneeFilter(event.target.value);
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <option value="all">All members</option>
                                            <option value="unassigned">Unassigned</option>
                                            {orgMembers.map((member) => (
                                                <option key={member.id} value={member.id}>
                                                    {member.name || member.username || member.email || "Member"}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                )}
                            </div>
                            <label className="suite-search compact">
                                <Search className="h-4 w-4" />
                                <input
                                    value={query}
                                    onChange={(event) => {
                                        setQuery(event.target.value);
                                        setCurrentPage(1);
                                    }}
                                    placeholder="Search documents..."
                                    disabled={!canAccessDocuments}
                                />
                            </label>
                            <div className="suite-doc-filter-row">
                                <label className="wide">
                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                    <select
                                        value={sortBy}
                                        onChange={(event) => {
                                            setSortBy(event.target.value as DocumentSortField);
                                            setCurrentPage(1);
                                        }}
                                        disabled={!canAccessDocuments}
                                    >
                                        <option value="createdAt">Sort by: Created</option>
                                        <option value="updatedAt">Sort by: Updated</option>
                                        <option value="title">Sort by: Title</option>
                                        <option value="subject">Sort by: Subject</option>
                                        <option value="date">Sort by: Date</option>
                                    </select>
                                </label>
                                <label>
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    <select
                                        value={sortOrder}
                                        onChange={(event) => {
                                            setSortOrder(event.target.value as DocumentSortDirection);
                                            setCurrentPage(1);
                                        }}
                                        disabled={!canAccessDocuments}
                                    >
                                        <option value="desc">Newest</option>
                                        <option value="asc">Oldest</option>
                                    </select>
                                </label>
                            </div>
                        </div>

                        {canAssignDocuments && (
                            <div className="suite-doc-bulk">
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={allVisibleSelected}
                                        onChange={toggleSelectAllVisible}
                                        disabled={visibleDocIds.length === 0}
                                    />
                                    <span>{selectedDocumentIds.length} selected</span>
                                </label>
                                <button
                                    type="button"
                                    onClick={openBulkAssignmentModal}
                                    disabled={selectedDocumentIds.length === 0}
                                >
                                    Assign
                                </button>
                            </div>
                        )}

                        <div className="suite-doc-list">
                            {!canAccessDocuments ? (
                                <div className="suite-empty">
                                    <FolderOpen className="h-5 w-5" />
                                    <strong>Document access restricted</strong>
                                    <span>Ask an admin to enable Institute Suite access.</span>
                                </div>
                            ) : loadingDocs ? (
                                Array.from({ length: 5 }).map((_, index) => (
                                    <div key={index} className="suite-doc-skeleton">
                                        <span className="skeleton skeleton-chip h-10 w-10" />
                                        <span className="flex-1 space-y-2">
                                            <span className="skeleton skeleton-text block w-3/4" />
                                            <span className="skeleton skeleton-text block w-1/2" />
                                        </span>
                                    </div>
                                ))
                            ) : documents.length === 0 ? (
                                <div className="suite-empty">
                                    <BookOpen className="h-5 w-5" />
                                    <strong>No documents found</strong>
                                    <span>{isDocsFiltered ? "Try clearing filters." : "Start with Question Extractor."}</span>
                                </div>
                            ) : (
                                documents.map((doc) => (
                                    <article key={doc.id} className="suite-doc-row">
                                        <div className="suite-doc-row-top">
                                            {canAssignDocuments && (
                                                <input
                                                    type="checkbox"
                                                    checked={selectedDocSet.has(doc.id)}
                                                    onChange={() => toggleDocumentSelection(doc.id)}
                                                    aria-label={`Select ${doc.title}`}
                                                />
                                            )}
                                            <div className="suite-doc-icon">
                                                <FileText className="h-4 w-4" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <h3>{doc.title}</h3>
                                                <p>{doc.subject || "Untitled subject"} · {formatDateTime(doc.createdAt)}</p>
                                            </div>
                                            <button
                                                type="button"
                                                className="suite-doc-menu"
                                                onClick={() => handleOpenDocument(doc.id)}
                                                disabled={usingDocId === doc.id}
                                                aria-label={`Open actions for ${doc.title}`}
                                            >
                                                <MoreVertical className="h-4 w-4" />
                                            </button>
                                        </div>
                                        <div className="suite-doc-row-meta">
                                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${workspaceTypeTone(doc.workspaceType)}`}>
                                                {workspaceTypeLabel(doc.workspaceType)}
                                            </span>
                                            <span className="suite-status-chip live">Live</span>
                                            {canAssignDocuments && (
                                                <span>{(doc.assignedUserIds || []).length} assigned</span>
                                            )}
                                            {typeof doc.correctionMarkCount === "number" && doc.correctionMarkCount > 0 && (
                                                <span>{doc.correctionMarkCount} marks</span>
                                            )}
                                        </div>
                                    </article>
                                ))
                            )}
                        </div>

                        {canAccessDocuments && docPagination.total > 0 && (
                            <div className="suite-doc-footer">
                                <span>{visibleRangeStart}-{visibleRangeEnd} of {docPagination.total}</span>
                                <div className="suite-pagination">
                                    {paginationItems.map((item, index) =>
                                        item === "ellipsis" ? (
                                            <span key={`ellipsis-${index}`}>…</span>
                                        ) : (
                                            <button
                                                key={item}
                                                type="button"
                                                onClick={() => setCurrentPage(item)}
                                                className={item === currentPage ? "is-active" : ""}
                                            >
                                                {item}
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>
                        )}
                    </aside>
                </div>
            </PageShell>

            {assignmentTargetDocIds.length > 0 && (
                <div className="fixed inset-0 z-[90] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="surface w-full max-w-2xl p-5 max-h-[80vh] flex flex-col">
                        <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Document Assignment
                                </p>
                                <h3 className="text-base font-bold text-slate-900 mt-1">
                                    {assignmentTargetLabel}
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    Select members allowed to access this document set.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="btn btn-ghost text-xs"
                                onClick={closeAssignmentModal}
                            >
                                Close
                            </button>
                        </div>

                        <div className="border border-slate-200 rounded-xl bg-slate-50 p-3 overflow-auto flex-1">
                            {loadingOrgMembers ? (
                                <div className="space-y-2">
                                    {Array.from({ length: 4 }).map((_, index) => (
                                        <div key={index} className="skeleton skeleton-chip w-full h-10" />
                                    ))}
                                </div>
                            ) : orgMembers.length === 0 ? (
                                <p className="text-sm text-slate-500">
                                    No workspace members found.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {orgMembers.map((member) => {
                                        const selected = assignmentUserIds.includes(member.id);
                                        return (
                                            <label
                                                key={member.id}
                                                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition ${
                                                    selected
                                                        ? "bg-indigo-50 border-indigo-200"
                                                        : "bg-white border-slate-200 hover:border-slate-300"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selected}
                                                    onChange={() => toggleAssignmentUser(member.id)}
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                                        {member.name || member.username || member.email || "Member"}
                                                    </p>
                                                    <p className="text-xs text-slate-500 truncate">
                                                        {member.email || member.username || "No login ID"}{member.designation ? ` • ${member.designation}` : ""}
                                                    </p>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                            <span className="text-xs text-slate-500">
                                Assigned: {assignmentUserIds.length}
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    className="btn btn-ghost text-xs"
                                    onClick={closeAssignmentModal}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-primary text-xs"
                                    onClick={saveAssignments}
                                    disabled={isSavingAssignment}
                                >
                                    {isSavingAssignment ? "Saving..." : "Save Assignment"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
