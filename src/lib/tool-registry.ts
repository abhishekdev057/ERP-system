export type ToolStatus = "live" | "beta" | "planned";
export type ToolKind = "software" | "virtual-app";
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
        description: "Turn a PDF or photos into questions you can check, edit and print.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/content-studio/extractor",
    },
    {
        id: "slides",
        label: "Slides",
        shortLabel: "Slides",
        description: "Make class slides from a saved paper and download them.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/slides",
    },
    {
        id: "documents-media",
        label: "Documents & Media",
        shortLabel: "Documents & Media",
        description: "Every file your institute has uploaded or made, in one list.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/org/assets",
    },
    {
        id: "library",
        label: "Books",
        shortLabel: "Books",
        description: "Books and notes to read, search and pull questions from.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/books",
    },
    {
        id: "classes",
        label: "Classes",
        shortLabel: "Classes",
        description: "Your classes and batches, with teachers, rooms and timings.",
        category: "academic",
        kind: "software",
        status: "beta",
        route: "/operations/classes",
    },
    {
        id: "omr-evaluation",
        label: "OMR",
        shortLabel: "OMR",
        description: "Scan answer sheets and match the marks to students.",
        category: "academic",
        kind: "software",
        status: "beta",
        route: "/operations/omr",
    },
    {
        id: "students",
        label: "Students",
        shortLabel: "Students",
        description: "Student profiles, fees, documents and conversations.",
        category: "operations",
        kind: "software",
        status: "live",
        route: "/content-studio/students",
    },
    {
        id: "members",
        label: "Staff",
        shortLabel: "Staff",
        description: "Staff profiles, roles, contact details and salaries.",
        category: "operations",
        kind: "software",
        status: "live",
        route: "/content-studio/members",
    },
    {
        id: "media-studio",
        label: "Media Studio",
        shortLabel: "Media Studio",
        description: "Make posters, thumbnails and short videos for your institute.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media",
    },
    {
        id: "watermark",
        label: "Watermark",
        shortLabel: "Watermark",
        description: "Put your logo on PDFs and images before you share them.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/watermark",
    },
    {
        id: "media-gallery",
        label: "Media Gallery",
        shortLabel: "Gallery",
        description: "Every image and video made in Media Studio.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media/gallery",
    },
    {
        id: "media-scheduler",
        label: "Media Scheduler",
        shortLabel: "Scheduler",
        description: "Plan which post goes out, where and when.",
        category: "creative",
        kind: "software",
        status: "live",
        route: "/content-studio/media/scheduler",
    },
    {
        id: "youtube",
        label: "YouTube",
        shortLabel: "YouTube",
        description: "Upload videos and follow your live streams.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube",
    },
    {
        id: "youtube-comments",
        label: "YouTube Comments",
        shortLabel: "YouTube Comments",
        description: "Read live chat and comments, and reply from here.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube/comments",
    },
    {
        id: "youtube-polls",
        label: "YouTube Polls",
        shortLabel: "YouTube Polls",
        description: "Send questions from a paper as live polls.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/youtube/polls",
    },
    {
        id: "whatsapp",
        label: "WhatsApp",
        shortLabel: "WhatsApp",
        description: "Chat with parents and students, and message many at once.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/whatsapp",
    },
    {
        id: "telegram",
        label: "Telegram",
        shortLabel: "Telegram",
        description: "Send messages and files to your channels and groups.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/telegram",
    },
    {
        id: "instagram",
        label: "Instagram",
        shortLabel: "Instagram",
        description: "Post photos and reels, and see what went out.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/instagram",
    },
    {
        id: "facebook",
        label: "Facebook",
        shortLabel: "Facebook",
        description: "Post to your Facebook page.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/facebook",
    },
    {
        id: "x",
        label: "X",
        shortLabel: "X",
        description: "Post short updates to X.",
        category: "communication",
        kind: "software",
        status: "live",
        route: "/content-studio/x",
    },
    {
        id: "whiteboard",
        label: "Whiteboard",
        shortLabel: "Whiteboard",
        description: "Teach on a digital board, or write on any PDF.",
        category: "academic",
        kind: "software",
        status: "live",
        route: "/whiteboard",
    },
    {
        id: "attendance",
        label: "Attendance",
        shortLabel: "Attendance",
        description: "Take roll call by batch or class and see who is absent.",
        category: "attendance",
        kind: "software",
        status: "beta",
        route: "/operations/attendance",
    },
    {
        id: "transport",
        label: "Transport",
        shortLabel: "Transport",
        description: "Routes, vehicles, drivers and seats.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/transport",
    },
    {
        id: "teacher-app",
        label: "Teacher App",
        shortLabel: "Teacher App",
        description: "A phone app for teachers: timetable, attendance, tasks and notes.",
        category: "operations",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "school-app",
        label: "School / Parent App",
        shortLabel: "School App",
        description: "A phone app for students and parents.",
        category: "operations",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "streaming-recording",
        label: "Streaming & Recording App",
        shortLabel: "Streaming",
        description: "Record lectures, go live and cut short clips.",
        category: "creative",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "call-analysis",
        label: "Call Analysis App",
        shortLabel: "Call Analysis",
        description: "Turn recorded calls into notes and follow-up tasks.",
        category: "communication",
        kind: "virtual-app",
        status: "planned",
    },
    {
        id: "task-followups",
        label: "Tasks & Follow-ups",
        shortLabel: "Tasks",
        description: "Give work to staff and follow it until it is done.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/tasks",
    },
    {
        id: "timetable",
        label: "Timetable",
        shortLabel: "Timetable",
        description: "The week for every batch, class and teacher.",
        category: "operations",
        kind: "software",
        status: "beta",
        route: "/operations/timetable",
    },
    {
        id: "institute-website",
        label: "Institute Website",
        shortLabel: "Website",
        description: "A public website with your courses, admissions and contact details.",
        category: "operations",
        kind: "virtual-app",
        status: "planned",
    },
];

export const TOOL_IDS = TOOL_REGISTRY.map((tool) => tool.id);
const TOOL_BY_ID = new Map(TOOL_REGISTRY.map((tool) => [tool.id, tool]));
const ROUTED_TOOLS = TOOL_REGISTRY
    .filter((tool): tool is ToolDefinition & { route: string } => Boolean(tool.route))
    .sort((left, right) => right.route.length - left.route.length);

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
    "watermark",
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

export const CONTENT_WORKSPACE_TOOL_IDS = ROUTED_TOOLS.map((tool) => tool.id);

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

    if (pathname === "/operations" || pathname === "/operations/") {
        return ["classes", "transport", "omr-evaluation", "library", "attendance", "timetable", "task-followups"];
    }

    const routedTool = ROUTED_TOOLS.find(
        (tool) =>
            pathname === tool.route ||
            pathname.startsWith(`${tool.route}/`)
    );
    if (routedTool) return [routedTool.id];

    return null;
}

export function hasAnyToolAccess(allowedTools: unknown, requiredTools: string[] | null): boolean {
    if (!requiredTools || requiredTools.length === 0) return true;
    const allowed = new Set(normalizeToolIds(allowedTools));
    return requiredTools.some((tool) => allowed.has(tool));
}
