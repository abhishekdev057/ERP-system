import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enforceToolAccess } from "@/lib/api-auth";
import { parseStudentDate, parseStrictStudentMoney, cleanStudentText } from "@/lib/student-profile";
import { computeStudentFeeSummary, STUDENT_FEE_AUDIT_TYPES, validateStudentFeeEntry } from "@/lib/student-fees";
import { scheduleKnowledgeIndexRefresh } from "@/lib/knowledge-index";

export const dynamic = "force-dynamic";

class FeeValidationError extends Error {
    constructor(message: string, readonly status = 400) {
        super(message);
    }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const auth = await enforceToolAccess("students");
        const body = (await request.json()) as Record<string, unknown>;
        const type = cleanStudentText(body.type);
        const note = cleanStudentText(body.note);
        const parsedAmount = parseStrictStudentMoney(body.amount, { allowZero: false });
        const amount = type === "NOTE" ? null : parsedAmount.value;
        const effectiveDate = parseStudentDate(body.effectiveDate) || new Date();

        if (!STUDENT_FEE_AUDIT_TYPES.includes(type as any)) {
            return NextResponse.json({ error: "Valid fee audit type is required." }, { status: 400 });
        }

        if (type === "NOTE" && !note) {
            return NextResponse.json({ error: "A note is required for a note-only fee entry." }, { status: 400 });
        }

        if (type !== "NOTE" && (parsedAmount.error || amount === null)) {
            return NextResponse.json({ error: parsedAmount.error || "Amount is required for this fee entry." }, { status: 400 });
        }

        if (body.effectiveDate && !parseStudentDate(body.effectiveDate)) {
            return NextResponse.json({ error: "Enter a valid effective date." }, { status: 400 });
        }

        const organizationId = auth.organizationId as string;
        const feeAudit = await prisma.$transaction(async (transaction) => {
            const student = await transaction.student.findFirst({
                where: { id: params.id, organizationId },
                select: {
                    id: true,
                    organizationId: true,
                    totalFees: true,
                    feeAudits: { select: { type: true, amount: true } },
                },
            });

            if (!student) throw new FeeValidationError("Student not found", 404);

            const summary = computeStudentFeeSummary(student.totalFees, student.feeAudits);
            const numericAmount = amount || 0;
            const feeError = type === "NOTE" ? null : validateStudentFeeEntry(summary, type as any, numericAmount);
            if (feeError) throw new FeeValidationError(feeError, 409);

            return transaction.studentFeeAudit.create({
                data: {
                    studentId: student.id,
                    organizationId,
                    memberId: auth.userId || null,
                    type: type as any,
                    amount,
                    note,
                    effectiveDate,
                },
                include: {
                    member: { select: { id: true, name: true, image: true, designation: true } },
                },
            });
        }, { isolationLevel: "Serializable" });

        void scheduleKnowledgeIndexRefresh(organizationId).catch((error) => {
            console.error("Student fee knowledge refresh failed:", error);
        });

        return NextResponse.json(feeAudit);
    } catch (error: any) {
        if (error instanceof Response) return error;
        if (error instanceof FeeValidationError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        console.error("POST /api/students/[id]/fees error:", error);
        return NextResponse.json({ error: "Failed to add fee audit entry" }, { status: 500 });
    }
}
