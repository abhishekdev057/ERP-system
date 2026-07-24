import type { RegionOfInterest, DigitGridRegion, AnswerGridRegion } from "@/lib/omr-bubbles";
import type { OmrTemplateGeometry, TemplateCorners } from "@/lib/omr-align";
import type { TextFieldDefinition } from "@/lib/omr-textfields";

const CORNER_KEYS: (keyof TemplateCorners)[] = ["tl", "tr", "bl", "br"];

function clean(value: unknown, limit = 120) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function clampFraction(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

export function normalizeRoi(value: unknown): RegionOfInterest | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const x1 = clampFraction(record.x1, -1);
  const y1 = clampFraction(record.y1, -1);
  const x2 = clampFraction(record.x2, -1);
  const y2 = clampFraction(record.y2, -1);
  if (x1 < 0 || y1 < 0 || x2 < 0 || y2 < 0 || x2 <= x1 || y2 <= y1) return null;
  return { x1, y1, x2, y2 };
}

export function normalizeTemplateCorners(value: unknown): TemplateCorners | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, { x?: unknown; y?: unknown }>;
  const result: Partial<TemplateCorners> = {};
  for (const key of CORNER_KEYS) {
    const point = record[key];
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    result[key] = { x: clampFraction(x), y: clampFraction(y) };
  }
  return result as TemplateCorners;
}

export const DEFAULT_TEMPLATE_CORNERS: TemplateCorners = {
  tl: { x: 0.03, y: 0.03 },
  tr: { x: 0.97, y: 0.03 },
  bl: { x: 0.03, y: 0.97 },
  br: { x: 0.97, y: 0.97 },
};

export function normalizeDigitGridRegion(value: unknown): DigitGridRegion | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const roi = normalizeRoi(record.roi);
  const digits = Math.round(Number(record.digits));
  const rowValues = Array.isArray(record.rowValues)
    ? record.rowValues.map((entry) => clean(entry, 4)).filter(Boolean).slice(0, 20)
    : [];
  if (!roi || !Number.isFinite(digits) || digits < 1 || digits > 20 || rowValues.length < 2) return null;
  return { roi, digits, rowValues };
}

export function normalizeAnswerGridRegion(value: unknown): AnswerGridRegion | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const roi = normalizeRoi(record.roi);
  const totalQuestions = Math.round(Number(record.totalQuestions));
  const columns = Math.round(Number(record.columns));
  const options = Array.isArray(record.options)
    ? record.options.map((entry) => clean(entry, 4).toUpperCase()).filter(Boolean).slice(0, 10)
    : [];
  const blockSize = Math.round(Number(record.blockSize)) || 5;
  if (
    !roi ||
    !Number.isFinite(totalQuestions) ||
    totalQuestions < 1 ||
    totalQuestions > 1000 ||
    !Number.isFinite(columns) ||
    columns < 1 ||
    columns > 20 ||
    options.length < 2
  ) {
    return null;
  }
  return { roi, totalQuestions, columns, options, blockSize };
}

export function normalizeTextFields(value: unknown): TextFieldDefinition[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const key = clean(record.key, 40).replace(/[^a-zA-Z0-9_]/g, "");
      const label = clean(record.label, 80);
      const roi = normalizeRoi(record.roi);
      if (!key || !label || !roi) return null;
      return { key, label, roi };
    })
    .filter((field): field is TextFieldDefinition => Boolean(field))
    .slice(0, 12);
}

export type NormalizedOmrTemplate = {
  geometry: OmrTemplateGeometry;
  rollNumberRegion: DigitGridRegion;
  testIdRegion: DigitGridRegion | null;
  answersRegion: AnswerGridRegion;
  textFields: TextFieldDefinition[];
};

/**
 * Validates and parses a stored `OmrTemplate` row's JSON columns into the
 * typed shapes the alignment/bubble-detection pipeline expects. Returns
 * null if the template is incomplete (e.g. still DRAFT and missing a
 * region) so callers can fall back to legacy whole-page AI extraction
 * instead of crashing on a half-configured template.
 */
export function normalizeOmrTemplate(row: {
  canvasWidth: number;
  canvasHeight: number;
  corners: unknown;
  rollNumberRegion: unknown;
  testIdRegion: unknown;
  answersRegion: unknown;
  textFields: unknown;
}): NormalizedOmrTemplate | null {
  const canvasWidth = Math.round(Number(row.canvasWidth));
  const canvasHeight = Math.round(Number(row.canvasHeight));
  if (!Number.isFinite(canvasWidth) || !Number.isFinite(canvasHeight) || canvasWidth < 100 || canvasHeight < 100) {
    return null;
  }
  const corners = normalizeTemplateCorners(row.corners) || DEFAULT_TEMPLATE_CORNERS;
  const rollNumberRegion = normalizeDigitGridRegion(row.rollNumberRegion);
  const answersRegion = normalizeAnswerGridRegion(row.answersRegion);
  if (!rollNumberRegion || !answersRegion) return null;

  return {
    geometry: { canvasWidth, canvasHeight, corners },
    rollNumberRegion,
    testIdRegion: normalizeDigitGridRegion(row.testIdRegion),
    answersRegion,
    textFields: normalizeTextFields(row.textFields),
  };
}
