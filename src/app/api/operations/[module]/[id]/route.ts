import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { parseAcademicRecordPayload } from "@/lib/academic-records";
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

type RouteContext = { params: { module: string; id: string } };

async function authorizeAndFetch(
  auth: Awaited<ReturnType<typeof requireSession>>,
  moduleId: string,
  id: string,
) {
  const permission = MODULE_PERMISSIONS[moduleId];
  const hasAccess =
    auth.role === "SYSTEM_ADMIN" ||
    auth.role === "ORG_ADMIN" ||
    (permission ? auth.allowedTools.includes(permission) : false);

  if (!hasAccess) {
    throw NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (
    (moduleId === "classes" || moduleId === "batches") &&
    !auth.organizationId
  ) {
    throw NextResponse.json({ error: "No organization" }, { status: 400 });
  }

  if (moduleId === "classes") {
    const record = await prisma.academicClass.findFirst({
      where: { id, organizationId: auth.organizationId as string },
    });
    if (!record)
      throw NextResponse.json({ error: "Class not found" }, { status: 404 });
    return record;
  }

  if (moduleId === "batches") {
    const record = await prisma.academicBatch.findFirst({
      where: { id, organizationId: auth.organizationId as string },
    });
    if (!record)
      throw NextResponse.json({ error: "Batch not found" }, { status: 404 });
    return record;
  }

  const record = await prisma.operationsRecord.findFirst({
    where: { id, organizationId: auth.organizationId ?? undefined, moduleId },
  });

  if (!record) {
    throw NextResponse.json({ error: "Record not found" }, { status: 404 });
  }

  return record;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSession();
    const { module: moduleId, id } = context.params;
    await authorizeAndFetch(auth, moduleId, id);

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      string
    >;
    const { status, title, secondary, owner, meta } = body;

    if (moduleId === "classes" || moduleId === "batches") {
      const existing = await authorizeAndFetch(auth, moduleId, id);
      const payload = parseAcademicRecordPayload({
        ...(existing as Record<string, unknown>),
        ...body,
        name: title ?? (existing as { name?: string }).name,
        schedule:
          secondary ?? (existing as { schedule?: string | null }).schedule,
        teacherName:
          owner ?? (existing as { teacherName?: string | null }).teacherName,
        status: status ?? (existing as { status?: string }).status,
      });

      if (moduleId === "classes") {
        const updated = await prisma.academicClass.update({
          where: { id },
          data: {
            name: payload.name,
            code: payload.code,
            description: payload.description,
            schedule: payload.schedule,
            room: payload.room,
            teacherName: payload.teacherName,
            capacity: payload.capacity,
            status: payload.status,
          },
        });
        void scheduleKnowledgeIndexRefresh(auth.organizationId as string);
        return NextResponse.json({ record: updated });
      }

      const classId =
        payload.classId ||
        ("classId" in existing ? String(existing.classId) : "");
      const validClass = await prisma.academicClass.findFirst({
        where: { id: classId, organizationId: auth.organizationId as string },
        select: { id: true },
      });
      if (!validClass)
        return NextResponse.json(
          { error: "Selected class was not found." },
          { status: 404 },
        );
      const updated = await prisma.academicBatch.update({
        where: { id },
        data: {
          classId,
          name: payload.name,
          code: payload.code,
          description: payload.description,
          schedule: payload.schedule,
          room: payload.room,
          teacherName: payload.teacherName,
          capacity: payload.capacity,
          status: payload.status,
        },
      });
      void scheduleKnowledgeIndexRefresh(auth.organizationId as string);
      return NextResponse.json({ record: updated });
    }

    if (
      status !== undefined &&
      !MODULE_STATUSES[moduleId]?.includes(status.trim())
    ) {
      return NextResponse.json(
        { error: "Status is not valid for this workspace" },
        { status: 400 },
      );
    }
    if (title !== undefined && (!title.trim() || title.trim().length > 160)) {
      return NextResponse.json(
        { error: "Title must be between 1 and 160 characters" },
        { status: 400 },
      );
    }
    if (
      (secondary?.length || 0) > 240 ||
      (owner?.length || 0) > 120 ||
      (meta?.length || 0) > 240
    ) {
      return NextResponse.json(
        { error: "One or more fields exceed the supported length" },
        { status: 400 },
      );
    }

    const updated = await prisma.operationsRecord.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status: status.trim() } : {}),
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(secondary !== undefined ? { secondary: secondary.trim() } : {}),
        ...(owner !== undefined ? { owner: owner.trim() } : {}),
        ...(meta !== undefined ? { meta: meta.trim() } : {}),
      },
    });

    if (auth.organizationId)
      void scheduleKnowledgeIndexRefresh(auth.organizationId);

    return NextResponse.json({ record: updated });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Operations PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update record" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSession();
    const { module: moduleId, id } = context.params;
    await authorizeAndFetch(auth, moduleId, id);

    if (moduleId === "classes") {
      const classRecord = await prisma.academicClass.findUnique({
        where: { id },
        include: {
          _count: { select: { students: true, batches: true, omrTests: true } },
        },
      });
      if (
        classRecord &&
        (classRecord._count.students ||
          classRecord._count.batches ||
          classRecord._count.omrTests)
      ) {
        return NextResponse.json(
          {
            error:
              "Move linked batches, students, and OMR tests before deleting this class.",
          },
          { status: 409 },
        );
      }
      await prisma.academicClass.delete({ where: { id } });
    } else if (moduleId === "batches") {
      const batchRecord = await prisma.academicBatch.findUnique({
        where: { id },
        include: { _count: { select: { students: true, omrTests: true } } },
      });
      if (
        batchRecord &&
        (batchRecord._count.students || batchRecord._count.omrTests)
      ) {
        return NextResponse.json(
          {
            error:
              "Move linked students and OMR tests before deleting this batch.",
          },
          { status: 409 },
        );
      }
      await prisma.academicBatch.delete({ where: { id } });
    } else {
      await prisma.operationsRecord.delete({ where: { id } });
    }
    if (auth.organizationId)
      void scheduleKnowledgeIndexRefresh(auth.organizationId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Operations DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete record" },
      { status: 500 },
    );
  }
}
