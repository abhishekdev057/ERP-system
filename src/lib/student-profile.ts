function cleanText(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

export function cleanStudentText(value: unknown): string | null {
    const normalized = cleanText(value);
    return normalized || null;
}

export function cleanStudentPhone(value: unknown): string | null {
    const normalized = cleanText(value).replace(/\s+/g, " ");
    return normalized || null;
}

export function cleanStudentEmail(value: unknown): string | null {
    const normalized = cleanText(value).toLowerCase();
    return normalized || null;
}

export function cleanStudentCode(value: unknown): string | null {
    const normalized = cleanText(value)
        .replace(/[^a-z0-9/-]+/gi, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .toUpperCase();
    return normalized || null;
}

export function cleanStudentUrl(value: unknown): string | null {
    const normalized = cleanText(value);
    if (!normalized) return null;
    if (normalized.startsWith("/")) return normalized;

    try {
        const parsed = new URL(normalized);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return normalized;
        }
    } catch {
        return null;
    }

    return null;
}

export function cleanStudentStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];

    return value
        .map((item) => cleanText(item))
        .filter(Boolean)
        .slice(0, 24);
}

export function parseStudentDate(value: unknown): Date | null {
    const normalized = cleanText(value);
    if (!normalized) return null;

    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
}

export function parseStudentMoney(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) {
        return Math.max(0, Math.round(value));
    }

    const normalized = cleanText(value).replace(/,/g, "");
    if (!normalized) return null;

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return null;
    return Math.max(0, Math.round(parsed));
}

export type StudentProfileValidationResult = {
    valid: boolean;
    errors: Record<string, string>;
};

function rawText(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function countDigits(value: unknown) {
    return rawText(value).replace(/\D/g, "").length;
}

export function parseStrictStudentMoney(value: unknown, options: { allowZero?: boolean } = {}) {
    const allowZero = options.allowZero !== false;
    const normalized = typeof value === "number" ? String(value) : rawText(value).replace(/,/g, "");
    if (!normalized) return { value: null, error: null };

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
        return { value: null, error: "Enter a whole rupee amount." };
    }
    if (parsed < 0 || (!allowZero && parsed === 0)) {
        return { value: null, error: allowZero ? "Amount cannot be negative." : "Amount must be greater than zero." };
    }
    if (parsed > 1_000_000_000) {
        return { value: null, error: "Amount is above the supported limit." };
    }
    return { value: parsed, error: null };
}

export function validateStudentProfilePayload(
    input: Record<string, unknown>,
    options: { requireName?: boolean } = {}
): StudentProfileValidationResult {
    const errors: Record<string, string> = {};
    const name = rawText(input.name);

    if (options.requireName !== false && name.length < 2) {
        errors.name = "Student name must contain at least 2 characters.";
    } else if (name.length > 120) {
        errors.name = "Student name cannot exceed 120 characters.";
    }

    for (const field of ["phone", "parentPhone"] as const) {
        const value = rawText(input[field]);
        if (value && (countDigits(value) < 7 || countDigits(value) > 15)) {
            errors[field] = "Enter a valid phone number with 7 to 15 digits.";
        }
    }

    const email = rawText(input.email);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = "Enter a valid email address.";
    }

    const pinCode = rawText(input.pinCode);
    if (pinCode && !/^[a-z0-9 -]{4,10}$/i.test(pinCode)) {
        errors.pinCode = "Enter a valid postal code.";
    }

    if (Object.prototype.hasOwnProperty.call(input, "totalFees")) {
        const money = parseStrictStudentMoney(input.totalFees);
        if (money.error) errors.totalFees = money.error;
    }

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    const oldestDob = new Date(todayEnd);
    oldestDob.setFullYear(oldestDob.getFullYear() - 120);

    const dobText = rawText(input.dateOfBirth);
    if (dobText) {
        const dob = new Date(dobText);
        if (Number.isNaN(dob.getTime())) errors.dateOfBirth = "Enter a valid date of birth.";
        else if (dob > todayEnd) errors.dateOfBirth = "Date of birth cannot be in the future.";
        else if (dob < oldestDob) errors.dateOfBirth = "Date of birth is outside the supported range.";
    }

    const admissionText = rawText(input.admissionDate);
    if (admissionText) {
        const admissionDate = new Date(admissionText);
        const tomorrowEnd = new Date(todayEnd.getTime() + 24 * 60 * 60 * 1000);
        if (Number.isNaN(admissionDate.getTime())) errors.admissionDate = "Enter a valid admission date.";
        else if (admissionDate > tomorrowEnd) errors.admissionDate = "Admission date cannot be in the future.";
    }

    for (const field of ["photoUrl", "idProofUrl"] as const) {
        if (rawText(input[field]) && !cleanStudentUrl(input[field])) {
            errors[field] = "Use a valid HTTPS URL or an uploaded workspace file path.";
        }
    }

    return { valid: Object.keys(errors).length === 0, errors };
}

export function normalizeStudentGender(value: unknown): string | null {
    const normalized = cleanText(value);
    if (!normalized) return null;

    const compact = normalized.toLowerCase();
    if (compact === "male") return "Male";
    if (compact === "female") return "Female";
    if (compact === "other") return "Other";
    if (compact === "prefer_not_to_say" || compact === "prefer not to say") {
        return "Prefer not to say";
    }

    return normalized;
}
