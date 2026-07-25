import "server-only";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";
import {
  DEFAULT_TEMPLATE_CORNERS,
  normalizeAnswerGridRegion,
  normalizeDigitGridRegion,
  normalizeTemplateCorners,
  normalizeTextFields,
} from "@/lib/omr-template";
import type { TemplateCorners } from "@/lib/omr-align";
import type { DigitGridRegion, AnswerGridRegion } from "@/lib/omr-bubbles";
import type { TextFieldDefinition } from "@/lib/omr-textfields";

export type DraftOmrLayout = {
  corners: TemplateCorners;
  rollNumberRegion: DigitGridRegion;
  testIdRegion: DigitGridRegion | null;
  textFields: TextFieldDefinition[];
  answersRegion: AnswerGridRegion;
};

const PROMPT = `You are analyzing a blank/sample OMR (bubble) answer sheet to build a reusable layout template. Look carefully at the whole sheet and return strict JSON only, no prose, with this exact shape:
{
  "corners": {"tl":{"x":0.0,"y":0.0},"tr":{"x":0.0,"y":0.0},"bl":{"x":0.0,"y":0.0},"br":{"x":0.0,"y":0.0}},
  "rollNumberRegion": {"roi":{"x1":0.0,"y1":0.0,"x2":0.0,"y2":0.0},"digits":10,"rowValues":["1","2","3","4","5","6","7","8","9","0"]},
  "testIdRegion": {"roi":{"x1":0.0,"y1":0.0,"x2":0.0,"y2":0.0},"digits":3,"rowValues":["1","2","3","4","5","6","7","8","9","0"]},
  "textFields": [{"key":"name","label":"Student name","roi":{"x1":0.0,"y1":0.0,"x2":0.0,"y2":0.0}}],
  "answersRegion": {"roi":{"x1":0.0,"y1":0.0,"x2":0.0,"y2":0.0},"totalQuestions":150,"columns":6,"options":["A","B","C","D"],"blockSize":5}
}

Field guidance:
- corners: the 4 solid corner alignment markers printed near the sheet's outer border (small filled squares). If none are visibly distinct from the border itself, use the printed border's own 4 corners.
- rollNumberRegion.roi: a tight bounding box around ONLY the roll-number bubble grid (all digit columns' circles), excluding the "ROLL NO." label text and excluding the digit-column header row if present. digits = number of digit columns. rowValues = the digit labels printed next to each row, top to bottom, exactly as printed (sheets vary -- some start at 1 and end at 0, some start at 0).
- testIdRegion: same idea for a separate "Test ID"/booklet-code bubble block if one exists; return null for testIdRegion if the sheet has no such block.
- textFields: one entry per handwritten/printed identity box that is NOT a bubble grid (name, class/section, mobile number, date, roll number written in words, etc). key must be a short lowercase identifier with no spaces (use "name" for the student's name field specifically). roi is a tight bounding box around just that box's fillable area (not its printed label).
- answersRegion.roi: a tight bounding box around the ENTIRE answer-bubble matrix (every question's A/B/C/D... circles across every column), excluding question-number labels. totalQuestions = the highest question number printed on the sheet. columns = how many vertical groups of questions there are (e.g. a sheet with questions 1-25, 26-50, 51-75 side by side has columns=3). options = the option letters printed per question, in order (e.g. ["A","B","C","D"]). blockSize = 5 unless the sheet visually groups questions differently.
- All x/y/x1/y1/x2/y2 values are fractions of the full image width/height, from 0 to 1.
- If a value cannot be determined confidently, make your best reasonable estimate rather than omitting the field -- every field above must be present (except testIdRegion, which may be null).`;

/**
 * One-time, structural layout detection for template calibration -- a
 * genuinely good use of AI vision (understanding the printed layout of a
 * blank sheet), unlike repeated per-student bubble reading. The admin
 * reviews/adjusts the result before it's saved as a usable template.
 */
export async function detectOmrLayout(imageBuffer: Buffer): Promise<DraftOmrLayout | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const genAI = new GoogleGenerativeAI(apiKey);
  for (const modelName of Array.from(new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]))) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      });
      const result = await model.generateContent([
        PROMPT,
        { inlineData: { mimeType: "image/png", data: imageBuffer.toString("base64") } },
      ]);
      const parsed = parseGeminiJson<Record<string, unknown>>((await result.response).text());

      const rollNumberRegion = normalizeDigitGridRegion(parsed.rollNumberRegion);
      const answersRegion = normalizeAnswerGridRegion(parsed.answersRegion);
      if (!rollNumberRegion || !answersRegion) {
        console.error(
          `[omr-layout-detect] Model ${modelName} returned an unusable layout draft (missing/invalid roll number or answers region).`,
        );
        continue;
      }

      return {
        corners: normalizeTemplateCorners(parsed.corners) || DEFAULT_TEMPLATE_CORNERS,
        rollNumberRegion,
        testIdRegion: normalizeDigitGridRegion(parsed.testIdRegion),
        textFields: normalizeTextFields(parsed.textFields),
        answersRegion,
      };
    } catch (error) {
      console.error(`[omr-layout-detect] detectOmrLayout failed for model ${modelName}:`, error);
      continue;
    }
  }
  return null;
}
