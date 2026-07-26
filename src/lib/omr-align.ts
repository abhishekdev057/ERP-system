import "server-only";
import sharp from "sharp";
import { decodeGreyscale, type RawGreyscale } from "@/lib/omr-bubbles";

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

export type CornerDetectionResult =
  | { corners: TemplateCorners; confidence: number; error: null }
  | { corners: null; confidence: 0; error: string };

// Corner registration marks are searched for only within this fraction of
// the image's width/height at each of the 4 corners -- markers are, by
// design, placed right at the sheet's physical corner, so this stays
// generous without risking picking up unrelated content from the middle
// of the sheet.
const CORNER_SEARCH_FRACTION = 0.3;
const DARK_LUMA_THRESHOLD = 150;
const MIN_BLOB_DIMENSION_FRACTION = 0.006;
const MAX_BLOB_DIMENSION_FRACTION = 0.09;
const MIN_FILL_DENSITY = 0.45;
const MAX_ASPECT_RATIO = 2.2;

type PixelBlob = { minX: number; minY: number; maxX: number; maxY: number; pixelCount: number };
type PixelRect = { left: number; top: number; width: number; height: number };
type PixelPoint = { x: number; y: number };

function findDarkBlobsInRegion(raw: RawGreyscale, region: PixelRect): PixelBlob[] {
  const left = Math.max(0, Math.round(region.left));
  const top = Math.max(0, Math.round(region.top));
  const right = Math.min(raw.width, Math.round(region.left + region.width));
  const bottom = Math.min(raw.height, Math.round(region.top + region.height));
  const regionWidth = right - left;
  const regionHeight = bottom - top;
  if (regionWidth <= 0 || regionHeight <= 0) return [];

  const isDark = (x: number, y: number) => raw.data[y * raw.width + x] < DARK_LUMA_THRESHOLD;
  const visited = new Uint8Array(regionWidth * regionHeight);
  const blobs: PixelBlob[] = [];
  const stack: number[] = [];

  for (let ry = 0; ry < regionHeight; ry += 1) {
    for (let rx = 0; rx < regionWidth; rx += 1) {
      const startIdx = ry * regionWidth + rx;
      if (visited[startIdx]) continue;
      visited[startIdx] = 1;
      if (!isDark(left + rx, top + ry)) continue;

      let minX = left + rx;
      let maxX = left + rx;
      let minY = top + ry;
      let maxY = top + ry;
      let pixelCount = 0;
      stack.length = 0;
      stack.push(startIdx);

      while (stack.length) {
        const idx = stack.pop() as number;
        const cy = Math.floor(idx / regionWidth);
        const cx = idx - cy * regionWidth;
        const gx = left + cx;
        const gy = top + cy;
        pixelCount += 1;
        if (gx < minX) minX = gx;
        if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy;
        if (gy > maxY) maxY = gy;

        const neighbors: Array<[number, number]> = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= regionWidth || ny < 0 || ny >= regionHeight) continue;
          const nIdx = ny * regionWidth + nx;
          if (visited[nIdx]) continue;
          visited[nIdx] = 1;
          if (!isDark(left + nx, top + ny)) continue;
          stack.push(nIdx);
        }
      }

      blobs.push({ minX, minY, maxX, maxY, pixelCount });
    }
  }
  return blobs;
}

function pickCornerBlob(raw: RawGreyscale, blobs: PixelBlob[], anchor: PixelPoint): PixelPoint | null {
  const minDim = Math.min(raw.width, raw.height) * MIN_BLOB_DIMENSION_FRACTION;
  const maxDim = Math.min(raw.width, raw.height) * MAX_BLOB_DIMENSION_FRACTION;
  const candidates = blobs.filter((blob) => {
    const w = blob.maxX - blob.minX + 1;
    const h = blob.maxY - blob.minY + 1;
    if (w < minDim || h < minDim || w > maxDim || h > maxDim) return false;
    const aspect = Math.max(w, h) / Math.max(1, Math.min(w, h));
    if (aspect > MAX_ASPECT_RATIO) return false;
    const density = blob.pixelCount / (w * h);
    return density >= MIN_FILL_DENSITY;
  });
  if (!candidates.length) return null;

  // Registration marks sit right at the sheet's physical corner by
  // design (that's their purpose); prefer whichever qualifying blob is
  // closest to the image's true corner over larger but more inset shapes
  // (a logo, a header box, etc).
  candidates.sort((a, b) => {
    const centerA = { x: (a.minX + a.maxX) / 2, y: (a.minY + a.maxY) / 2 };
    const centerB = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    return Math.hypot(centerA.x - anchor.x, centerA.y - anchor.y) - Math.hypot(centerB.x - anchor.x, centerB.y - anchor.y);
  });
  const best = candidates[0];
  return { x: (best.minX + best.maxX) / 2, y: (best.minY + best.maxY) / 2 };
}

// For a rectangle (or a mild affine-tilted parallelogram), diagonals
// bisect each other: tl + br = tr + bl. So any single missing corner can
// be recovered from the other three once at least 3 are confidently
// detected.
const CORNER_EXTRAPOLATION: Record<keyof TemplateCorners, [keyof TemplateCorners, keyof TemplateCorners, keyof TemplateCorners]> = {
  tl: ["tr", "bl", "br"],
  tr: ["tl", "br", "bl"],
  bl: ["tl", "br", "tr"],
  br: ["tr", "bl", "tl"],
};

/**
 * Locates the 4 corner registration marks on a scanned OMR sheet via
 * deterministic pixel analysis -- no AI call, no network dependency, no
 * quota/billing risk. Registration marks are solid, squarish, high-
 * contrast blobs placed right at the sheet's physical corners by design
 * (that's their whole purpose), which a search-region-scoped connected-
 * component scan finds reliably without needing to know the marker's
 * exact color or the sheet's specific layout.
 */
export async function detectSheetCorners(imageBuffer: Buffer): Promise<CornerDetectionResult> {
  const raw = await decodeGreyscale(imageBuffer);
  if (!raw.width || !raw.height) {
    return { corners: null, confidence: 0, error: "Could not read the image's pixel dimensions." };
  }

  const regionWidth = raw.width * CORNER_SEARCH_FRACTION;
  const regionHeight = raw.height * CORNER_SEARCH_FRACTION;
  const regions: Record<keyof TemplateCorners, PixelRect> = {
    tl: { left: 0, top: 0, width: regionWidth, height: regionHeight },
    tr: { left: raw.width - regionWidth, top: 0, width: regionWidth, height: regionHeight },
    bl: { left: 0, top: raw.height - regionHeight, width: regionWidth, height: regionHeight },
    br: { left: raw.width - regionWidth, top: raw.height - regionHeight, width: regionWidth, height: regionHeight },
  };
  const anchors: Record<keyof TemplateCorners, PixelPoint> = {
    tl: { x: 0, y: 0 },
    tr: { x: raw.width, y: 0 },
    bl: { x: 0, y: raw.height },
    br: { x: raw.width, y: raw.height },
  };

  const foundPixels: Partial<Record<keyof TemplateCorners, PixelPoint>> = {};
  for (const key of CORNER_KEYS) {
    const blobs = findDarkBlobsInRegion(raw, regions[key]);
    const blob = pickCornerBlob(raw, blobs, anchors[key]);
    if (blob) foundPixels[key] = blob;
  }

  const foundKeys = CORNER_KEYS.filter((key) => foundPixels[key]);
  if (foundKeys.length === 4) {
    const corners = Object.fromEntries(
      CORNER_KEYS.map((key) => [key, { x: foundPixels[key]!.x / raw.width, y: foundPixels[key]!.y / raw.height }]),
    ) as TemplateCorners;
    return { corners, confidence: 0.9, error: null };
  }
  if (foundKeys.length === 3) {
    const missing = CORNER_KEYS.find((key) => !foundPixels[key])!;
    const [a, b, c] = CORNER_EXTRAPOLATION[missing];
    const extrapolated: PixelPoint = {
      x: foundPixels[a]!.x + foundPixels[b]!.x - foundPixels[c]!.x,
      y: foundPixels[a]!.y + foundPixels[b]!.y - foundPixels[c]!.y,
    };
    foundPixels[missing] = extrapolated;
    const corners = Object.fromEntries(
      CORNER_KEYS.map((key) => [key, { x: foundPixels[key]!.x / raw.width, y: foundPixels[key]!.y / raw.height }]),
    ) as TemplateCorners;
    return { corners, confidence: 0.6, error: null };
  }

  const message = `Local corner detection found only ${foundKeys.length}/4 sheet registration marks (${foundKeys.join(", ") || "none"}) -- the photo may be poorly lit, cropped, low-contrast, or the markers are not visible.`;
  console.error(`[omr-align] ${message}`);
  return { corners: null, confidence: 0, error: message };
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
