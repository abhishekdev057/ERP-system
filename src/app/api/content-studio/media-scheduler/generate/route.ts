import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { recordGeminiUsage } from "@/lib/gemini-usage";
import {
  buildGroundedPrompt,
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";
import { loadMediaKnowledgeContextForPrompt } from "@/lib/media-rag";
import { buildOrganizationCreativeContext } from "@/lib/organization-profile";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function clean(value: unknown, limit = 1200) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function validDateKey(value: unknown) {
  const text = clean(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    !Number.isNaN(new Date(`${text}T12:00:00Z`).getTime())
    ? text
    : null;
}

function zonedDate(dateKey: string, time: string, timezone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const probe = new Date(desiredUtc);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(probe);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  const represented = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
  );
  return new Date(desiredUtc - (represented - desiredUtc));
}

type GeneratedPost = {
  date?: string;
  time?: string;
  title?: string;
  caption?: string;
  campaign?: string;
  contentType?: string;
};

export async function POST(request: NextRequest) {
  try {
    const auth = await enforceToolAccess("media-scheduler");
    if (!auth.organizationId)
      return NextResponse.json(
        { error: "No organization assigned." },
        { status: 400 },
      );
    const body = await request.json().catch(() => ({}));
    const dates = Array.from(
      new Set(
        (Array.isArray(body.dates) ? body.dates : [])
          .map(validDateKey)
          .filter(Boolean),
      ),
    ) as string[];
    const slotsPerDay = Math.max(1, Math.min(4, Number(body.slotsPerDay) || 1));
    const brief = clean(body.brief, 1200);
    const timezone = clean(body.timezone, 80) || "Asia/Kolkata";
    const requestedTimes = (Array.isArray(body.times) ? body.times : [])
      .map((value: unknown) => clean(value, 5))
      .filter((value: string) => /^\d{2}:\d{2}$/.test(value));
    const defaultTimes = ["09:00", "13:00", "18:00", "20:30"];
    const times = Array.from(
      { length: slotsPerDay },
      (_, index) => requestedTimes[index] || defaultTimes[index],
    );
    const ideaMap = new Map<string, string>(
      (Array.isArray(body.ideas) ? body.ideas : []).map((entry: any) => [
        `${validDateKey(entry?.date)}|${Math.max(1, Math.min(4, Number(entry?.slot) || 1))}`,
        clean(entry?.idea, 300),
      ]),
    );

    if (!dates.length || dates.length > 31)
      return NextResponse.json(
        { error: "Choose between 1 and 31 calendar dates." },
        { status: 400 },
      );
    if (dates.length * slotsPerDay > 80)
      return NextResponse.json(
        { error: "Generate at most 80 posts in one batch." },
        { status: 400 },
      );
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
    } catch {
      return NextResponse.json(
        { error: "Unsupported timezone." },
        { status: 400 },
      );
    }

    const organization = await prisma.organization.findUnique({
      where: { id: auth.organizationId },
    });
    if (!organization)
      return NextResponse.json(
        { error: "Organization was not found." },
        { status: 404 },
      );
    const knowledge = await loadMediaKnowledgeContextForPrompt({
      organizationId: auth.organizationId,
      prompt: `${brief || "social media content calendar"} ${dates.join(" ")}`,
    });
    const requestedSlots = dates.flatMap((date) =>
      times.map((time, index) => ({
        date,
        time,
        slot: index + 1,
        idea: ideaMap.get(`${date}|${index + 1}`) || "",
      })),
    );
    const context = [
      buildOrganizationCreativeContext(organization),
      knowledge.knowledgeContext ||
        knowledge.references
          .map(
            (reference) =>
              `[${reference.citationId}] ${reference.title}: ${reference.summary}`,
          )
          .join("\n"),
    ]
      .filter(Boolean)
      .join("\n\n");
    const prompt = buildGroundedPrompt({
      role: "You are Nexora's institute social-media calendar planner.",
      context,
      rules: [
        "Write a platform-neutral content draft in the user's language and style; platform variants are created only after human review.",
        "Use institute names, contacts, people, dates, achievements, and claims only when supported by context.",
        "Create a distinct post for every requested slot; do not omit or add slots.",
        "Do not include citation markers in public captions.",
        "Keep each caption below 900 characters and each title below 100 characters.",
      ],
      outputContract: `Return strict JSON only: {"posts":[{"date":"YYYY-MM-DD","time":"HH:mm","title":"...","caption":"...","contentType":"announcement|student_story|event|tip|result|admission|community|other","campaign":"..."}]}`,
      task: `Create ${requestedSlots.length} social posts for these exact slots:\n${JSON.stringify(requestedSlots)}\nCampaign brief: ${brief || "Build a useful, varied institute content calendar."}`,
    });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
    const genAI = new GoogleGenerativeAI(apiKey);
    let generated: GeneratedPost[] = [];
    let lastError: unknown;
    for (const modelName of Array.from(
      new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]),
    )) {
      try {
        await recordGeminiUsage("assistant_chat");
        const result = await genAI
          .getGenerativeModel({
            model: modelName,
            generationConfig: {
              temperature: 0.6,
              responseMimeType: "application/json",
            },
          })
          .generateContent(prompt);
        const parsed = parseGeminiJson<{ posts?: GeneratedPost[] }>(
          (await result.response).text(),
        );
        generated = Array.isArray(parsed.posts) ? parsed.posts : [];
        if (generated.length) break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!generated.length)
      throw lastError instanceof Error
        ? lastError
        : new Error("AI did not return a content plan.");

    const bySlot = new Map(
      generated.map((post) => [
        `${validDateKey(post.date)}|${clean(post.time, 5)}`,
        post,
      ]),
    );
    const missing = requestedSlots.filter(
      (slot) => !bySlot.has(`${slot.date}|${slot.time}`),
    );
    if (missing.length)
      return NextResponse.json(
        {
          error: `AI plan missed ${missing.length} requested slots. Please retry.`,
        },
        { status: 502 },
      );
    const batchId = crypto.randomUUID();
    const created = await prisma.$transaction(
      requestedSlots.map((slot) => {
        const post = bySlot.get(`${slot.date}|${slot.time}`)!;
        return prisma.mediaScheduleItem.create({
          data: {
            organizationId: auth.organizationId,
            userId: auth.userId,
            title: clean(post.title, 140) || `${organization.name} social post`,
            description: clean(post.caption, 1200),
            platform: "generic",
            status: "DRAFT",
            scheduledFor: zonedDate(slot.date, slot.time, timezone),
            timezone,
            metadata: {
              campaign: clean(post.campaign, 120) || brief.slice(0, 120),
              slotLabel: `AI slot ${slot.slot}`,
              generationBatchId: batchId,
              aiGenerated: true,
              planningStage: "CONTENT_DRAFT",
              contentIdea: slot.idea,
              contentType: clean(post.contentType, 60) || "other",
            },
          },
        });
      }),
    );
    void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({
      success: true,
      count: created.length,
      items: created,
    });
  } catch (error: any) {
    if (error instanceof Response) return error;
    console.error("POST media scheduler generate error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to generate calendar posts." },
      { status: 500 },
    );
  }
}
