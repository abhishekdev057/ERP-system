import {
    TOOL_REGISTRY,
    normalizeToolIds,
    type ToolDefinition,
    type ToolStatus,
} from "@/lib/tool-registry";

// Lanes group apps by who actually uses them, not by internal work-type —
// the same axis Teacher App / School (Parent-Student) App will use once they
// exist as real consumers of these APIs, so the taxonomy doesn't need to
// change again when they ship.
export type AppLaneId = "institute" | "teacher" | "parent-student" | "platform";

export type AppLane = {
    id: AppLaneId;
    label: string;
    shortLabel: string;
    description: string;
};

export type NexoraApp = {
    id: string;
    name: string;
    shortName: string;
    description: string;
    route?: string;
    permission: string;
    status: ToolStatus;
    lane: AppLaneId;
    parentAppId?: string;
    badge: string;
    capabilities: string[];
    keywords: string[];
    tool: ToolDefinition;
};

export const APP_LANES: AppLane[] = [
    {
        id: "institute",
        label: "Institute Operations",
        shortLabel: "Institute",
        description: "Run the school day-to-day — people, classes, schedules, attendance, and records.",
    },
    {
        id: "teacher",
        label: "Teacher Tools",
        shortLabel: "Teacher",
        description: "Prepare lessons, extract content, and teach — on the board or on mobile.",
    },
    {
        id: "parent-student",
        label: "Parent & Student Access",
        shortLabel: "Parent & Student",
        description: "What students and parents see and do, powered by the same platform.",
    },
    {
        id: "platform",
        label: "Create & Publish",
        shortLabel: "Create & Publish",
        description: "Media creation, branding, and channel publishing — used across every role.",
    },
];

const LANE_BY_TOOL_ID: Partial<Record<string, AppLaneId>> = {
    // Institute Operations — institute admins/staff running the school
    "documents-media": "institute",
    library: "institute",
    classes: "institute",
    students: "institute",
    members: "institute",
    attendance: "institute",
    timetable: "institute",
    transport: "institute",
    "omr-evaluation": "institute",
    "task-followups": "institute",
    "call-analysis": "institute",
    "physical-ai-robotics": "institute",
    "smart-board-app": "institute",
    "blackbox-omr-scanner": "institute",

    // Teacher Tools — lesson prep and classroom teaching
    "pdf-to-pdf": "teacher",
    slides: "teacher",
    whiteboard: "teacher",
    "teacher-app": "teacher",

    // Parent & Student Access — surfaces built for the school community, not staff
    "school-app": "parent-student",

    // Create & Publish — media creation and channel publishing, used by any role
    "media-studio": "platform",
    "media-gallery": "platform",
    "media-scheduler": "platform",
    watermark: "platform",
    youtube: "platform",
    "youtube-comments": "platform",
    "youtube-polls": "platform",
    whatsapp: "platform",
    telegram: "platform",
    instagram: "platform",
    facebook: "platform",
    x: "platform",
    "streaming-recording": "platform",
};

const PARENT_APP_BY_TOOL_ID: Partial<Record<string, string>> = {
    "media-gallery": "media-studio",
    "media-scheduler": "media-studio",
    "youtube-comments": "youtube",
    "youtube-polls": "youtube",
};

const CAPABILITIES_BY_TOOL_ID: Partial<Record<string, string[]>> = {
    "pdf-to-pdf": ["Upload sources", "Extract questions", "Export question sets"],
    slides: ["Build decks", "Visualize content", "Export presentations"],
    "documents-media": ["Browse every asset", "Filter by file type", "Open source app"],
    library: ["Upload books", "Read references", "Prepare question sets"],
    whiteboard: ["Annotate material", "Save board sessions", "Review teaching output"],
    classes: ["Manage batches", "Assign teachers", "Track capacity"],
    students: ["Manage records", "Track fees", "Log conversations"],
    members: ["Manage staff", "Assign responsibilities", "Review profiles"],
    attendance: ["Maintain registers", "Review exceptions", "Track attendance"],
    timetable: ["Plan periods", "Assign rooms", "Manage substitutions"],
    transport: ["Manage routes", "Track vehicles", "Coordinate riders"],
    "omr-evaluation": ["Process answer sheets", "Review confidence", "Publish results"],
    "task-followups": ["Assign work", "Track due dates", "Close follow-ups"],
    "media-studio": ["Generate visuals", "Create video", "Use grounded AI"],
    "media-gallery": ["Review assets", "Reuse media", "Share to channels"],
    "media-scheduler": ["Plan releases", "Select channels", "Track queue"],
    watermark: ["Stamp the org logo", "Watermark PDFs and images", "Swap in a custom image"],
    youtube: ["Upload video", "Manage channel", "Monitor broadcasts"],
    "youtube-comments": ["Review comments", "Draft grounded replies", "Publish responses"],
    "youtube-polls": ["Prepare polls", "Run live polls", "Track poll state"],
    whatsapp: ["Manage inbox", "Send assets", "Run template campaigns"],
    telegram: ["Manage targets", "Send documents", "Publish to groups"],
    instagram: ["Publish feed posts", "Publish Reels", "Publish Stories"],
    facebook: ["Publish page posts", "Share media", "Review page content"],
    x: ["Publish posts", "Attach media", "Review activity"],
    "streaming-recording": ["Record lectures", "Go live", "Publish clips"],
    "teacher-app": ["Teach on mobile", "Track attendance", "Manage follow-ups"],
    "school-app": ["Share updates with parents", "Show student progress", "Reach every guardian"],
    "smart-board-app": ["Run classroom boards", "Save sessions", "Extract lecture content"],
    "call-analysis": ["Transcribe calls", "Track timelines", "Summarize follow-ups"],
    "blackbox-omr-scanner": ["Scan answer sheets", "Ingest marks", "Support hardware evaluation"],
    "physical-ai-robotics": ["Support classroom workflows", "Assist with capture", "Automate routine tasks"],
};

const KEYWORDS_BY_TOOL_ID: Partial<Record<string, string[]>> = {
    "pdf-to-pdf": ["pdf", "questions", "extract", "exam"],
    "documents-media": ["assets", "uploads", "generated", "files"],
    library: ["books", "notes", "references", "knowledge"],
    students: ["student", "lead", "fees", "parent", "crm"],
    members: ["staff", "teacher", "member", "employee"],
    "media-studio": ["ai", "image", "video", "creative"],
    "media-gallery": ["gallery", "assets", "generated"],
    "media-scheduler": ["schedule", "calendar", "release"],
    watermark: ["watermark", "logo", "stamp", "brand", "pdf", "image"],
    youtube: ["channel", "upload", "video", "live"],
    whatsapp: ["message", "campaign", "contact", "broadcast"],
    telegram: ["bot", "group", "channel", "document"],
    "streaming-recording": ["streaming", "recording", "live", "obs", "windows", "desktop"],
    "teacher-app": ["teacher", "mobile", "app", "android", "ios"],
    "school-app": ["parent", "student", "mobile", "app", "school"],
    "smart-board-app": ["smart board", "classroom", "device"],
    "call-analysis": ["call", "transcription", "analysis"],
    "blackbox-omr-scanner": ["omr", "scanner", "hardware"],
    "physical-ai-robotics": ["robot", "robotics", "ai", "physical"],
};

function defaultLane(tool: ToolDefinition): AppLaneId {
    if (tool.category === "creative" || tool.category === "communication") {
        return "platform";
    }
    return "institute";
}

function statusBadge(status: ToolStatus) {
    if (status === "live") return "Live app";
    if (status === "beta") return "Beta app";
    return "Planned app";
}

export const APP_REGISTRY: NexoraApp[] = TOOL_REGISTRY
    .map((tool) => ({
        id: tool.id,
        name: tool.label,
        shortName: tool.shortLabel,
        description: tool.description,
        route: tool.route,
        permission: tool.id,
        status: tool.status,
        lane: LANE_BY_TOOL_ID[tool.id] || defaultLane(tool),
        parentAppId: PARENT_APP_BY_TOOL_ID[tool.id],
        badge: statusBadge(tool.status),
        capabilities: CAPABILITIES_BY_TOOL_ID[tool.id] || [tool.description],
        keywords: Array.from(new Set([
            tool.id,
            tool.label,
            tool.shortLabel,
            tool.category,
            ...(KEYWORDS_BY_TOOL_ID[tool.id] || []),
        ])).map((value) => value.toLowerCase()),
        tool,
    }));

const APP_BY_ID = new Map(APP_REGISTRY.map((app) => [app.id, app]));

export function getAppById(appId: string) {
    return APP_BY_ID.get(appId);
}

export function getAppsByLane(lane: AppLaneId) {
    return APP_REGISTRY.filter((app) => app.lane === lane);
}

export function appMatchesPath(app: NexoraApp, pathname: string) {
    if (!app.route) return false;
    return pathname === app.route || pathname.startsWith(`${app.route}/`);
}

export function getAppForPath(pathname: string) {
    return APP_REGISTRY
        .filter((app) => appMatchesPath(app, pathname))
        .sort((left, right) => (right.route?.length || 0) - (left.route?.length || 0))[0];
}

export function getAccessibleApps(
    allowedTools: unknown,
    options?: { includePlanned?: boolean; systemAdmin?: boolean }
) {
    if (options?.systemAdmin) {
        return options.includePlanned
            ? APP_REGISTRY
            : APP_REGISTRY.filter((app) => app.status !== "planned");
    }

    const allowed = new Set(normalizeToolIds(allowedTools));
    return APP_REGISTRY.filter(
        (app) =>
            allowed.has(app.permission) &&
            (options?.includePlanned || app.status !== "planned")
    );
}

export function getChildApps(parentAppId: string) {
    return APP_REGISTRY.filter((app) => app.parentAppId === parentAppId);
}

