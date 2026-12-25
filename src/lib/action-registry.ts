/**
 * NEXORA Global Action Registry
 * Single source of truth for every action available in the system.
 * The command palette, module headers, and future AI automation all consume this.
 */

import { APP_REGISTRY } from "@/lib/app-registry";
import { CONTENT_WORKSPACE_TOOL_IDS } from "@/lib/tool-registry";

export type ActionCategory =
    | "navigate"
    | "student"
    | "staff"
    | "content"
    | "media"
    | "library"
    | "settings"
    | "system";

export type ActionStatus = "active" | "coming-soon" | "beta";

export type NexoraAction = {
    id: string;
    label: string;
    description: string;
    module: string;
    category: ActionCategory;
    keywords: string[];
    hint?: string;
    route?: string;
    permission?: string | string[];
    status?: ActionStatus;
};

const STATIC_ACTION_REGISTRY: NexoraAction[] = [
    // ─── Navigate ────────────────────────────────────────────────────────────────
    {
        id: "go-dashboard",
        label: "Open Dashboard",
        description: "View workspace summary and recent activity",
        module: "core",
        category: "navigate",
        keywords: ["home", "dashboard", "overview", "summary"],
        hint: "Route",
        route: "/",
    },
    {
        id: "go-profile",
        label: "Open My Profile",
        description: "View and update your member profile",
        module: "core",
        category: "navigate",
        keywords: ["profile", "account", "me", "salary", "joining"],
        hint: "Route",
        route: "/profile",
    },
    {
        id: "go-system-health",
        label: "Open Platform Health",
        description: "Review system status, usage, and platform signals",
        module: "system",
        category: "navigate",
        keywords: ["system", "platform", "health", "status", "usage"],
        hint: "Route",
        route: "/admin/dashboard",
    },
    {
        id: "go-system-institutes",
        label: "Open Institutes",
        description: "Review organizations connected to the platform",
        module: "system",
        category: "navigate",
        keywords: ["system", "institutes", "organizations", "tenants"],
        hint: "Route",
        route: "/admin/workspaces",
    },
    {
        id: "go-system-access",
        label: "Open Access Directory",
        description: "Review platform identities and system access",
        module: "system",
        category: "navigate",
        keywords: ["system", "access", "directory", "users", "identity"],
        hint: "Route",
        route: "/admin/users",
    },
    {
        id: "go-system-settings",
        label: "Open Settings",
        description: "Choose which Gemini models Nexora uses",
        module: "system",
        category: "navigate",
        keywords: ["system", "settings", "gemini", "model", "ai"],
        hint: "Route",
        route: "/admin/settings",
    },
    {
        id: "go-studio",
        label: "Open Command Center",
        description: "Find and launch the apps assigned to your account",
        module: "workspaces",
        category: "navigate",
        keywords: ["command center", "apps", "workspaces", "studio", "content", "extract", "pdf", "presentation"],
        hint: "Route",
        route: "/content-studio",
        permission: CONTENT_WORKSPACE_TOOL_IDS,
    },
    {
        id: "go-build-studio",
        label: "Open Build Studio",
        description: "Build custom apps with AI, live preview, connections, and data sync",
        module: "workspaces",
        category: "navigate",
        keywords: ["build", "custom app", "ai builder", "live preview", "connections", "sync", "api"],
        hint: "Route",
        route: "/org/build-studio",
    },
    {
        id: "go-extractor",
        label: "Open Question Extractor",
        description: "Extract and structure questions from raw PDFs",
        module: "institute-suite",
        category: "navigate",
        keywords: ["extractor", "extract", "pdf", "question", "parse"],
        hint: "Route",
        route: "/content-studio/extractor",
        permission: "pdf-to-pdf",
    },
    {
        id: "go-slides",
        label: "Open Slides Workspace",
        description: "Preview, edit, and export presentation decks",
        module: "institute-suite",
        category: "navigate",
        keywords: ["slides", "deck", "template", "preview", "presentation", "ppt"],
        hint: "Route",
        route: "/content-studio/slides",
        permission: "slides",
    },
    {
        id: "go-whiteboard",
        label: "Open Whiteboard",
        description: "Annotate PDFs and capture board snapshots",
        module: "whiteboard",
        category: "navigate",
        keywords: ["whiteboard", "annotate", "draw", "board", "snapshot", "teaching"],
        hint: "Route",
        route: "/whiteboard",
        permission: "whiteboard",
    },
    {
        id: "go-library",
        label: "Open Books",
        description: "Browse and manage uploaded books and references",
        module: "library",
        category: "navigate",
        keywords: ["books", "library", "upload", "search", "references", "knowledge"],
        hint: "Route",
        route: "/books",
        permission: "library",
    },
    {
        id: "go-students",
        label: "Open Students Hub",
        description: "Manage leads, students, fees, and follow-ups",
        module: "students",
        category: "navigate",
        keywords: ["students", "leads", "fees", "parents", "crm", "admissions"],
        hint: "Route",
        route: "/content-studio/students",
        permission: "students",
    },
    {
        id: "go-members",
        label: "Open Staff & Members",
        description: "Manage teachers, staff, roles, and responsibilities",
        module: "members",
        category: "navigate",
        keywords: ["members", "staff", "teacher", "parent", "roles", "employees", "hr"],
        hint: "Route",
        route: "/content-studio/members",
        permission: "members",
    },
    {
        id: "go-media",
        label: "Open Media Studio",
        description: "Generate institute visuals and video drafts with AI",
        module: "media-studio",
        category: "navigate",
        keywords: ["media", "image", "video", "creative", "ai", "generate", "thumbnail"],
        hint: "Route",
        route: "/content-studio/media",
        permission: "media-studio",
    },
    {
        id: "go-media-gallery",
        label: "Open Media Gallery",
        description: "Browse all generated media assets",
        module: "media-studio",
        category: "navigate",
        keywords: ["gallery", "media", "assets", "images", "generated"],
        hint: "Route",
        route: "/content-studio/media/gallery",
        permission: "media-gallery",
    },
    {
        id: "go-media-scheduler",
        label: "Open Post Scheduler",
        description: "Plan and schedule posts across social platforms",
        module: "media-studio",
        category: "navigate",
        keywords: ["scheduler", "calendar", "plan", "publish", "schedule", "social"],
        hint: "Route",
        route: "/content-studio/media/scheduler",
        permission: "media-scheduler",
    },
    {
        id: "go-youtube",
        label: "Open YouTube Workspace",
        description: "Manage channel, comments, live streams, and polls",
        module: "media-studio",
        category: "navigate",
        keywords: ["youtube", "channel", "video", "comments", "live", "stream"],
        hint: "Route",
        route: "/content-studio/youtube",
        permission: "youtube",
    },
    {
        id: "go-telegram",
        label: "Open Telegram Workspace",
        description: "Manage Telegram bot, targets, and outbound sends",
        module: "media-studio",
        category: "navigate",
        keywords: ["telegram", "bot", "channel", "group", "publish", "broadcast"],
        hint: "Route",
        route: "/content-studio/telegram",
        permission: "telegram",
    },
    {
        id: "go-whatsapp",
        label: "Open WhatsApp Workspace",
        description: "Conversations, campaigns, and WhatsApp Cloud API",
        module: "media-studio",
        category: "navigate",
        keywords: ["whatsapp", "message", "chat", "campaign", "broadcast", "wa"],
        hint: "Route",
        route: "/content-studio/whatsapp",
        permission: "whatsapp",
    },
    {
        id: "go-instagram",
        label: "Open Instagram Workspace",
        description: "Publish assets to Instagram via Meta Graph API",
        module: "media-studio",
        category: "navigate",
        keywords: ["instagram", "meta", "reels", "feed", "publish", "ig"],
        hint: "Route",
        route: "/content-studio/instagram",
        permission: "instagram",
    },
    {
        id: "go-facebook",
        label: "Open Facebook Workspace",
        description: "Manage Facebook page publishing and posts",
        module: "media-studio",
        category: "navigate",
        keywords: ["facebook", "meta", "page", "posts", "publish", "fb"],
        hint: "Route",
        route: "/content-studio/facebook",
        permission: "facebook",
    },
    {
        id: "go-x",
        label: "Open X Workspace",
        description: "Publish posts and media-backed updates to X / Twitter",
        module: "media-studio",
        category: "navigate",
        keywords: ["x", "twitter", "tweets", "posts", "publish"],
        hint: "Route",
        route: "/content-studio/x",
        permission: "x",
    },
    {
        id: "go-org",
        label: "Open Org Settings",
        description: "Institution profile and tool access",
        module: "settings",
        category: "navigate",
        keywords: ["org", "organization", "settings", "workspace", "institute"],
        hint: "Route",
        route: "/org/profile",
    },
    {
        id: "go-org-tools",
        label: "Manage App Access",
        description: "Enable or disable app access for your organization",
        module: "settings",
        category: "navigate",
        keywords: ["apps", "access", "permissions", "enable", "disable", "modules"],
        hint: "Route",
        route: "/org/tools",
    },
    {
        id: "go-org-members",
        label: "Manage Org Members",
        description: "Add, view, and manage workspace members",
        module: "settings",
        category: "navigate",
        keywords: ["org members", "workspace members", "add member", "team"],
        hint: "Route",
        route: "/content-studio/members",
    },
    {
        id: "go-operations",
        label: "Open Institute Operations",
        description: "Classes, transport, OMR, documents, attendance, timetable, and tasks",
        module: "operations",
        category: "navigate",
        keywords: ["operations", "classes", "batches", "transport", "omr", "attendance", "timetable", "tasks"],
        hint: "Route",
        route: "/operations",
        permission: ["classes", "transport", "omr-evaluation", "library", "attendance", "timetable", "task-followups"],
        status: "beta",
    },
    {
        id: "go-classes",
        label: "Open Classes",
        description: "Manage class programs, schedules, rooms, and academic owners",
        module: "classes",
        category: "navigate",
        keywords: ["classes", "sections", "room", "teacher", "capacity"],
        hint: "Route",
        route: "/operations/classes",
        permission: "classes",
        status: "beta",
    },
    {
        id: "go-batches",
        label: "Open Batches",
        description: "Manage teaching groups, faculty, schedules, capacity, and admissions separately from classes",
        module: "classes",
        category: "navigate",
        keywords: ["batches", "groups", "cohort", "schedule", "teacher", "capacity"],
        hint: "Route",
        route: "/operations/batches",
        permission: "classes",
        status: "beta",
    },
    {
        id: "go-transport",
        label: "Open Transport Management",
        description: "Manage routes, vehicles, drivers, stops, and riders",
        module: "transport",
        category: "navigate",
        keywords: ["transport", "bus", "route", "vehicle", "driver", "pickup", "drop"],
        hint: "Route",
        route: "/operations/transport",
        permission: "transport",
        status: "beta",
    },
    {
        id: "go-omr",
        label: "Open OMR Evaluation",
        description: "Process OMR sheets, review confidence, and publish scores",
        module: "omr-evaluation",
        category: "navigate",
        keywords: ["omr", "scanner", "answer sheet", "evaluation", "marks", "exam"],
        hint: "Route",
        route: "/operations/omr",
        permission: "omr-evaluation",
        status: "beta",
    },
    {
        id: "go-attendance",
        label: "Open Attendance Command",
        description: "View registers, attendance rates, late arrivals, and exceptions",
        module: "attendance",
        category: "navigate",
        keywords: ["attendance", "present", "absent", "late", "register", "biometric"],
        hint: "Route",
        route: "/operations/attendance",
        permission: "attendance",
        status: "beta",
    },
    {
        id: "go-timetable",
        label: "Open Timetable & Substitution",
        description: "Coordinate periods, rooms, faculty, and substitute coverage",
        module: "timetable",
        category: "navigate",
        keywords: ["timetable", "schedule", "period", "room", "substitute", "faculty"],
        hint: "Route",
        route: "/operations/timetable",
        permission: "timetable",
        status: "beta",
    },
    {
        id: "go-tasks",
        label: "Open Tasks & Follow-ups",
        description: "Assign operational work and monitor due dates",
        module: "task-followups",
        category: "navigate",
        keywords: ["tasks", "follow up", "todo", "assign", "due", "owner"],
        hint: "Route",
        route: "/operations/tasks",
        permission: "task-followups",
        status: "beta",
    },

    // ─── Student Actions ─────────────────────────────────────────────────────────
    {
        id: "add-student",
        label: "Add Student",
        description: "Create a new student or lead record",
        module: "students",
        category: "student",
        keywords: ["add student", "new student", "enroll", "admission", "lead", "register"],
        hint: "Action",
        route: "/content-studio/students",
        permission: "students",
    },
    {
        id: "view-students",
        label: "View All Students",
        description: "See the full student list with filters",
        module: "students",
        category: "student",
        keywords: ["students", "list", "view", "all", "directory"],
        hint: "Route",
        route: "/content-studio/students",
        permission: "students",
    },
    {
        id: "view-leads",
        label: "View Student Leads",
        description: "See Cold, Warm, and Hot leads pipeline",
        module: "students",
        category: "student",
        keywords: ["leads", "pipeline", "cold", "warm", "hot", "prospect", "enquiry"],
        hint: "Action",
        route: "/content-studio/students",
        permission: "students",
    },
    {
        id: "assign-student-batch",
        label: "Assign Student to Batch",
        description: "Link a student to a course batch",
        module: "students",
        category: "student",
        keywords: ["assign", "batch", "course", "enroll", "group", "class"],
        hint: "Action",
        route: "/content-studio/students",
        permission: "students",
        status: "beta",
    },
    {
        id: "add-student-fee",
        label: "Record Student Fee",
        description: "Add a payment, waiver, or charge to a student",
        module: "students",
        category: "student",
        keywords: ["fee", "payment", "charge", "waiver", "refund", "money", "fees"],
        hint: "Action",
        route: "/content-studio/students",
        permission: "students",
    },
    {
        id: "add-student-note",
        label: "Add Student Follow-up",
        description: "Log a conversation or note on a student record",
        module: "students",
        category: "student",
        keywords: ["note", "follow up", "remark", "conversation", "call", "whatsapp"],
        hint: "Action",
        route: "/content-studio/students",
        permission: "students",
    },

    // ─── Staff Actions ───────────────────────────────────────────────────────────
    {
        id: "add-staff",
        label: "Add Staff Member",
        description: "Create a new teacher, staff, or coordinator profile",
        module: "members",
        category: "staff",
        keywords: ["add staff", "new member", "teacher", "employee", "hire", "add teacher"],
        hint: "Action",
        route: "/content-studio/members",
        permission: "members",
    },
    {
        id: "view-staff",
        label: "View All Staff",
        description: "Browse the full staff and members directory",
        module: "members",
        category: "staff",
        keywords: ["staff", "members", "teachers", "employees", "directory", "list"],
        hint: "Route",
        route: "/content-studio/members",
        permission: "members",
    },
    {
        id: "assign-task",
        label: "Assign Task to Staff",
        description: "Create and assign a task to a team member",
        module: "members",
        category: "staff",
        keywords: ["task", "assign", "staff", "work", "todo", "delegate"],
        hint: "Action",
        route: "/content-studio/members",
        permission: "members",
        status: "coming-soon",
    },

    // ─── Content workspace actions ───────────────────────────────────────────────
    {
        id: "extract-questions",
        label: "Extract Questions from PDF",
        description: "Upload a PDF and extract structured questions",
        module: "institute-suite",
        category: "content",
        keywords: ["extract", "questions", "pdf", "parse", "import", "question bank"],
        hint: "Action",
        route: "/content-studio/extractor",
        permission: "pdf-to-pdf",
    },
    {
        id: "create-slides",
        label: "Create Slides",
        description: "Generate a presentation deck from question sets",
        module: "institute-suite",
        category: "content",
        keywords: ["slides", "create", "deck", "presentation", "generate", "ppt"],
        hint: "Action",
        route: "/content-studio/slides",
        permission: "slides",
    },
    {
        id: "generate-pdf",
        label: "Generate Exam PDF",
        description: "Export a formatted exam or question paper as PDF",
        module: "institute-suite",
        category: "content",
        keywords: ["generate", "pdf", "exam", "question paper", "export", "print"],
        hint: "Action",
        route: "/content-studio",
        permission: "pdf-to-pdf",
    },
    {
        id: "upload-content",
        label: "Upload Content / PDF",
        description: "Upload a new PDF to process or add to the library",
        module: "institute-suite",
        category: "content",
        keywords: ["upload", "content", "pdf", "file", "import", "add"],
        hint: "Action",
        route: "/content-studio/extractor",
        permission: "pdf-to-pdf",
    },
    {
        id: "open-whiteboard",
        label: "Open Whiteboard Session",
        description: "Start annotating a PDF or teaching session",
        module: "whiteboard",
        category: "content",
        keywords: ["whiteboard", "annotate", "draw", "session", "teach", "marker"],
        hint: "Action",
        route: "/whiteboard",
        permission: "whiteboard",
    },

    // ─── Library Actions ─────────────────────────────────────────────────────────
    {
        id: "add-book",
        label: "Add Book",
        description: "Upload and catalogue a new book or reference",
        module: "library",
        category: "library",
        keywords: ["add book", "upload", "library", "catalogue", "reference", "new book"],
        hint: "Action",
        route: "/books",
        permission: "library",
    },
    {
        id: "search-books",
        label: "Search Books",
        description: "Find books and references by title, class, or category",
        module: "library",
        category: "library",
        keywords: ["search", "find", "book", "library", "browse", "class", "notes"],
        hint: "Action",
        route: "/books",
        permission: "library",
    },

    // ─── Media / Publishing Actions ──────────────────────────────────────────────
    {
        id: "generate-media",
        label: "Generate Media Asset",
        description: "Create an AI-powered image, video, or thumbnail",
        module: "media-studio",
        category: "media",
        keywords: ["generate", "media", "image", "video", "ai", "create", "thumbnail", "creative"],
        hint: "Action",
        route: "/content-studio/media",
        permission: "media-studio",
    },
    {
        id: "generate-caption",
        label: "Generate Caption / Post Text",
        description: "AI-generate a social media caption for any platform",
        module: "media-studio",
        category: "media",
        keywords: ["caption", "post", "text", "generate", "social", "content", "write"],
        hint: "Action",
        route: "/content-studio/media",
        permission: "media-studio",
    },
    {
        id: "schedule-post",
        label: "Schedule Social Post",
        description: "Queue a post for publishing at a chosen time",
        module: "media-studio",
        category: "media",
        keywords: ["schedule", "post", "publish", "queue", "plan", "social", "calendar"],
        hint: "Action",
        route: "/content-studio/media/scheduler",
        permission: "media-scheduler",
    },
    {
        id: "publish-social",
        label: "Publish to Social",
        description: "Instantly push content to YouTube, Telegram, WhatsApp, or others",
        module: "media-studio",
        category: "media",
        keywords: ["publish", "post", "social", "push", "send", "broadcast"],
        hint: "Action",
        route: "/content-studio/media",
        permission: ["whatsapp", "telegram", "youtube", "instagram", "facebook", "x"],
    },
    {
        id: "generate-class-message",
        label: "Generate Class Message",
        description: "AI-generate a WhatsApp or Telegram message for a class or batch",
        module: "media-studio",
        category: "media",
        keywords: ["class message", "whatsapp", "telegram", "batch", "generate", "announce", "notification"],
        hint: "Action",
        route: "/content-studio/whatsapp",
        permission: ["whatsapp", "telegram"],
    },
    {
        id: "add-live-class",
        label: "Add Live Class",
        description: "Register a YouTube live class link with batch details",
        module: "media-studio",
        category: "media",
        keywords: ["live class", "youtube", "add", "link", "stream", "batch", "teacher"],
        hint: "Action",
        route: "/content-studio/youtube",
        permission: "youtube",
    },
    {
        id: "mark-published",
        label: "Mark Content as Published",
        description: "Update a media or content item to Published status",
        module: "media-studio",
        category: "media",
        keywords: ["mark", "published", "status", "done", "live", "released"],
        hint: "Action",
        route: "/content-studio/media/gallery",
        permission: "media-gallery",
    },

    // ─── Settings / System ───────────────────────────────────────────────────────
    {
        id: "view-report",
        label: "View Reports",
        description: "Open usage reports and workspace analytics",
        module: "settings",
        category: "settings",
        keywords: ["report", "analytics", "stats", "usage", "overview", "data"],
        hint: "Route",
        route: "/profile",
    },
    {
        id: "copy-doc-api",
        label: "Copy Documents API Endpoint",
        description: "Copy /api/documents URL to clipboard",
        module: "system",
        category: "system",
        keywords: ["api", "documents", "copy", "endpoint", "developer"],
        hint: "Action",
    },
    {
        id: "copy-json-starter",
        label: "Copy Starter JSON Payload",
        description: "Copy a ready-to-edit template payload",
        module: "system",
        category: "system",
        keywords: ["starter", "payload", "template", "json", "clipboard", "developer"],
        hint: "Action",
    },
];

const APP_ROUTE_SET = new Set(
    APP_REGISTRY.map((app) => app.route).filter((route): route is string => Boolean(route))
);

const APP_NAVIGATION_ACTIONS: NexoraAction[] = APP_REGISTRY.map((app) => ({
    id: `go-app-${app.id}`,
    label: `Open ${app.name}`,
    description: app.description,
    module: app.id,
    category: "navigate",
    keywords: app.keywords,
    hint: app.route ? "Open app" : "Preview",
    route: app.route,
    permission: app.permission,
    status: app.status === "beta"
        ? "beta"
        : app.status === "planned"
            ? "coming-soon"
            : "active",
}));

/**
 * App launch actions are generated from the canonical app catalog. The older
 * explicit navigation entries are filtered out, while their functional
 * aliases remain available for search and are merged into the app target.
 */
export const ACTION_REGISTRY: NexoraAction[] = [
    ...APP_NAVIGATION_ACTIONS,
    ...STATIC_ACTION_REGISTRY.filter(
        (action) =>
            action.category !== "navigate" ||
            !action.route ||
            !APP_ROUTE_SET.has(action.route)
    ),
];

function actionTargetKey(action: NexoraAction) {
    return action.route ? `route:${action.route}` : `action:${action.id}`;
}

/**
 * The registry keeps rich intent aliases for search and future automation, but
 * the command palette must show each real outcome only once. Actions pointing
 * to the same route are consolidated into the first canonical entry while
 * their labels, descriptions, and keywords remain searchable.
 */
export function consolidateActionsByTarget(actions: NexoraAction[]): NexoraAction[] {
    const consolidated = new Map<string, NexoraAction>();

    for (const action of actions) {
        const key = actionTargetKey(action);
        const existing = consolidated.get(key);

        if (!existing) {
            consolidated.set(key, { ...action, keywords: [...action.keywords] });
            continue;
        }

        existing.keywords = Array.from(new Set([
            ...existing.keywords,
            action.label,
            action.description,
            ...action.keywords,
        ]));
    }

    return Array.from(consolidated.values());
}

export const COMMAND_ACTIONS = consolidateActionsByTarget(ACTION_REGISTRY);


export const CATEGORY_LABELS: Record<ActionCategory, string> = {
    navigate: "Go to",
    student: "Students",
    staff: "Staff",
    content: "Content",
    media: "Media & Publishing",
    library: "Books",
    settings: "Settings",
    system: "System",
};
