const ACCOUNT_ROLES = ["SYSTEM_ADMIN", "ORG_ADMIN", "MEMBER"] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

const MEMBER_PERSONAS = [
  "STUDENT",
  "TEACHER",
  "PARENT",
  "HELPER",
  "STAFF",
  "COORDINATOR",
  "CONTENT_CREATOR",
  "DRIVER",
  "OTHER",
] as const;

export type MemberPersona = (typeof MEMBER_PERSONAS)[number];

type RoleOption = {
  role: AccountRole;
  label: string;
  description: string;
  home: string;
};

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: "SYSTEM_ADMIN",
    label: "System admin",
    description: "Platform, organizations, users, services, and global applications.",
    home: "/admin/dashboard",
  },
  {
    role: "ORG_ADMIN",
    label: "Organization admin",
    description: "Institute profile, people, permissions, tools, and daily operations.",
    home: "/org",
  },
  {
    role: "MEMBER",
    label: "Member",
    description: "Students, teachers, parents, helpers, staff, and other invited people.",
    home: "/member",
  },
];

const MEMBER_PERSONA_OPTIONS: Array<{
  value: MemberPersona;
  label: string;
  description: string;
}> = [
  { value: "STUDENT", label: "Student", description: "Learning, books, timetable, attendance, and assigned work." },
  { value: "TEACHER", label: "Teacher", description: "Classes, attendance, content, timetable, and follow-ups." },
  { value: "PARENT", label: "Parent", description: "Student progress, attendance, transport, notices, and communication." },
  { value: "HELPER", label: "Helper", description: "Assigned operational tasks, attendance, transport, and support work." },
  { value: "STAFF", label: "Staff", description: "Institute operations and tools granted by an organization admin." },
  { value: "COORDINATOR", label: "Coordinator", description: "Classes, people, schedules, tasks, and cross-team follow-ups." },
  { value: "CONTENT_CREATOR", label: "Content creator", description: "Documents, media, slides, books, and publishing workflows." },
  { value: "DRIVER", label: "Driver", description: "Routes, assigned trips, attendance, and transport updates." },
  { value: "OTHER", label: "Other member", description: "A focused workspace assembled from explicitly granted applications." },
];

const PERSONA_ALIASES: Record<string, MemberPersona> = {
  FACULTY: "TEACHER",
  CLASS_TEACHER: "TEACHER",
  SUBJECT_TEACHER: "TEACHER",
  SUPPORT_STAFF: "HELPER",
  ASSISTANT: "HELPER",
  GUARDIAN: "PARENT",
  PRINCIPAL: "STAFF",
  DIRECTOR: "STAFF",
  MANAGER: "STAFF",
  STORE_MANAGER: "STAFF",
};

export const PERSONA_TOOL_PRIORITIES: Record<MemberPersona, string[]> = {
  STUDENT: ["library", "timetable", "attendance", "task-followups", "whiteboard"],
  TEACHER: ["classes", "attendance", "timetable", "task-followups", "pdf-to-pdf", "slides", "library", "whiteboard"],
  PARENT: ["school-app", "attendance", "transport", "students"],
  HELPER: ["task-followups", "attendance", "transport"],
  STAFF: ["members", "students", "classes", "attendance", "transport", "task-followups"],
  COORDINATOR: ["classes", "timetable", "members", "students", "attendance", "task-followups"],
  CONTENT_CREATOR: ["documents-media", "pdf-to-pdf", "slides", "media-studio", "media-gallery", "media-scheduler", "youtube", "youtube-comments", "youtube-polls", "whatsapp", "telegram", "instagram", "facebook", "x", "library", "whiteboard", "streaming-recording"],
  DRIVER: ["transport", "attendance", "task-followups"],
  OTHER: [],
};

export function isAccountRole(value: unknown): value is AccountRole {
  return typeof value === "string" && ACCOUNT_ROLES.includes(value as AccountRole);
}

export function normalizeMemberPersona(value: unknown): MemberPersona {
  const normalized = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  if (MEMBER_PERSONAS.includes(normalized as MemberPersona)) {
    return normalized as MemberPersona;
  }

  return PERSONA_ALIASES[normalized] || "OTHER";
}

export function getRoleHome(role: unknown, onboardingDone = true): string {
  if (role === "SYSTEM_ADMIN") return "/admin/dashboard";
  if (role === "ORG_ADMIN") return onboardingDone ? "/org" : "/onboarding/org";
  return onboardingDone ? "/member" : "/onboarding/member";
}

export function getRoleLabel(role: unknown): string {
  return ROLE_OPTIONS.find((option) => option.role === role)?.label || "Member";
}

export function getPersonaLabel(persona: unknown): string {
  const normalized = normalizeMemberPersona(persona);
  return MEMBER_PERSONA_OPTIONS.find((option) => option.value === normalized)?.label || "Member";
}

export function sortToolsForPersona(toolIds: string[], persona: unknown): string[] {
  const normalized = normalizeMemberPersona(persona);
  const priority = PERSONA_TOOL_PRIORITIES[normalized];
  const rank = new Map(priority.map((toolId, index) => [toolId, index]));

  return [...toolIds].sort((left, right) => {
    const leftRank = rank.get(left) ?? Number.MAX_SAFE_INTEGER;
    const rightRank = rank.get(right) ?? Number.MAX_SAFE_INTEGER;
    return leftRank - rightRank || left.localeCompare(right);
  });
}
