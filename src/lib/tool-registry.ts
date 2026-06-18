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
};

export const TOOL_REGISTRY: ToolDefinition[] = [
    {
        id: "pdf-to-pdf",
        label: "Question Extractor & Slides",
        shortLabel: "Institute Suite",
        description: "Question extraction, PDF review, DOCX/PDF export, and slide-ready academic workflows.",
        category: "academic",
        kind: "software",
        status: "live",
    },
    {
        id: "library",
        label: "Library Stack",
        shortLabel: "Library",
        description: "Books, references, prepared sets, and institute knowledge material.",
        category: "academic",
        kind: "software",
        status: "live",
    },
    {
        id: "students",
        label: "Students Hub",
        shortLabel: "Students",
        description: "Leads, student records, fees, assets, conversations, and follow-up context.",
        category: "operations",
        kind: "software",
        status: "live",
    },
    {
        id: "members",
        label: "Staff & Members",
        shortLabel: "Members",
        description: "Teachers, staff, parents, internal users, roles, profiles, and responsibility mapping.",
        category: "operations",
        kind: "software",
        status: "live",
    },
    {
        id: "media-studio",
        label: "Media Studio & Publishing",
        shortLabel: "Media Studio",
        description: "Creative generation, thumbnails, social posts, schedules, YouTube, WhatsApp, Telegram, and comments.",
        category: "creative",
        kind: "software",
        status: "live",
    },
    {
        id: "whiteboard",
        label: "Smart Whiteboard",
        shortLabel: "Whiteboard",
        description: "Annotation, board snapshots, teaching review, and presentation markup.",
        category: "academic",
        kind: "software",
        status: "live",
    },
    {
        id: "attendance",
        label: "Attendance Command",
        shortLabel: "Attendance",
        description: "Manual, biometric, iris, classroom, staff, and transport-linked attendance workflows.",
        category: "attendance",
        kind: "software",
        status: "planned",
    },
    {
        id: "transport",
        label: "Transport Management",
        shortLabel: "Transport",
        description: "Routes, vehicle attendance, pickup/drop visibility, and parent-facing transport signals.",
        category: "operations",
        kind: "software",
        status: "planned",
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
        status: "planned",
    },
    {
        id: "timetable",
        label: "Timetable & Substitution",
        shortLabel: "Timetable",
        description: "Teacher timetables, class schedules, absence handling, and day-level replacement planning.",
        category: "operations",
        kind: "software",
        status: "planned",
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
    "library",
    "students",
    "members",
    "media-studio",
    "whiteboard",
];

export const INSTITUTE_SUITE_TOOL_IDS = [
    "pdf-to-pdf",
    "library",
    "students",
    "members",
    "media-studio",
    "whiteboard",
    "attendance",
    "transport",
    "teacher-app",
    "school-app",
    "streaming-recording",
    "smart-board-app",
    "call-analysis",
    "task-followups",
    "timetable",
    "blackbox-omr-scanner",
    "physical-ai-robotics",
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

export function getToolsByCategory() {
    return TOOL_REGISTRY.reduce<Record<ToolCategory, ToolDefinition[]>>((groups, tool) => {
        groups[tool.category] = groups[tool.category] || [];
        groups[tool.category].push(tool);
        return groups;
    }, {} as Record<ToolCategory, ToolDefinition[]>);
}

export function routeToolRequirements(pathname: string): string[] | null {
    if (pathname === "/") return null;
    if (pathname === "/profile" || pathname.startsWith("/profile/")) return null;

    if (pathname === "/content-studio") {
        return INSTITUTE_SUITE_TOOL_IDS;
    }

    if (pathname.startsWith("/content-studio/students")) return ["students"];
    if (pathname.startsWith("/content-studio/members")) return ["members"];
    if (pathname.startsWith("/content-studio/media")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/youtube")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/telegram")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/whatsapp")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/instagram")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/facebook")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/x")) return ["media-studio"];
    if (pathname.startsWith("/content-studio/extractor")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/content-studio/slides")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/content-studio")) return INSTITUTE_SUITE_TOOL_IDS;

    if (pathname.startsWith("/books")) return ["library"];
    if (pathname.startsWith("/whiteboard")) return ["whiteboard"];
    if (pathname.startsWith("/generate")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/image-to-pdf")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/history")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/pdf-to-pdf/media")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/youtube")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/telegram")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/whatsapp")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/instagram")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/facebook")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/x")) return ["media-studio"];
    if (pathname.startsWith("/pdf-to-pdf/slides")) return ["pdf-to-pdf"];
    if (pathname.startsWith("/pdf-to-pdf")) return ["pdf-to-pdf"];

    return null;
}

export function hasAnyToolAccess(allowedTools: unknown, requiredTools: string[] | null): boolean {
    if (!requiredTools || requiredTools.length === 0) return true;
    const allowed = new Set(normalizeToolIds(allowedTools));
    return requiredTools.some((tool) => allowed.has(tool));
}
