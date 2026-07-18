export const STUDENT_FEE_AUDIT_TYPES = ["PAYMENT", "WAIVER", "CHARGE", "REFUND", "NOTE"] as const;

export type StudentFeeAuditType = (typeof STUDENT_FEE_AUDIT_TYPES)[number];

export type StudentFeeAuditLike = {
    type: StudentFeeAuditType;
    amount: number | null;
};

export function computeStudentFeeSummary(
    totalFees: number | null | undefined,
    audits: StudentFeeAuditLike[]
) {
    const baseFees = Number(totalFees || 0);
    let payments = 0;
    let waivers = 0;
    let charges = 0;
    let refunds = 0;

    for (const audit of audits) {
        const amount = Math.max(0, Number(audit.amount || 0));
        if (!amount) continue;

        if (audit.type === "PAYMENT") payments += amount;
        if (audit.type === "WAIVER") waivers += amount;
        if (audit.type === "CHARGE") charges += amount;
        if (audit.type === "REFUND") refunds += amount;
    }

    const adjustedTotal = baseFees + charges;
    const settled = payments + waivers;
    const rawPending = adjustedTotal - settled + refunds;
    const pending = Math.max(rawPending, 0);
    const credit = Math.max(-rawPending, 0);

    return {
        baseFees,
        adjustedTotal,
        payments,
        waivers,
        charges,
        refunds,
        settled,
        pending,
        credit,
    };
}

export type StudentFeeSummary = ReturnType<typeof computeStudentFeeSummary>;

export function validateStudentFeeEntry(
    summary: StudentFeeSummary,
    type: StudentFeeAuditType,
    amount: number
) {
    if (!Number.isInteger(amount) || amount <= 0) {
        return "Enter a whole rupee amount greater than zero.";
    }
    if ((type === "PAYMENT" || type === "WAIVER") && amount > summary.pending) {
        return summary.pending === 0
            ? "No pending fee is available for this student. Add or update total fees first."
            : `Amount exceeds the pending fee of ₹${summary.pending.toLocaleString("en-IN")}.`;
    }
    const refundable = Math.max(summary.payments - summary.refunds, 0);
    if (type === "REFUND" && amount > refundable) {
        return refundable === 0
            ? "No received payment is available to refund."
            : `Refund exceeds the refundable payment of ₹${refundable.toLocaleString("en-IN")}.`;
    }
    return null;
}
