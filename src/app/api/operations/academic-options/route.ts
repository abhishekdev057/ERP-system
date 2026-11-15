import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { listAcademicOptions } from "@/lib/academic-records";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireSession();
    const hasAccess =
      auth.role === "SYSTEM_ADMIN" ||
      auth.role === "ORG_ADMIN" ||
      auth.allowedTools.includes("classes") ||
      auth.allowedTools.includes("students") ||
      auth.allowedTools.includes("attendance") ||
      auth.allowedTools.includes("omr-evaluation");
    if (!hasAccess)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (!auth.organizationId) return NextResponse.json({ classes: [] });
    return NextResponse.json({
      classes: await listAcademicOptions(auth.organizationId),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/operations/academic-options error:", error);
    return NextResponse.json(
      { error: "Failed to load classes and batches." },
      { status: 500 },
    );
  }
}
