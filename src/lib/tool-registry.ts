export type ToolStatus = "live" | "beta" | "planned";
export type ToolKind = "software" | "virtual-app" | "hardware" | "ai-physical";
export type ToolCategory =
    | "academic"
    | "creative"
    | "operations"
    | "communication"
    | "attendance"
    | "devices";

export type ToolDefinition = {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    category: ToolCategory;
    kind: ToolKind;
    status: ToolStatus;
    route?: string;
};

export const TOOL_REGISTRY: ToolDefinition[] = [
    {
        id: "pdf-to-pdf",
        label: "Question Extractor",
        shortLabel: "Extractor",
        description: "Extract questions from PDFs, review pages, and export structured DOCX or PDF sets.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/content-studio/extractor",
    },
    {
        id: "slides",
        label: "Slides Workspace",
        shortLabel: "Slides",
        description: "Build, visualize, edit, and export presentation-ready academic slide decks.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/slides",
    },
    {
        id: "documents-media",
        label: "Documents & Media",
        shortLabel: "Documents & Media",
        description: "Search uploads, generated files, books, and reusable assets by source and file type.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/org/assets",
    },
    {
        id: "library",
        label: "Books",
        shortLabel: "Books",
        description: "Curriculum books, PDFs, notes, references, and institute knowledge material.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/books",
    },
    {
        id: "classes",
        label: "Classes & Batches",
        shortLabel: "Classes",
        description: "Classes, batches, capacity, teachers, rooms, subjects, and student group operations.",
        category: "academic",
        kind: "software",
        status: "beta",
        route: "/operations/classes",
    },
    {
        id: "omr-evaluation",
        label: "OMR Evaluation",
        shortLabel: "OMR",
        description: "Create OMR evaluations, process answer sheets, review confidence, and publish marks.",
        category: "academic",
        kind: "software",
        status: "beta",
        route: "/operations/omr",
    },
    {
        id: "students",
        label: "Students Hub",
        shortLabel: "Students",
        description: "Leads, student records, fees, assets, conversations, and follow-up context.",
        category: "operations",
        kind: "software",
        status: "live",
        route: "/content-studio/students",
    },
    {
        id: "members",
        label: "Staff & Members",
        shortLabel: "Members",
        description: "Teachers, staff, parents, internal users, roles, profiles, and responsibility mapping.",
        category: "operations",
        kind: "software",
        status: "live",
        route: "/content-studio/members",
    },
    {
        id: "media-studio",
        label: "Media Studio",
        shortLabel: "Media Studio",
        description: "Generate visual, audio, and video assets from organization context and creative briefs.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media",
    },
    {
        id: "media-gallery",
        label: "Media Gallery",
        shortLabel: "Gallery",
        description: "Review, organize, and reopen generated images, audio, and video assets.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media/gallery",
    },
    {
        id: "media-scheduler",
        label: "Media Scheduler",
        shortLabel: "Scheduler",
        description: "Plan publishing dates, channels, owners, and queued media releases.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media/scheduler",
    },
    {
        id: "youtube",
        label: "YouTube Workspace",
        shortLabel: "YouTube",
        description: "Prepare and publish YouTube videos with organization-aware metadata.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube",
    },
    {
        id: "youtube-comments",
        label: "YouTube Comments",
        shortLabel: "YouTube Comments",
        description: "Review, draft, and manage responses to YouTube conversations.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube/comments",
    },
    {
        id: "youtube-polls",
        label: "YouTube Polls",
        shortLabel: "YouTube Polls",
        description: "Create and operate community polls from academic and media context.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube/polls",
    },
    {
        id: "whatsapp",
        label: "WhatsApp Workspace",
        shortLabel: "WhatsApp",
        description: "Manage WhatsApp connections, campaigns, messages, and publishing handoffs.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/whatsapp",
    },
    {
        id: "telegram",
        label: "Telegram Workspace",
        shortLabel: "Telegram",
        description: "Manage Telegram channels, targets, messages, and content delivery.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/telegram",
    },
    {
        id: "instagram",
        label: "Instagram Workspace",
        shortLabel: "Instagram",
        description: "Prepare visual posts, captions, and publishing workflows for Instagram.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/instagram",
    },
    {
        id: "facebook",
        label: "Facebook Workspace",
        shortLabel: "Facebook",
        description: "Prepare and publish organization content for Facebook audiences.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/facebook",
    },
    {
        id: "x",
        label: "X Workspace",
        shortLabel: "X",
        description: "Draft and publish concise organization updates and media threads.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/x",
    },
    {
        id: "whiteboard",
        label: "Smart Whiteboard",
        shortLabel: "Whiteboard",
        description: "Annotation, board snapshots, teaching review, and presentation markup.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/whiteboard",
    },
    {
        id: "attendance",
        label: "Attendance Command",
        shortLabel: "Attendance",
        description: "Manual, biometric, iris, classroom, staff, and transport-linked attendance workflows.",
        category: "attendance",
        kind: "software",
        status: "beta",
        route: "/operations/attendance",
    },
    {
        id: "transport",
        label: "Transport Management",
        shortLabel: "Transport",
        description: "Routes, vehicle attendance, pickup/drop visibility, and parent-facing transport signals.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/transport",
    },
    {
        id: "teacher-app",
        label: "Teacher App",
        shortLabel: "Teacher App",
        description: "Mobile-first teaching tasks, timetable, content, attendance, and follow-up operations.",
        category: "operations",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "school-app",
        label: "School / Parent App",
        shortLabel: "School App",
        description: "Student and parent app surfaces powered by the same command-center APIs.",
        category: "operations",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "streaming-recording",
        label: "Streaming & Recording App",
        shortLabel: "Streaming",
        description: "OBS-like recording, live streaming, lecture capture, clip creation, and publishing handoff.",
        category: "creative",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "smart-board-app",
        label: "Smart Board App",
        shortLabel: "Smart Board",
        description: "Classroom board software, saved sessions, lecture assets, and content extraction hooks.",
        category: "devices",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "call-analysis",
        label: "Call Analysis App",
        shortLabel: "Call Analysis",
        description: "Call recordings, transcription, student-parent-teacher timelines, summaries, and tasks.",
        category: "communication",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "task-followups",
        label: "Tasks & Follow-ups",
        shortLabel: "Tasks",
        description: "Teacher-wise work queues, owner assignment, follow-ups, completion status, and reminders.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/tasks",
    },
    {
        id: "timetable",
        label: "Timetable & Substitution",
        shortLabel: "Timetable",
        description: "Teacher timetables, class schedules, absence handling, and day-level replacement planning.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/timetable",
    },
    {
        id: "blackbox-omr-scanner",
        label: "Blackbox OMR Scanner",
        shortLabel: "OMR Scanner",
        description: "Hardware-assisted OMR scanning, paper evaluation, and marks ingestion.",
        category: "devices",
        kind: "hardware",
        status: "planned",
    },
    {
        id: "physical-ai-robotics",
        label: "Physical AI Robotics",
        shortLabel: "Robotics",
        description: "Institute robots for workflow support, classroom capture, issue handling, and publishing help.",
        category: "devices",
        kind: "ai-physical",
        status: "planned",
    },
];

export const TOOL_IDS = TOOL_REGISTRY.map((tool) => tool.id);
const TOOL_BY_ID = new Map(TOOL_REGISTRY.map((tool) => [tool.id, tool]));

export const CORE_ORG_DEFAULT_TOOL_IDS = [
    "pdf-to-pdf",
    "slides",
    "documents-media",
    "library",
    "classes",
    "omr-evaluation",
    "students",
    "members",
    "media-studio",
    "media-gallery",
    "media-scheduler",
    "youtube",
    "youtube-comments",
    "youtube-polls",
    "whatsapp",
    "telegram",
    "instagram",
    "facebook",
    "x",
    "whiteboard",
];

export const CONTENT_WORKSPACE_TOOL_IDS = [
    "pdf-to-pdf",
    "slides",
    "library",
    "students",
    "members",
    "media-studio",
    "media-gallery",
    "media-scheduler",
    "youtube",
    "youtube-comments",
    "youtube-polls",
    "whatsapp",
    "telegram",
    "instagram",
    "facebook",
    "x",
    "whiteboard",
];

export function normalizeToolIds(value: unknown): string[] {
    const source = Array.isArray(value) ? value : [];
    const allowed = new Set(TOOL_IDS);
    return Array.from(
        new Set(
            source
                .map((item) => {
                    const tool = String(item || "").trim();
                    if (tool === "json-to-pdf" || tool === "image-to-pdf") return "pdf-to-pdf";
                    return tool;
                })
                .filter((tool) => allowed.has(tool))
        )
    );
}

export function getToolById(toolId: string): ToolDefinition | undefined {
    return TOOL_BY_ID.get(toolId);
}

export function getToolLabel(toolId: string, labelType: "short" | "full" = "short"): string {
    const tool = getToolById(toolId);
    if (!tool) return toolId;
    return labelType === "full" ? tool.label : tool.shortLabel;
}


export function routeToolRequirements(pathname: string): string[] | null {
    if (pathname === "/") return null;
    if (pathname === "/profile" || pathname.startsWith("/profile/")) return null;

    if (pathname === "/content-studio") {
        return CONTENT_WORKSPACE_TOOL_IDS;
    }

    if (pathname.startsWith("/content-studio/students")) return ["students"];
    if (pathname.startsWith("/content-studio/members")) return ["members"];
    if (pathname.startsWith("/content-studio/media/gallery")) return ["media-gallery"];
    if (pathname.startsWith("/content-studio/media/scheduler")) return ["media-scheduler"];
    if (pathname.startsWith("/content-studio/media")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/youtube/comments")) return ["youtube-comments"];
    if (pathname.startsWith("/content-studio/youtube/polls")) return ["youtube-polls"];
    if (pathname.startsWith("/content-studio/youtube")) return ["youtube"];
    if (pathname.startsWith("/content-studio/telegram")) return ["telegram"];
    if (pathname.startsWith("/content-studio/whatsapp")) return ["whatsapp"];
    if (pathname.startsWith("/content-studio/instagram")) return ["instagram"];
    if (pathname.startsWith("/content-studio/facebook")) return ["facebook"];
    if (pathname.startsWith("/content-studio/x")) return ["x"];
    if (pathname.startsWith("/content-studio/extractor")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/content-studio/slides")) return ["slides"];
    if (pathname.startsWith("/content-studio")) return CONTENT_WORKSPACE_TOOL_IDS;

    if (pathname.startsWith("/books")) return ["library"];
    if (pathname.startsWith("/org/assets")) return ["documents-media"];
    if (pathname === "/operations" || pathname === "/operations/") {
        return ["classes", "transport", "omr-evaluation", "library", "attendance", "timetable", "task-followups"];
    }
    if (pathname.startsWith("/operations/classes")) return ["classes"];
    if (pathname.startsWith("/operations/transport")) return ["transport"];
    if (pathname.startsWith("/operations/omr")) return ["omr-evaluation"];
    if (pathname.startsWith("/operations/documents")) return ["library"];
    if (pathname.startsWith("/operations/attendance")) return ["attendance"];
    if (pathname.startsWith("/operations/timetable")) return ["timetable"];
    if (pathname.startsWith("/operations/tasks")) return ["task-followups"];
    if (pathname.startsWith("/whiteboard")) return ["whiteboard"];

    return null;
}

export function hasAnyToolAccess(allowedTools: unknown, requiredTools: string[] | null): boolean {
    if (!requiredTools || requiredTools.length === 0) return true;
    const allowed = new Set(normalizeToolIds(allowedTools));
    return requiredTools.some((tool) => allowed.has(tool));
}
