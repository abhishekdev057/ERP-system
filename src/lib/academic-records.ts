import "server-only";
import { prisma } from "@/lib/prisma";

const ACADEMIC_STATUSES = new Set(["Active", "Admissions open", "Paused"]);

export type AcademicPlacementInput = {
  academicClassId?: unknown;
  academicBatchId?: unknown;
};

function clean(value: unknown, limit = 240) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function positiveInt(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, 100_000)
    : null;
}

export async function migrateLegacyAcademicRecords(organizationId: string) {
  const legacy = await prisma.operationsRecord.findMany({
    where: { organizationId, moduleId: { in: ["classes", "batches"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!legacy.length) return;

  for (const row of legacy.filter((entry) => entry.moduleId === "classes")) {
    const metadata =
      row.metadata &&
      typeof row.metadata === "object" &&
      !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    await prisma.academicClass.upsert({
      where: { organizationId_name: { organizationId, name: row.title } },
      update: {},
      create: {
        organizationId,
        name: row.title,
        code: clean(metadata.code, 48) || null,
        schedule: clean(metadata.schedule || row.secondary, 240) || null,
        room: clean(metadata.room, 120) || null,
        teacherName: row.owner || null,
        capacity: positiveInt(metadata.capacity),
        status: ACADEMIC_STATUSES.has(row.status) ? row.status : "Active",
      },
    });
  }

  const availableClasses = await prisma.academicClass.findMany({
    where: { organizationId },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  const fallbackClassId = availableClasses[0]?.id;
  if (!fallbackClassId) return;

  for (const row of legacy.filter((entry) => entry.moduleId === "batches")) {
    const metadata =
      row.metadata &&
      typeof row.metadata === "object" &&
      !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    const requestedClassId = clean(metadata.classId, 80);
    const validClass = requestedClassId
      ? availableClasses.find((entry) => entry.id === requestedClassId)
      : null;
    const classId = validClass?.id || fallbackClassId;
    await prisma.academicBatch.upsert({
      where: {
        organizationId_classId_name: {
          organizationId,
          classId,
          name: row.title,
        },
      },
      update: {},
      create: {
        organizationId,
        classId,
        name: row.title,
        code: clean(metadata.code, 48) || null,
        schedule: clean(metadata.schedule || row.secondary, 240) || null,
        room: clean(metadata.room, 120) || null,
        teacherName: row.owner || null,
        capacity: positiveInt(metadata.capacity),
        status: ACADEMIC_STATUSES.has(row.status) ? row.status : "Active",
      },
    });
  }
}

export async function listAcademicOptions(organizationId: string) {
  await migrateLegacyAcademicRecords(organizationId);
  const classes = await prisma.academicClass.findMany({
    where: { organizationId },
    include: {
      batches: {
        orderBy: { name: "asc" },
        include: { _count: { select: { students: true } } },
      },
      _count: { select: { students: true } },
    },
    orderBy: { name: "asc" },
  });

  return classes.map((academicClass) => ({
    id: academicClass.id,
    name: academicClass.name,
    code: academicClass.code,
    status: academicClass.status,
    studentCount: academicClass._count.students,
    batches: academicClass.batches.map((batch) => ({
      id: batch.id,
      classId: batch.classId,
      name: batch.name,
      code: batch.code,
      status: batch.status,
      capacity: batch.capacity,
      studentCount: batch._count.students,
    })),
  }));
}

export async function validateAcademicPlacement(
  organizationId: string,
  input: AcademicPlacementInput,
  options: { required?: boolean } = {},
) {
  const academicClassId = clean(input.academicClassId, 80) || null;
  const academicBatchId = clean(input.academicBatchId, 80) || null;

  if (options.required && (!academicClassId || !academicBatchId)) {
    throw new Error(
      "Create/select both a class and a batch before adding a student.",
    );
  }
  if (!academicClassId && !academicBatchId) {
    return {
      academicClassId: null,
      academicBatchId: null,
      academicClass: null,
      academicBatch: null,
    };
  }
  if (!academicClassId || !academicBatchId) {
    throw new Error("Class and batch must be selected together.");
  }

  const academicBatch = await prisma.academicBatch.findFirst({
    where: { id: academicBatchId, organizationId, classId: academicClassId },
    include: { academicClass: true, _count: { select: { students: true } } },
  });
  if (!academicBatch) {
    throw new Error("Selected batch does not belong to the selected class.");
  }
  if (
    academicBatch.status === "Paused" ||
    academicBatch.academicClass.status === "Paused"
  ) {
    throw new Error("Students cannot be assigned to a paused class or batch.");
  }
  if (
    academicBatch.capacity &&
    academicBatch._count.students >= academicBatch.capacity
  ) {
    throw new Error("Selected batch has reached its capacity.");
  }

  return {
    academicClassId,
    academicBatchId,
    academicClass: academicBatch.academicClass,
    academicBatch,
  };
}

export function parseAcademicRecordPayload(body: Record<string, unknown>) {
  const status = clean(body.status, 40) || "Active";
  if (!ACADEMIC_STATUSES.has(status))
    throw new Error("Status is not valid for this workspace.");
  const name = clean(body.title || body.name, 160);
  if (!name) throw new Error("Name is required.");
  return {
    name,
    code: clean(body.code, 48) || null,
    description: clean(body.description, 1200) || null,
    schedule: clean(body.schedule || body.secondary, 240) || null,
    room: clean(body.room, 120) || null,
    teacherName: clean(body.teacherName || body.owner, 120) || null,
    capacity: positiveInt(body.capacity),
    status,
    classId: clean(body.classId, 80) || null,
  };
}
