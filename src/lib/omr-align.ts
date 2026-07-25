import "server-only";
import sharp from "sharp";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  GEMINI_TEXT_FALLBACK_MODEL,
  GEMINI_TEXT_MODEL,
  parseGeminiJson,
} from "@/lib/gemini-policy";

export type NormalizedPoint = { x: number; y: number };
export type TemplateCorners = {
  tl: NormalizedPoint;
  tr: NormalizedPoint;
  bl: NormalizedPoint;
  br: NormalizedPoint;
};

export type OmrTemplateGeometry = {
  canvasWidth: number;
  canvasHeight: number;
  corners: TemplateCorners;
};

export type AlignResult = {
  aligned: Buffer;
  alignmentConfidence: number;
  detectedCorners: TemplateCorners | null;
  /** Set (non-null) whenever a fallback path was used, explaining why -- surfaced to the user instead of a silent low-confidence result. */
  issue: string | null;
};

const CORNER_KEYS: (keyof TemplateCorners)[] = ["tl", "tr", "bl", "br"];

function clampFraction(value: number) {
  return Math.max(0, Math.min(1, value));
}

function normalizeCorners(value: unknown): TemplateCorners | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<Record<keyof TemplateCorners, { x?: unknown; y?: unknown }>>;
  const result: Partial<TemplateCorners> = {};
  for (const key of CORNER_KEYS) {
    const point = record[key];
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < -0.08 || x > 1.08 || y < -0.08 || y > 1.08) {
      return null;
    }
    result[key] = { x: clampFraction(x), y: clampFraction(y) };
  }
  return result as TemplateCorners;
}

/**
 * Locates the 4 corner alignment markers on a scanned OMR sheet via a
 * small, single-purpose Gemini vision call. This is the one place AI
 * vision is used for geometry -- a one-shot structural lookup, not the
 * repeated bubble-by-bubble reading that makes whole-page AI extraction
 * unreliable.
 */
export type CornerDetectionResult =
  | { corners: TemplateCorners; confidence: number; error: null }
  | { corners: null; confidence: 0; error: string };

export async function detectSheetCorners(imageBuffer: Buffer): Promise<CornerDetectionResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { corners: null, confidence: 0, error: "GEMINI_API_KEY is not configured." };
  }

  const prompt = `You are locating the 4 solid corner alignment markers printed on an OMR answer sheet (small filled squares/marks near each of the 4 corners of the sheet's outer printed border). Return strict JSON only, no prose:
{"corners": {"tl": {"x":0.0,"y":0.0}, "tr": {"x":0.0,"y":0.0}, "bl": {"x":0.0,"y":0.0}, "br": {"x":0.0,"y":0.0}}, "confidence": 0.0}
Coordinates are fractions of the image width/height, from 0 to 1 (x from the left edge, y from the top edge). tl/tr/bl/br are the top-left, top-right, bottom-left, bottom-right corner markers. If a marker is not clearly visible, estimate the sheet's printed border corner instead and lower confidence. confidence is 0 to 1 for how certain all 4 points are accurate.`;

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;
  for (const modelName of Array.from(new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]))) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      });
      const result = await model.generateContent([
        prompt,
        { inlineData: { mimeType: "image/png", data: imageBuffer.toString("base64") } },
      ]);
      const parsed = parseGeminiJson<{ corners?: unknown; confidence?: number }>(
        (await result.response).text(),
      );
      const corners = normalizeCorners(parsed.corners);
      if (!corners) {
        lastError = new Error("Gemini returned implausible corner coordinates.");
        continue;
      }
      const confidence = Number.isFinite(Number(parsed.confidence))
        ? clampFraction(Number(parsed.confidence))
        : 0.5;
      return { corners, confidence, error: null };
    } catch (error) {
      lastError = error;
      continue;
    }
  }
  const message = lastError instanceof Error ? lastError.message : "Unknown error.";
  console.error("[omr-align] detectSheetCorners failed for every model attempt:", lastError);
  return { corners: null, confidence: 0, error: `AI corner detection failed: ${message}` };
}

function distance(a: NormalizedPoint, b: NormalizedPoint) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Rotates a point around a center by `degrees` using sharp/libvips'
 * clockwise-positive rotation convention, so callers can predict exactly
 * where a known source point lands after `sharp().rotate(degrees)` without
 * depending on undocumented internals.
 */
function rotatePoint(point: NormalizedPoint, center: NormalizedPoint, degrees: number): NormalizedPoint {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

async function fallbackResize(
  imageBuffer: Buffer,
  geometry: OmrTemplateGeometry,
  detectedCorners: TemplateCorners | null,
  confidence: number,
  issue: string,
): Promise<AlignResult> {
  const resized = await sharp(imageBuffer)
    .rotate()
    .resize(geometry.canvasWidth, geometry.canvasHeight, { fit: "fill" })
    .png()
    .toBuffer();
  return { aligned: resized, alignmentConfidence: confidence, detectedCorners, issue };
}

/**
 * Warps a scanned sheet onto the template's fixed canvas size so the
 * region rectangles stored on the template (normalized fractions) line up
 * regardless of how the sheet was scanned/photographed/skewed.
 *
 * Decomposed into rotate -> resize -> extract using sharp's plain,
 * unambiguous primitives (rather than a single combined affine-matrix
 * call) so each step's pixel semantics are easy to reason about and get
 * right: correct the tilt first (auto-orient via EXIF, then rotate by the
 * angle measured from the detected top edge), scale so the sheet's real
 * width/height match the template canvas, then crop so the detected
 * top-left corner lands exactly on the template's reference top-left.
 */
export async function alignToTemplate(
  imageBuffer: Buffer,
  geometry: OmrTemplateGeometry,
): Promise<AlignResult> {
  const oriented = await sharp(imageBuffer).rotate().toBuffer();
  const detection = await detectSheetCorners(oriented);
  const meta = await sharp(oriented).metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;

  if (!width || !height) {
    return fallbackResize(oriented, geometry, null, 0.1, "Could not read the uploaded image's dimensions.");
  }
  if (!detection.corners) {
    return fallbackResize(oriented, geometry, null, 0.2, detection.error);
  }

  const source = detection.corners;
  const sourcePixels: Record<keyof TemplateCorners, NormalizedPoint> = {
    tl: { x: source.tl.x * width, y: source.tl.y * height },
    tr: { x: source.tr.x * width, y: source.tr.y * height },
    bl: { x: source.bl.x * width, y: source.bl.y * height },
    br: { x: source.br.x * width, y: source.br.y * height },
  };

  // Angle of the top edge from horizontal; positive means the sheet is
  // tilted clockwise (tr sits lower than tl). Rotating by the negative of
  // that (sharp's rotate() is clockwise-positive) levels it.
  const tiltRadians = Math.atan2(
    sourcePixels.tr.y - sourcePixels.tl.y,
    sourcePixels.tr.x - sourcePixels.tl.x,
  );
  const tiltDegrees = (tiltRadians * 180) / Math.PI;
  if (Math.abs(tiltDegrees) > 20) {
    // Implausible tilt almost certainly means bad corner detection --
    // don't apply a wild rotation, fall back instead.
    return fallbackResize(
      oriented,
      geometry,
      source,
      Math.min(0.25, detection.confidence),
      `AI detected an implausible sheet tilt (${tiltDegrees.toFixed(1)}°) -- likely bad corner detection. Used an unaligned fallback crop; verify this result manually.`,
    );
  }

  const center = { x: width / 2, y: height / 2 };
  const rotatedWidth = Math.round(Math.abs(width * Math.cos(tiltRadians)) + Math.abs(height * Math.sin(tiltRadians)));
  const rotatedHeight = Math.round(Math.abs(width * Math.sin(tiltRadians)) + Math.abs(height * Math.cos(tiltRadians)));
  const rotatedCenter = { x: rotatedWidth / 2, y: rotatedHeight / 2 };

  const rotatedCorners: Record<keyof TemplateCorners, NormalizedPoint> = {
    tl: rotatePoint(sourcePixels.tl, center, -tiltDegrees),
    tr: rotatePoint(sourcePixels.tr, center, -tiltDegrees),
    bl: rotatePoint(sourcePixels.bl, center, -tiltDegrees),
    br: rotatePoint(sourcePixels.br, center, -tiltDegrees),
  };
  // rotatePoint above assumed rotation about the origin-relative center;
  // shift into the rotated (auto-expanded) canvas' coordinate space.
  (Object.keys(rotatedCorners) as (keyof TemplateCorners)[]).forEach((key) => {
    rotatedCorners[key] = {
      x: rotatedCorners[key].x - center.x + rotatedCenter.x,
      y: rotatedCorners[key].y - center.y + rotatedCenter.y,
    };
  });

  const targetPixels: Record<keyof TemplateCorners, NormalizedPoint> = {
    tl: { x: geometry.corners.tl.x * geometry.canvasWidth, y: geometry.corners.tl.y * geometry.canvasHeight },
    tr: { x: geometry.corners.tr.x * geometry.canvasWidth, y: geometry.corners.tr.y * geometry.canvasHeight },
    bl: { x: geometry.corners.bl.x * geometry.canvasWidth, y: geometry.corners.bl.y * geometry.canvasHeight },
    br: { x: geometry.corners.br.x * geometry.canvasWidth, y: geometry.corners.br.y * geometry.canvasHeight },
  };

  const rotatedWidthSpan = distance(rotatedCorners.tl, rotatedCorners.tr);
  const rotatedHeightSpan = distance(rotatedCorners.tl, rotatedCorners.bl);
  const targetWidthSpan = distance(targetPixels.tl, targetPixels.tr);
  const targetHeightSpan = distance(targetPixels.tl, targetPixels.bl);

  if (!rotatedWidthSpan || !rotatedHeightSpan) {
    return fallbackResize(
      oriented,
      geometry,
      source,
      Math.min(0.25, detection.confidence),
      "AI detected degenerate (overlapping) corner points. Used an unaligned fallback crop; verify this result manually.",
    );
  }

  const scaleX = targetWidthSpan / rotatedWidthSpan;
  const scaleY = targetHeightSpan / rotatedHeightSpan;
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX < 0.15 || scaleX > 8 || scaleY < 0.15 || scaleY > 8) {
    return fallbackResize(
      oriented,
      geometry,
      source,
      Math.min(0.25, detection.confidence),
      "AI-detected corners implied an implausible scale factor. Used an unaligned fallback crop; verify this result manually.",
    );
  }

  const scaledWidth = Math.max(1, Math.round(rotatedWidth * scaleX));
  const scaledHeight = Math.max(1, Math.round(rotatedHeight * scaleY));
  const scaledTl = { x: rotatedCorners.tl.x * scaleX, y: rotatedCorners.tl.y * scaleY };

  // Crop so the sheet's detected top-left corner lands on the template's
  // reference top-left corner; pad with white if the scan doesn't fully
  // cover the target canvas (e.g. a slightly cropped photo).
  const left = Math.round(scaledTl.x - targetPixels.tl.x);
  const top = Math.round(scaledTl.y - targetPixels.tl.y);
  const padLeft = Math.max(0, -left);
  const padTop = Math.max(0, -top);
  const padRight = Math.max(0, left + geometry.canvasWidth - scaledWidth);
  const padBottom = Math.max(0, top + geometry.canvasHeight - scaledHeight);

  try {
    const rotated = await sharp(oriented)
      .rotate(-tiltDegrees, { background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .resize(scaledWidth, scaledHeight, { fit: "fill" })
      .extend({
        top: padTop,
        bottom: padBottom,
        left: padLeft,
        right: padRight,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .extract({
        left: Math.max(0, left),
        top: Math.max(0, top),
        width: geometry.canvasWidth,
        height: geometry.canvasHeight,
      })
      .png()
      .toBuffer();
    return {
      aligned: rotated,
      alignmentConfidence: detection.confidence,
      detectedCorners: source,
      issue:
        detection.confidence < 0.5
          ? `AI detected the sheet's corners with low confidence (${detection.confidence.toFixed(2)}) -- the photo may be blurry, tilted, or partially out of frame. Verify this result manually.`
          : null,
    };
  } catch (error) {
    console.error("[omr-align] Final sharp warp step failed:", error);
    return fallbackResize(
      oriented,
      geometry,
      source,
      Math.min(0.3, detection.confidence),
      "Image processing failed while warping the sheet to the template canvas. Used an unaligned fallback crop; verify this result manually.",
    );
  }
}
