import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
  listAcademicOptions,
  migrateLegacyAcademicRecords,
  parseAcademicRecordPayload,
} from "@/lib/academic-records";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";

export const dynamic = "force-dynamic";

const MODULE_PERMISSIONS: Record<string, string> = {
  classes: "classes",
  batches: "classes",
  transport: "transport",
  omr: "omr-evaluation",
  documents: "library",
  attendance: "attendance",
  timetable: "timetable",
  tasks: "task-followups",
};

const VALID_MODULES = new Set(Object.keys(MODULE_PERMISSIONS));
const MODULE_STATUSES: Record<string, string[]> = {
  classes: ["Active", "Admissions open", "Paused"],
  batches: ["Active", "Admissions open", "Paused"],
  transport: ["On route", "Ready", "Attention"],
  omr: ["Evaluated", "Scanning", "Review needed"],
  documents: ["Indexed", "Processing", "Needs metadata"],
  attendance: ["Recorded", "Open", "Exception"],
  timetable: ["Scheduled", "Substitute set", "Conflict"],
  tasks: ["In progress", "Done", "Blocked"],
};

function validText(value: unknown, maxLength: number) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

type RouteContext = { params: { module: string } };

function hasModuleAccess(
  auth: Awaited<ReturnType<typeof requireSession>>,
  moduleId: string,
) {
  const permission = MODULE_PERMISSIONS[moduleId];
  return (
    auth.role === "SYSTEM_ADMIN" ||
    auth.role === "ORG_ADMIN" ||
    auth.allowedTools.includes(permission)
  );
}

function joinedSecondary(schedule: string | null, room: string | null) {
  return [schedule, room].filter(Boolean).join(" · ");
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSession();
    const moduleId = context.params.module;

    if (!VALID_MODULES.has(moduleId)) {
      return NextResponse.json({ error: "Unknown module" }, { status: 400 });
    }

    if (!hasModuleAccess(auth, moduleId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!auth.organizationId) {
      return NextResponse.json({ records: [] });
    }

    if (moduleId === "classes" || moduleId === "batches") {
      await migrateLegacyAcademicRecords(auth.organizationId);
      const lookups = await listAcademicOptions(auth.organizationId);
      if (moduleId === "classes") {
        const records = await prisma.academicClass.findMany({
          where: { organizationId: auth.organizationId },
          include: { _count: { select: { students: true, batches: true } } },
          orderBy: { createdAt: "desc" },
        });
        return NextResponse.json({
          records: records.map((record) => ({
            id: record.id,
            title: record.name,
            secondary: joinedSecondary(record.schedule, record.room),
            owner: record.teacherName || "",
            status: record.status,
            meta: `${record._count.students} ${record._count.students === 1 ? "student" : "students"} · ${record._count.batches} ${record._count.batches === 1 ? "batch" : "batches"}`,
            metadata: {
              code: record.code,
              description: record.description,
              schedule: record.schedule,
              room: record.room,
              capacity: record.capacity,
            },
          })),
          lookups,
        });
      }

      const records = await prisma.academicBatch.findMany({
        where: { organizationId: auth.organizationId },
        include: {
          academicClass: { select: { id: true, name: true } },
          _count: { select: { students: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({
        records: records.map((record) => ({
          id: record.id,
          title: record.name,
          secondary: joinedSecondary(record.schedule, record.room),
          owner: record.teacherName || "",
          status: record.status,
          meta: `${record._count.students}${record.capacity ? `/${record.capacity}` : ""} students`,
          metadata: {
            code: record.code,
            description: record.description,
            schedule: record.schedule,
            room: record.room,
            capacity: record.capacity,
            classId: record.classId,
            className: record.academicClass.name,
          },
        })),
        lookups,
      });
    }

    if (moduleId === "omr") {
      const records = await prisma.omrTest.findMany({
        where: { organizationId: auth.organizationId },
        include: {
          academicClass: { select: { name: true } },
          academicBatch: { select: { name: true } },
          _count: { select: { results: true, submissions: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({ records });
    }

    const records = await prisma.operationsRecord.findMany({
      where: { organizationId: auth.organizationId, moduleId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ records });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Operations GET error:", error);
    return NextResponse.json(
      { error: "Failed to load records" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSession();
    const moduleId = context.params.module;

    if (!VALID_MODULES.has(moduleId)) {
      return NextResponse.json({ error: "Unknown module" }, { status: 400 });
    }

    if (!hasModuleAccess(auth, moduleId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!auth.organizationId) {
      return NextResponse.json({ error: "No organization" }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (moduleId === "classes" || moduleId === "batches") {
      const payload = parseAcademicRecordPayload(body);
      if (moduleId === "classes") {
        const record = await prisma.academicClass.create({
          data: {
            organizationId: auth.organizationId,
            name: payload.name,
            code: payload.code,
            description: payload.description,
            schedule: payload.schedule,
            room: payload.room,
            teacherName: payload.teacherName,
            capacity: payload.capacity,
            status: payload.status,
          },
          include: { _count: { select: { students: true, batches: true } } },
        });
        void scheduleKnowledgeIndexRefresh(auth.organizationId);
        return NextResponse.json(
          {
            record: {
              id: record.id,
              title: record.name,
              secondary: joinedSecondary(record.schedule, record.room),
              owner: record.teacherName || "",
              status: record.status,
              meta: "0 students · 0 batches",
              metadata: payload,
            },
          },
          { status: 201 },
        );
      }

      if (!payload.classId) {
        return NextResponse.json(
          { error: "Select a class for this batch." },
          { status: 400 },
        );
      }
      const parentClass = await prisma.academicClass.findFirst({
        where: { id: payload.classId, organizationId: auth.organizationId },
        select: { id: true, name: true },
      });
      if (!parentClass) {
        return NextResponse.json(
          { error: "Selected class was not found." },
          { status: 404 },
        );
      }
      const record = await prisma.academicBatch.create({
        data: {
          organizationId: auth.organizationId,
          classId: parentClass.id,
          name: payload.name,
          code: payload.code,
          description: payload.description,
          schedule: payload.schedule,
          room: payload.room,
          teacherName: payload.teacherName,
          capacity: payload.capacity,
          status: payload.status,
        },
        include: { _count: { select: { students: true } } },
      });
      void scheduleKnowledgeIndexRefresh(auth.organizationId);
      return NextResponse.json(
        {
          record: {
            id: record.id,
            title: record.name,
            secondary: joinedSecondary(record.schedule, record.room),
            owner: record.teacherName || "",
            status: record.status,
            meta: `0${record.capacity ? `/${record.capacity}` : ""} students`,
            metadata: { ...payload, className: parentClass.name },
          },
        },
        { status: 201 },
      );
    }

    if (moduleId === "omr") {
      return NextResponse.json(
        { error: "Use the OMR test workflow to create an evaluation." },
        { status: 400 },
      );
    }

    const {
      title,
      secondary = "",
      owner = "",
      status,
      meta = "",
    } = body as Record<string, string>;
    if (!title?.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }
    if (!status?.trim()) {
      return NextResponse.json(
        { error: "Status is required" },
        { status: 400 },
      );
    }
    if (!validText(title, 160)) {
      return NextResponse.json(
        { error: "Title must be between 1 and 160 characters" },
        { status: 400 },
      );
    }
    if (!MODULE_STATUSES[moduleId]?.includes(status.trim())) {
      return NextResponse.json(
        { error: "Status is not valid for this workspace" },
        { status: 400 },
      );
    }
    if (secondary.length > 240 || owner.length > 120 || meta.length > 240) {
      return NextResponse.json(
        { error: "One or more fields exceed the supported length" },
        { status: 400 },
      );
    }

    const record = await prisma.operationsRecord.create({
      data: {
        organizationId: auth.organizationId,
        moduleId,
        title: title.trim(),
        secondary: secondary.trim(),
        owner: owner.trim(),
        status: status.trim(),
        meta: meta.trim(),
      },
    });

    void scheduleKnowledgeIndexRefresh(auth.organizationId);

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Operations POST error:", error);
    return NextResponse.json(
      { error: "Failed to create record" },
      { status: 500 },
    );
  }
}
