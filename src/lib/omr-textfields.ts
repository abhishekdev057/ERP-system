import "server-only";
import sharp from "sharp";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";
import type { RegionOfInterest } from "@/lib/omr-bubbles";

export type TextFieldDefinition = {
  key: string;
  label: string;
  roi: RegionOfInterest;
};

export type TextFieldReadout = {
  value: string;
  confidence: number;
};

function clean(value: unknown, limit = 200) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

/**
 * OCRs the small handwritten/printed identity boxes (name, class, mobile,
 * date, etc.) cropped out of an aligned sheet. This is the one part of
 * per-sheet extraction that genuinely needs AI vision -- unlike bubble
 * fills, handwriting has no deterministic pixel signature -- but it's
 * scoped to tiny targeted crops in a single batched call, not the whole
 * busy page.
 */
export async function readTextFields(
  alignedBuffer: Buffer,
  fields: TextFieldDefinition[],
): Promise<Record<string, TextFieldReadout>> {
  const result: Record<string, TextFieldReadout> = {};
  if (!fields.length) return result;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    fields.forEach((field) => {
      result[field.key] = { value: "", confidence: 0 };
    });
    return result;
  }

  const meta = await sharp(alignedBuffer).metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;
  if (!width || !height) return result;

  const crops = await Promise.all(
    fields.map(async (field) => {
      const left = Math.max(0, Math.round(field.roi.x1 * width));
      const top = Math.max(0, Math.round(field.roi.y1 * height));
      const right = Math.min(width, Math.round(field.roi.x2 * width));
      const bottom = Math.min(height, Math.round(field.roi.y2 * height));
      const cropWidth = Math.max(1, right - left);
      const cropHeight = Math.max(1, bottom - top);
      const buffer = await sharp(alignedBuffer)
        .extract({ left, top, width: cropWidth, height: cropHeight })
        .png()
        .toBuffer();
      return { field, buffer };
    }),
  );

  const prompt = `You are reading small cropped boxes from an OMR answer sheet, each containing one handwritten or printed identity value. Each supplied image maps, in order, to this field list:
${fields.map((field, index) => `${index + 1}. key="${field.key}" label="${field.label}"`).join("\n")}

Return strict JSON only:
{"fields": [{"key":"exact key from the list","value":"exact visible text or empty string","confidence":0.0}]}

Rules:
- Return exactly one entry per supplied image/field, in the same order.
- Preserve exact visible text; never invent, autocorrect, or guess a value that is not legible.
- If a box is blank or illegible, use an empty string and confidence 0.
- confidence is 0 to 1.`;

  const genAI = new GoogleGenerativeAI(apiKey);
  const parts = [
    prompt,
    ...crops.map(({ buffer }) => ({
      inlineData: { mimeType: "image/png", data: buffer.toString("base64") },
    })),
  ];

  for (const modelName of Array.from(new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]))) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      });
      const response = await model.generateContent(parts);
      const parsed = parseGeminiJson<{ fields?: Array<{ key?: string; value?: string; confidence?: number }> }>(
        (await response.response).text(),
      );
      const byKey = new Map(
        (Array.isArray(parsed.fields) ? parsed.fields : []).map((entry) => [clean(entry.key, 60), entry]),
      );
      fields.forEach((field) => {
        const entry = byKey.get(field.key);
        result[field.key] = {
          value: clean(entry?.value, 200),
          confidence: Number.isFinite(Number(entry?.confidence))
            ? Math.max(0, Math.min(1, Number(entry?.confidence)))
            : entry
              ? 0.5
              : 0,
        };
      });
      return result;
    } catch (error) {
      console.error(`[omr-textfields] readTextFields failed for model ${modelName}:`, error);
      continue;
    }
  }

  fields.forEach((field) => {
    if (!result[field.key]) result[field.key] = { value: "", confidence: 0 };
  });
  return result;
}
