export type OmrIdentityField = {
  key: string;
  label: string;
  kind: "text" | "bubble_digits" | "bubble_text";
  required: boolean;
};

export type OmrFormatDefinition = {
  version: 1;
  name: string;
  identityFields: OmrIdentityField[];
  answerOptions: string[];
  instructions: string[];
};

export const DEFAULT_OMR_FORMAT: OmrFormatDefinition = {
  version: 1,
  name: "Nexora Standard OMR",
  identityFields: [
    { key: "rollNumber", label: "Roll number", kind: "bubble_digits", required: true },
    { key: "studentName", label: "Student name", kind: "text", required: true },
    { key: "studentCode", label: "Student code", kind: "text", required: false },
    { key: "testCode", label: "Test / booklet code", kind: "bubble_text", required: false },
  ],
  answerOptions: ["A", "B", "C", "D"],
  instructions: [
    "Read printed and bubbled identity values independently.",
    "Return blank, multiple, erased, and unreadable answers explicitly.",
    "Never infer an answer or identity that is not visible on the page.",
  ],
};

function clean(value: unknown, limit = 120) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

export function normalizeOmrFormat(value: unknown): OmrFormatDefinition {
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_OMR_FORMAT;
  const record = value as Record<string, unknown>;
  const fields = Array.isArray(record.identityFields)
    ? record.identityFields
        .map((field) => {
          if (!field || typeof field !== "object" || Array.isArray(field)) return null;
          const item = field as Record<string, unknown>;
          const key = clean(item.key, 48).replace(/[^a-zA-Z0-9_]/g, "");
          const label = clean(item.label, 80);
          const kind = ["text", "bubble_digits", "bubble_text"].includes(String(item.kind))
            ? (String(item.kind) as OmrIdentityField["kind"])
            : "text";
          return key && label ? { key, label, kind, required: Boolean(item.required) } : null;
        })
        .filter((field): field is OmrIdentityField => Boolean(field))
        .slice(0, 12)
    : [];
  const answerOptions = Array.isArray(record.answerOptions)
    ? record.answerOptions.map((option) => clean(option, 8).toUpperCase()).filter(Boolean).slice(0, 10)
    : [];
  return {
    version: 1,
    name: clean(record.name, 100) || DEFAULT_OMR_FORMAT.name,
    identityFields: fields.length ? fields : DEFAULT_OMR_FORMAT.identityFields,
    answerOptions: answerOptions.length >= 2 ? answerOptions : DEFAULT_OMR_FORMAT.answerOptions,
    instructions: DEFAULT_OMR_FORMAT.instructions,
  };
}

export function omrFormatPrompt(format: OmrFormatDefinition) {
  return [
    `Format: ${format.name}`,
    "Identity fields:",
    ...format.identityFields.map((field) =>
      `- ${field.key}: ${field.label}; input ${field.kind}; ${field.required ? "required when visible" : "optional"}`,
    ),
    `Answer options: ${format.answerOptions.join(", ")}`,
    ...format.instructions.map((instruction) => `- ${instruction}`),
  ].join("\n");
}
