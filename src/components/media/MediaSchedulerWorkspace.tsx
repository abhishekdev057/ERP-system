"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Facebook,
  ImageIcon,
  Instagram,
  LayoutGrid,
  Link2,
  LoaderCircle,
  MessageCircle,
  PauseCircle,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Video,
  Youtube,
} from "lucide-react";
import toast from "react-hot-toast";
import { StudioWorkspaceHero } from "@/components/content-studio/StudioWorkspaceHero";
import { OrganizationAssetPicker } from "@/components/media/OrganizationAssetPicker";

type ScheduleStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "PAUSED";
type SchedulePlatform =
  "instagram" | "facebook" | "youtube" | "whatsapp" | "telegram" | "generic";

type ScheduledAsset = {
  id: string;
  prompt: string;
  type: "image" | "video" | "video_plan";
  mode: string;
  assetUrl: string | null;
  createdAt: string;
};

type MediaScheduleItem = {
  id: string;
  title: string;
  description: string;
  platform: SchedulePlatform;
  status: ScheduleStatus;
  scheduledFor: string;
  timezone: string;
  metadata?: {
    campaign?: string;
    slotLabel?: string;
    assetKeys?: string[];
  };
  createdAt: string;
  updatedAt: string;
  generatedMediaId: string | null;
  generatedMedia: ScheduledAsset | null;
};

type SchedulerStats = {
  scheduledCount: number;
  publishedCount: number;
  pausedCount: number;
  attachedAssetCount: number;
};

type PlannerDraft = {
  title: string;
  description: string;
  platform: SchedulePlatform;
  status: ScheduleStatus;
  scheduledFor: string;
  timezone: string;
  generatedMediaId: string | null;
  campaign: string;
  slotLabel: string;
  assetKeys: string[];
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const PLATFORM_META: Record<
  SchedulePlatform,
  {
    label: string;
    icon: typeof Instagram;
    tone: string;
  }
> = {
  instagram: {
    label: "Instagram",
    icon: Instagram,
    tone: "border-pink-200 bg-pink-50 text-pink-700",
  },
  facebook: {
    label: "Facebook",
    icon: Facebook,
    tone: "border-marigold-200 bg-marigold-50 text-marigold-700",
  },
  youtube: {
    label: "YouTube",
    icon: Youtube,
    tone: "border-rose-200 bg-rose-50 text-rose-700",
  },
  whatsapp: {
    label: "WhatsApp",
    icon: MessageCircle,
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  telegram: {
    label: "Telegram",
    icon: Send,
    tone: "border-marigold-200 bg-marigold-50 text-marigold-700",
  },
  generic: {
    label: "General",
    icon: Sparkles,
    tone: "border-slate-200 bg-slate-50 text-slate-700",
  },
};

const STATUS_META: Record<
  ScheduleStatus,
  {
    label: string;
    tone: string;
    icon: typeof Clock3;
  }
> = {
  DRAFT: {
    label: "Draft",
    tone: "border-slate-200 bg-slate-50 text-slate-700",
    icon: LayoutGrid,
  },
  SCHEDULED: {
    label: "Scheduled",
    tone: "border-marigold-200 bg-marigold-50 text-marigold-700",
    icon: Clock3,
  },
  PUBLISHED: {
    label: "Published",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  PAUSED: {
    label: "Paused",
    tone: "border-amber-200 bg-amber-50 text-amber-700",
    icon: PauseCircle,
  },
};

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, diff: number) {
  return new Date(date.getFullYear(), date.getMonth() + diff, 1);
}

function addDays(date: Date, diff: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + diff);
  return next;
}

function startOfWeek(date: Date) {
  const start = new Date(date);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildCalendarRange(month: Date) {
  const first = startOfMonth(month);
  const gridStart = addDays(first, -((first.getDay() + 6) % 7));
  const gridDays = Array.from({ length: 42 }, (_, index) =>
    addDays(gridStart, index),
  );
  return {
    from: gridDays[0],
    to: addDays(gridDays[gridDays.length - 1], 1),
    days: gridDays,
  };
}

function monthTitle(date: Date) {
  return date.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function dateLabel(dateKey: string) {
  const parsed = new Date(`${dateKey}T00:00:00`);
  return parsed.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "short",
  });
}

function toDateTimeInputValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function createDraft(
  dateKey: string,
  asset?: ScheduledAsset | null,
): PlannerDraft {
  return {
    title: asset
      ? `${asset.prompt.slice(0, 64)}${asset.prompt.length > 64 ? "…" : ""}`
      : "",
    description: "",
    platform: "generic",
    status: "DRAFT",
    scheduledFor: `${dateKey}T10:00`,
    timezone:
      Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
    generatedMediaId: asset?.id || null,
    campaign: "",
    slotLabel: "",
    assetKeys: [],
  };
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sameDay(item: MediaScheduleItem, dateKey: string) {
  return formatDateKey(new Date(item.scheduledFor)) === dateKey;
}

function itemSort(a: MediaScheduleItem, b: MediaScheduleItem) {
  return (
    new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime()
  );
}

function LoadingSurface() {
  return (
    <div className="rounded-[34px] border border-marigold-100 bg-[linear-gradient(160deg,#ffffff,#f8fbff)] p-10 shadow-[0_28px_80px_-40px_rgba(15,23,42,0.34)]">
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-[28px] border border-marigold-100 bg-white shadow-[0_20px_50px_-26px_rgba(59,130,246,0.32)]">
          <LoaderCircle className="h-8 w-8 animate-spin text-marigold-500" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-marigold-600">
            Scheduler Booting
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Loading calendar, media assets, and publishing schedule.
          </p>
        </div>
      </div>
    </div>
  );
}

export function MediaSchedulerWorkspace() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role || "MEMBER";
  const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
    ? ((session?.user as any)?.allowedTools as string[])
    : [];

  const hasAccess =
    role === "SYSTEM_ADMIN" ||
    role === "ORG_ADMIN" ||
    allowedTools.includes("media-studio");

  const today = useMemo(() => new Date(), []);
  const [activeMonth, setActiveMonth] = useState(startOfMonth(today));
  const [selectedDateKey, setSelectedDateKey] = useState(formatDateKey(today));
  // Below xl the three panes don't fit side by side; this picks which one shows.
  const [mobilePane, setMobilePane] = useState<"calendar" | "agenda" | "planner">("agenda");
  const [items, setItems] = useState<MediaScheduleItem[]>([]);
  const [recentAssets, setRecentAssets] = useState<ScheduledAsset[]>([]);
  const [stats, setStats] = useState<SchedulerStats>({
    scheduledCount: 0,
    publishedCount: 0,
    pausedCount: 0,
    attachedAssetCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationScope, setGenerationScope] = useState<
    "day" | "week" | "month" | "custom"
  >("day");
  const [generationDates, setGenerationDates] = useState<string[]>([
    formatDateKey(today),
  ]);
  const [generationBrief, setGenerationBrief] = useState("");
  const [generationSlots, setGenerationSlots] = useState(1);
  const [generationIdeas, setGenerationIdeas] = useState<Record<string, string[]>>({});
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [plannerDraft, setPlannerDraft] = useState<PlannerDraft>(
    createDraft(formatDateKey(today)),
  );

  const calendarRange = useMemo(
    () => buildCalendarRange(activeMonth),
    [activeMonth],
  );
  const dayMap = useMemo(() => {
    const bucket = new Map<string, MediaScheduleItem[]>();
    for (const item of items) {
      const key = formatDateKey(new Date(item.scheduledFor));
      const current = bucket.get(key) || [];
      current.push(item);
      bucket.set(key, current.sort(itemSort));
    }
    return bucket;
  }, [items]);

  const selectedDayItems = useMemo(
    () => [...(dayMap.get(selectedDateKey) || [])].sort(itemSort),
    [dayMap, selectedDateKey],
  );

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId) || null,
    [items, selectedItemId],
  );

  const dueThisWeek = useMemo(() => {
    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    const end = addDays(start, 7);
    return items.filter((item) => {
      const scheduled = new Date(item.scheduledFor);
      return (
        scheduled >= start && scheduled < end && item.status !== "PUBLISHED"
      );
    }).length;
  }, [items, today]);

  const linkedAssetRate = stats.scheduledCount
    ? Math.round((stats.attachedAssetCount / Math.max(items.length, 1)) * 100)
    : 0;

  const loadScheduler = async () => {
    if (items.length) setRefreshing(true);
    else setLoading(true);
    try {
      const params = new URLSearchParams({
        from: calendarRange.from.toISOString(),
        to: calendarRange.to.toISOString(),
      });
      const response = await fetch(
        `/api/content-studio/media-scheduler?${params.toString()}`,
        {
          cache: "no-store",
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to load scheduler.");
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setRecentAssets(
        Array.isArray(data.recentAssets) ? data.recentAssets : [],
      );
      setStats(
        data.stats || {
          scheduledCount: 0,
          publishedCount: 0,
          pausedCount: 0,
          attachedAssetCount: 0,
        },
      );
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to load scheduler workspace.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!hasAccess) return;
    void loadScheduler();
  }, [hasAccess, activeMonth]);

  useEffect(() => {
    if (!selectedItem) return;
    setPlannerDraft({
      title: selectedItem.title,
      description: selectedItem.description || "",
      platform: selectedItem.platform,
      status: selectedItem.status,
      scheduledFor: toDateTimeInputValue(selectedItem.scheduledFor),
      timezone: selectedItem.timezone || "Asia/Kolkata",
      generatedMediaId: selectedItem.generatedMediaId,
      campaign: selectedItem.metadata?.campaign || "",
      slotLabel: selectedItem.metadata?.slotLabel || "",
      assetKeys: selectedItem.metadata?.assetKeys || [],
    });
  }, [selectedItem]);

  const startCreate = (
    dateKey = selectedDateKey,
    asset?: ScheduledAsset | null,
  ) => {
    setSelectedItemId(null);
    setSelectedDateKey(dateKey);
    setPlannerDraft(createDraft(dateKey, asset));
  };

  const handleSave = async () => {
    if (!plannerDraft.title.trim()) {
      toast.error("Planner title is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: plannerDraft.title,
        description: plannerDraft.description,
        platform: plannerDraft.platform,
        status: plannerDraft.status,
        scheduledFor: new Date(plannerDraft.scheduledFor).toISOString(),
        timezone: plannerDraft.timezone,
        generatedMediaId: plannerDraft.generatedMediaId,
        metadata: {
          campaign: plannerDraft.campaign,
          slotLabel: plannerDraft.slotLabel,
          assetKeys: plannerDraft.assetKeys,
        },
      };

      const response = await fetch(
        selectedItemId
          ? `/api/content-studio/media-scheduler/${selectedItemId}`
          : "/api/content-studio/media-scheduler",
        {
          method: selectedItemId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to save schedule item.");
      }

      const nextItem = data.item as MediaScheduleItem;
      setItems((prev) => {
        const merged = selectedItemId
          ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
          : [...prev, nextItem];
        return merged.sort(itemSort);
      });
      setSelectedItemId(nextItem.id);
      setSelectedDateKey(formatDateKey(new Date(nextItem.scheduledFor)));
      toast.success(
        selectedItemId
          ? "Schedule item updated."
          : "Added to publishing calendar.",
      );
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to save planner item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItemId) return;
    setSaving(true);
    try {
      const response = await fetch(
        `/api/content-studio/media-scheduler/${selectedItemId}`,
        {
          method: "DELETE",
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to delete schedule item.");
      }
      setItems((prev) => prev.filter((item) => item.id !== selectedItemId));
      setSelectedItemId(null);
      startCreate(selectedDateKey);
      toast.success("Schedule item removed.");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Failed to delete planner item.");
    } finally {
      setSaving(false);
    }
  };

  const quickStatusUpdate = async (
    item: MediaScheduleItem,
    status: ScheduleStatus,
  ) => {
    try {
      const response = await fetch(
        `/api/content-studio/media-scheduler/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            title: item.title,
            description: item.description,
            platform: item.platform,
            scheduledFor: item.scheduledFor,
            timezone: item.timezone,
            generatedMediaId: item.generatedMediaId,
            metadata: item.metadata || {},
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to update status.");
      }
      setItems((prev) =>
        prev.map((entry) => (entry.id === item.id ? data.item : entry)),
      );
    } catch (error: any) {
      toast.error(error.message || "Status update failed.");
    }
  };

  useEffect(() => {
    setStats({
      scheduledCount: items.filter((item) => item.status === "SCHEDULED")
        .length,
      publishedCount: items.filter((item) => item.status === "PUBLISHED")
        .length,
      pausedCount: items.filter((item) => item.status === "PAUSED").length,
      attachedAssetCount: items.filter((item) => Boolean(item.generatedMediaId))
        .length,
    });
  }, [items]);

  const resolvedGenerationDates = useMemo(() => {
    if (generationScope === "day") return [selectedDateKey];
    if (generationScope === "week") {
      const start = startOfWeek(new Date(`${selectedDateKey}T12:00:00`));
      return Array.from({ length: 7 }, (_, index) =>
        formatDateKey(addDays(start, index)),
      );
    }
    if (generationScope === "month") {
      return calendarRange.days
        .filter((day) => day.getMonth() === activeMonth.getMonth())
        .map(formatDateKey);
    }
    return generationDates;
  }, [
    activeMonth,
    calendarRange.days,
    generationDates,
    generationScope,
    selectedDateKey,
  ]);

  const toggleGenerationDate = (dateKey: string) => {
    setGenerationDates((current) =>
      current.includes(dateKey)
        ? current.filter((value) => value !== dateKey)
        : [...current, dateKey].sort(),
    );
  };

  const ideaFor = (dateKey: string, slot: number) =>
    generationIdeas[dateKey]?.[slot] || "";

  const updateIdea = (dateKey: string, slot: number, value: string) => {
    setGenerationIdeas((current) => {
      const next = [...(current[dateKey] || [])];
      next[slot] = value;
      return { ...current, [dateKey]: next };
    });
  };

  const generateCalendarPosts = async () => {
    if (!resolvedGenerationDates.length)
      return toast.error("Choose at least one date.");
    setGenerating(true);
    try {
      const response = await fetch(
        "/api/content-studio/media-scheduler/generate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dates: resolvedGenerationDates,
            slotsPerDay: generationSlots,
            brief: generationBrief,
            ideas: resolvedGenerationDates.flatMap((date) =>
              Array.from({ length: generationSlots }, (_, slot) => ({
                date,
                slot: slot + 1,
                idea: ideaFor(date, slot),
              })),
            ),
            timezone:
              Intl.DateTimeFormat().resolvedOptions().timeZone ||
              "Asia/Kolkata",
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(data.error || "Failed to generate calendar posts.");
      const generatedItems = (
        Array.isArray(data.items) ? data.items : []
      ) as MediaScheduleItem[];
      setItems((current) => [...current, ...generatedItems].sort(itemSort));
      setShowGenerator(false);
      setSelectedDateKey(resolvedGenerationDates[0]);
      toast.success(
        `${generatedItems.length} content drafts added without reloading. Review them, then choose platforms and schedule.`,
      );
    } catch (error: any) {
      toast.error(error.message || "Failed to generate calendar posts.");
    } finally {
      setGenerating(false);
    }
  };

  if (!hasAccess) {
    return (
      <div className="surface p-10 text-center">
        <h2 className="heading-xl">Media Scheduler Access Required</h2>
        <p className="mt-2 text-sm text-slate-500">
          Ask your workspace admin to grant `media-studio` access.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="page-container page-container-studio">
        <LoadingSurface />
      </div>
    );
  }

  return (
    <div className="page-container page-container-studio">
      <StudioWorkspaceHero
        theme="media"
        eyebrow="Institute Suite · Scheduler"
        title="Media Scheduler"
        description="Schedule generated media into a publishing calendar."
        highlights={[
          "Calendar view",
          "Linked media assets",
          "Publishing rhythm",
        ]}
        actions={[
          {
            href: "/content-studio/media",
            label: "Back to Media Studio",
            tone: "primary",
          },
          { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
        ]}
        compact
        helperText="Link generated assets to slots, or plan slots before the creative is ready."
      />

      <div className="mb-6 flex h-[calc(100dvh-112px)] min-h-[520px] flex-col overflow-hidden rounded-[32px] md:h-[85vh] md:min-h-[640px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
        {/* Header bar */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-100 px-3 py-3 sm:px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-marigold-500 text-white">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
              Publishing Calendar
            </p>
            <p className="text-sm font-bold text-slate-900">Media Scheduler</p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <span className="rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-[11px] font-semibold text-marigold-700">
              {stats.scheduledCount} scheduled
            </span>
            <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              {stats.publishedCount} published
            </span>
            <span className="rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
              {dueThisWeek} due this week
            </span>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {refreshing ? (
              <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" />
            ) : null}
            <button
              type="button"
              onClick={() => {
                setGenerationDates([selectedDateKey]);
                setShowGenerator(true);
              }}
              className="btn btn-secondary text-xs"
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              Generate plan
            </button>
            <button
              type="button"
              onClick={() => {
                startCreate(selectedDateKey);
                setMobilePane("planner");
              }}
              className="btn btn-primary text-xs"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Slot
            </button>
          </div>
        </div>

        {/* Pane switcher for screens too narrow for all three panes */}
        <div className="flex shrink-0 border-b border-slate-100 bg-white px-3 py-2 xl:hidden">
          <div className="inline-flex w-full rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:w-auto">
            {([
              { id: "calendar", label: "Calendar", className: "md:hidden" },
              { id: "agenda", label: "Day agenda", className: "" },
              { id: "planner", label: "Planner", className: "" },
            ] as const).map((pane) => {
              const active = mobilePane === pane.id;
              // On tablets the calendar is always visible, so "calendar" means
              // the agenda fills the right-hand side.
              const tabletActive = pane.id === "agenda" && mobilePane === "calendar";
              return (
                <button
                  key={pane.id}
                  type="button"
                  onClick={() => setMobilePane(pane.id)}
                  aria-pressed={active}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition md:flex-none ${pane.className} ${active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"} ${tabletActive ? "md:bg-white md:text-slate-900 md:shadow-sm" : ""}`}
                >
                  {pane.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-column body */}
        <div className="flex flex-1 overflow-hidden">
          {/* LEFT: Calendar (260px) */}
          <div className={`${mobilePane === "calendar" ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-[#f4f6f8] md:flex md:w-[260px] md:overflow-hidden`}>
            {/* Month nav */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/70 px-3 py-2.5">
              <button
                type="button"
                onClick={() => setActiveMonth(addMonths(activeMonth, -1))}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveMonth(startOfMonth(new Date()));
                  setSelectedDateKey(formatDateKey(new Date()));
                }}
                className="flex-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {monthTitle(activeMonth)}
              </button>
              <button
                type="button"
                onClick={() => setActiveMonth(addMonths(activeMonth, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {/* Weekday labels */}
            <div className="grid shrink-0 grid-cols-7 border-b border-slate-200/70 px-2 py-1.5">
              {WEEKDAY_LABELS.map((label) => (
                <div
                  key={label}
                  className="text-center text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400"
                >
                  {label}
                </div>
              ))}
            </div>
            {/* Calendar grid */}
            <div className="flex-1 overflow-y-auto px-2 py-2">
              <div className="grid grid-cols-7 gap-0.5">
                {calendarRange.days.map((day) => {
                  const dateKey = formatDateKey(day);
                  const itemsForDay = dayMap.get(dateKey) || [];
                  const inActiveMonth =
                    day.getMonth() === activeMonth.getMonth();
                  const isSelected = dateKey === selectedDateKey;
                  const isToday = dateKey === formatDateKey(new Date());

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(dateKey);
                        setMobilePane("agenda");
                        if (!selectedItemId) {
                          setPlannerDraft((current) => ({
                            ...current,
                            scheduledFor: current.scheduledFor.startsWith(
                              dateKey,
                            )
                              ? current.scheduledFor
                              : `${dateKey}T10:00`,
                          }));
                        }
                      }}
                      className={`relative flex flex-col items-center rounded-xl px-0.5 py-1.5 transition ${
                        isSelected
                          ? "bg-marigold-500 text-white shadow-sm"
                          : isToday
                            ? "bg-marigold-50 text-marigold-700"
                            : "text-slate-700 hover:bg-slate-200/60"
                      } ${!inActiveMonth ? "opacity-35" : ""}`}
                    >
                      <span className="text-[12px] font-semibold leading-none">
                        {day.getDate()}
                      </span>
                      {itemsForDay.length > 0 ? (
                        <span
                          className={`mt-1 h-1.5 w-1.5 rounded-full ${isSelected ? "bg-white/80" : "bg-marigold-400"}`}
                        />
                      ) : (
                        <span className="mt-1 h-1.5 w-1.5" />
                      )}
                      {itemsForDay.length > 1 ? (
                        <span
                          className={`text-[9px] font-bold leading-none ${isSelected ? "text-white/80" : "text-marigold-500"}`}
                        >
                          {itemsForDay.length}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
            {/* Stats at bottom */}
            <div className="shrink-0 space-y-1.5 border-t border-slate-200/70 p-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500">
                  Asset attach rate
                </span>
                <span className="text-[13px] font-bold text-slate-900">
                  {linkedAssetRate}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500">
                  Paused
                </span>
                <span className="text-[13px] font-bold text-amber-700">
                  {stats.pausedCount}
                </span>
              </div>
            </div>
          </div>

          {/* CENTER: Day Agenda (flex-1) */}
          <div className={`${mobilePane === "agenda" ? "flex" : mobilePane === "calendar" ? "hidden md:flex" : "hidden"} min-w-0 flex-1 flex-col overflow-hidden xl:flex`}>
            {/* Day header */}
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                  Day View
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {dateLabel(selectedDateKey)}
                </p>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
                {selectedDayItems.length} slot
                {selectedDayItems.length !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={() => {
                  startCreate(selectedDateKey);
                  setMobilePane("planner");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-marigold-200 bg-marigold-50 px-3 py-1.5 text-xs font-semibold text-marigold-700 transition hover:bg-marigold-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Slot
              </button>
            </div>
            {/* Scrollable agenda */}
            <div className="flex-1 overflow-y-auto p-4">
              {selectedDayItems.length ? (
                <div className="space-y-3">
                  {selectedDayItems.map((item) => {
                    const platform =
                      PLATFORM_META[item.platform] || PLATFORM_META.generic;
                    const status =
                      STATUS_META[item.status] || STATUS_META.DRAFT;
                    const PlatformIcon = platform.icon;
                    const StatusIcon = status.icon;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-[24px] border p-4 transition ${
                          selectedItemId === item.id
                            ? "border-marigold-300 bg-marigold-50/60"
                            : "border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${platform.tone}`}
                              >
                                <PlatformIcon className="h-3.5 w-3.5" />
                                {platform.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${status.tone}`}
                              >
                                <StatusIcon className="h-3.5 w-3.5" />
                                {status.label}
                              </span>
                            </div>
                            <h4 className="mt-3 text-base font-semibold text-slate-950">
                              {item.title}
                            </h4>
                            <p className="mt-1 text-sm text-slate-500">
                              {formatTime(item.scheduledFor)} · {item.timezone}
                            </p>
                            {item.description ? (
                              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                {item.description}
                              </p>
                            ) : null}
                            {item.generatedMedia ? (
                              <p className="mt-2 text-xs font-medium text-marigold-700">
                                Linked:{" "}
                                {item.generatedMedia.prompt.slice(0, 72)}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItemId(item.id);
                              setMobilePane("planner");
                            }}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.status !== "PUBLISHED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                quickStatusUpdate(item, "PUBLISHED")
                              }
                              className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                            >
                              Mark Published
                            </button>
                          ) : null}
                          {item.status !== "PAUSED" ? (
                            <button
                              type="button"
                              onClick={() => quickStatusUpdate(item, "PAUSED")}
                              className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100"
                            >
                              Pause
                            </button>
                          ) : null}
                          {item.status !== "SCHEDULED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                quickStatusUpdate(item, "SCHEDULED")
                              }
                              className="rounded-full border border-marigold-200 bg-marigold-50 px-3 py-1 text-[11px] font-semibold text-marigold-700 transition hover:bg-marigold-100"
                            >
                              Resume
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-slate-200 bg-slate-50">
                    <CalendarDays className="h-7 w-7 text-slate-300" />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-slate-500">
                    No slots for this day
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Use the planner on the right to add one.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Planner form (320px) */}
          <div className={`${mobilePane === "planner" ? "flex flex-1" : "hidden"} w-full min-w-0 flex-col overflow-hidden border-l border-slate-100 bg-[#f4f6f8] xl:flex xl:w-[320px] xl:flex-none xl:shrink-0`}>
            {/* Planner header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-200/70 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                  Planner Desk
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {selectedItemId ? "Edit Slot" : "New Slot"}
                </p>
              </div>
              {selectedItemId ? (
                <button
                  type="button"
                  onClick={() => startCreate(selectedDateKey)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Clear
                </button>
              ) : null}
            </div>
            {/* Scrollable planner form */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Title
                  </label>
                  <input
                    value={plannerDraft.title}
                    onChange={(event) =>
                      setPlannerDraft((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                    placeholder="Slot title..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      Platform
                    </label>
                    <select
                      value={plannerDraft.platform}
                      onChange={(event) =>
                        setPlannerDraft((current) => ({
                          ...current,
                          platform: event.target.value as SchedulePlatform,
                        }))
                      }
                      className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                    >
                      {Object.entries(PLATFORM_META).map(([key, value]) => (
                        <option key={key} value={key}>
                          {value.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      Status
                    </label>
                    <select
                      value={plannerDraft.status}
                      onChange={(event) =>
                        setPlannerDraft((current) => ({
                          ...current,
                          status: event.target.value as ScheduleStatus,
                        }))
                      }
                      className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                    >
                      {Object.entries(STATUS_META).map(([key, value]) => (
                        <option key={key} value={key}>
                          {value.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Schedule Time
                  </label>
                  <input
                    type="datetime-local"
                    value={plannerDraft.scheduledFor}
                    onChange={(event) =>
                      setPlannerDraft((current) => ({
                        ...current,
                        scheduledFor: event.target.value,
                      }))
                    }
                    className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Timezone
                  </label>
                  <input
                    value={plannerDraft.timezone}
                    onChange={(event) =>
                      setPlannerDraft((current) => ({
                        ...current,
                        timezone: event.target.value,
                      }))
                    }
                    className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                    placeholder="Asia/Kolkata"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      Campaign
                    </label>
                    <input
                      value={plannerDraft.campaign}
                      onChange={(event) =>
                        setPlannerDraft((current) => ({
                          ...current,
                          campaign: event.target.value,
                        }))
                      }
                      className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                      placeholder="Campaign name"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      Slot Label
                    </label>
                    <input
                      value={plannerDraft.slotLabel}
                      onChange={(event) =>
                        setPlannerDraft((current) => ({
                          ...current,
                          slotLabel: event.target.value,
                        }))
                      }
                      className="w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                      placeholder="Evening drop"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Notes
                  </label>
                  <textarea
                    value={plannerDraft.description}
                    onChange={(event) =>
                      setPlannerDraft((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    className="min-h-[72px] w-full rounded-[16px] border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-marigold-300 focus:ring-3 focus:ring-marigold-100"
                    placeholder="Notes for this slot..."
                  />
                </div>

                {/* Linked asset row */}
                <div className="rounded-[18px] border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Linked Asset
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2">
                    {plannerDraft.generatedMediaId
                      ? recentAssets
                          .find(
                            (asset) =>
                              asset.id === plannerDraft.generatedMediaId,
                          )
                          ?.prompt.slice(0, 48) || "Asset linked"
                      : "No asset attached"}
                  </p>
                  {plannerDraft.generatedMediaId ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerDraft((current) => ({
                          ...current,
                          generatedMediaId: null,
                        }))
                      }
                      className="mt-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      Clear link
                    </button>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <p className="text-xs text-slate-500">{plannerDraft.assetKeys.length ? `${plannerDraft.assetKeys.length} institute asset${plannerDraft.assetKeys.length === 1 ? "" : "s"} selected` : "No institute gallery asset selected"}</p>
                    <button type="button" onClick={() => setAssetPickerOpen(true)} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Choose assets</button>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="btn btn-primary flex-1 text-xs"
                  >
                    {saving ? (
                      <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : null}
                    {selectedItemId ? "Update" : "Save"}
                  </button>
                  {selectedItemId ? (
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={saving}
                      className="btn btn-ghost text-xs"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>

                {/* Recent assets to link */}
                {recentAssets.length > 0 ? (
                  <div className="pt-2">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      Link an Asset
                    </p>
                    <div className="space-y-2">
                      {recentAssets.slice(0, 6).map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() =>
                            setPlannerDraft((current) => ({
                              ...current,
                              title: current.title || asset.prompt.slice(0, 64),
                              generatedMediaId: asset.id,
                            }))
                          }
                          className={`flex w-full items-start gap-2.5 rounded-[18px] border p-2.5 text-left transition ${
                            plannerDraft.generatedMediaId === asset.id
                              ? "border-marigold-300 bg-marigold-50"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-slate-200 bg-slate-100">
                            {asset.assetUrl && asset.type === "image" ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={asset.assetUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : asset.type === "video" ? (
                              <Video className="h-4 w-4 text-slate-500" />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[11px] font-semibold text-slate-900">
                              {asset.prompt}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-500">
                              {asset.type === "video" ? "Video" : "Image"} ·{" "}
                              {new Date(asset.createdAt).toLocaleDateString(
                                "en-IN",
                                { day: "2-digit", month: "short" },
                              )}
                            </p>
                          </div>
                          <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showGenerator ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
          onMouseDown={() => !generating && setShowGenerator(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-[28px] border border-white/60 bg-white p-5 shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-marigold-600">
                  AI calendar builder
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-950">
                  Choose the period, shape each day, then generate drafts
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review exact included dates and content ideas first. Platforms
                  are selected later, after the drafts are ready.
                </p>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={() => setShowGenerator(false)}
                className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-[1fr_240px]">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {(
                    [
                      { id: "day", label: "This day" },
                      { id: "week", label: "This week" },
                      { id: "month", label: "Full month" },
                      { id: "custom", label: "Custom dates" },
                    ] as const
                  ).map((scope) => (
                    <button
                      key={scope.id}
                      type="button"
                      onClick={() => setGenerationScope(scope.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${generationScope === scope.id ? "border-marigold-300 bg-marigold-50 text-marigold-700" : "border-slate-200 text-slate-600"}`}
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600">
                    Campaign brief
                  </span>
                  <textarea
                    value={generationBrief}
                    onChange={(event) => setGenerationBrief(event.target.value)}
                    className="min-h-28 w-full rounded-2xl border border-slate-200 p-3 text-sm outline-none focus:border-marigold-300"
                    placeholder="Admissions, result celebration, student tips, events… Leave blank for a balanced institute plan."
                  />
                </label>
                <div>
                  <label>
                    <span className="mb-1 block text-xs font-semibold text-slate-600">
                      Posts per day
                    </span>
                    <select
                      value={generationSlots}
                      onChange={(event) =>
                        setGenerationSlots(Number(event.target.value))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    >
                      {[1, 2, 3, 4].map((count) => (
                        <option key={count} value={count}>
                          {count}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">
                  {monthTitle(activeMonth)}
                </p>
                <div className="mt-2 grid grid-cols-7 gap-1">
                  {WEEKDAY_LABELS.map((label) => (
                    <span
                      key={label}
                      className="text-center text-[9px] font-bold text-slate-400"
                    >
                      {label[0]}
                    </span>
                  ))}
                  {calendarRange.days.map((day) => {
                    const key = formatDateKey(day);
                    const chosen = resolvedGenerationDates.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={
                          generationScope !== "custom" ||
                          day.getMonth() !== activeMonth.getMonth()
                        }
                        onClick={() => toggleGenerationDate(key)}
                        className={`rounded-lg py-1 text-[11px] font-semibold ${chosen ? "bg-marigold-500 text-white" : "bg-white text-slate-600"} disabled:opacity-35`}
                      >
                        {day.getDate()}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  <strong>
                    {resolvedGenerationDates.length * generationSlots}
                  </strong>{" "}
                  posts across {resolvedGenerationDates.length} day
                  {resolvedGenerationDates.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-xs font-bold text-slate-800">Included days and content ideas</p><p className="mt-1 text-[11px] text-slate-500">Ideas are optional. Add a direction for any slot, or let AI propose one from institute knowledge.</p></div>
                <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">{resolvedGenerationDates.length} days</span>
              </div>
              <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto md:grid-cols-2">
                {resolvedGenerationDates.map((date) => (
                  <div key={date} className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-bold text-slate-800">{dateLabel(date)} <span className="font-normal text-slate-400">· {date}</span></p>
                    <div className="mt-2 space-y-2">
                      {Array.from({ length: generationSlots }, (_, slot) => (
                        <input key={slot} value={ideaFor(date, slot)} onChange={(event) => updateIdea(date, slot, event.target.value)} placeholder={`Post ${slot + 1}: event, result, tip, student story…`} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-marigold-300" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={generating}
                onClick={() => setShowGenerator(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={generating || !resolvedGenerationDates.length}
                onClick={() => void generateCalendarPosts()}
                className="btn btn-primary"
              >
                {generating ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}{" "}
                {generating ? "Generating drafts…" : "Generate content drafts"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {assetPickerOpen ? (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setAssetPickerOpen(false); }}>
          <div className="w-full max-w-2xl rounded-[26px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between"><div><h2 className="text-base font-bold text-slate-950">Select institute assets</h2><p className="mt-1 text-xs text-slate-500">Logo, students, staff, media gallery, documents, and uploads stay organization-scoped.</p></div><button type="button" onClick={() => setAssetPickerOpen(false)} className="rounded-full border border-slate-200 px-3 py-1 text-xs">Close</button></div>
            <OrganizationAssetPicker value={plannerDraft.assetKeys.at(-1)} onSelect={(asset) => { if (!asset) return; setPlannerDraft((draft) => { const exists = draft.assetKeys.includes(asset.assetKey); return { ...draft, assetKeys: exists ? draft.assetKeys.filter((key) => key !== asset.assetKey) : [...draft.assetKeys, asset.assetKey].slice(-6) }; }); }} />
            <div className="mt-3 flex justify-end"><button type="button" onClick={() => setAssetPickerOpen(false)} className="btn btn-primary text-xs">Use {plannerDraft.assetKeys.length || "no"} assets</button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
