import "server-only";
import sharp from "sharp";

export type RegionOfInterest = { x1: number; y1: number; x2: number; y2: number };

export type DigitGridRegion = {
  roi: RegionOfInterest;
  /** Number of digit columns, e.g. 10 for a 10-digit roll number. */
  digits: number;
  /** Bubble values top-to-bottom within each column, e.g. ["1","2",...,"9","0"]. */
  rowValues: string[];
};

export type AnswerGridRegion = {
  roi: RegionOfInterest;
  totalQuestions: number;
  columns: number;
  options: string[];
  /** Purely organizational -- how many questions to group per labeled block (default 5). */
  blockSize: number;
};

export type BubbleCellStatus = "single" | "blank" | "multiple" | "ambiguous";

export type BubbleReadout = {
  value: string | null;
  status: BubbleCellStatus;
  fillRatios: Record<string, number>;
};

export type DigitGridReadout = {
  value: string;
  confidence: number;
  columns: BubbleReadout[];
};

export type AnswerBlock = {
  startQuestion: number;
  endQuestion: number;
  answers: Array<BubbleReadout & { question: number }>;
};

export type AnswerGridReadout = {
  blocks: AnswerBlock[];
  flatAnswers: Array<BubbleReadout & { question: number }>;
  confidence: number;
};

// A bubble reads as "filled" once at least this fraction of its sampled
// center is dark ink; the gap between the best and second-best candidate
// must clear MARGIN_THRESHOLD for the mark to be reported as unambiguous.
export const FILL_RATIO_THRESHOLD = 0.35;
export const MARGIN_THRESHOLD = 0.12;
// How much of each bubble cell to sample, centered, to avoid picking up
// grid lines or a neighboring bubble's ink.
const SAMPLE_SHRINK = 0.62;
const DARK_LUMA_THRESHOLD = 150;

export type RawGreyscale = {
  data: Uint8ClampedArray | Buffer;
  width: number;
  height: number;
};

export async function decodeGreyscale(imageBuffer: Buffer): Promise<RawGreyscale> {
  const { data, info } = await sharp(imageBuffer)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function cellFillRatio(
  raw: RawGreyscale,
  pixelRect: { left: number; top: number; width: number; height: number },
): number {
  const shrinkX = (pixelRect.width * (1 - SAMPLE_SHRINK)) / 2;
  const shrinkY = (pixelRect.height * (1 - SAMPLE_SHRINK)) / 2;
  const left = Math.max(0, Math.round(pixelRect.left + shrinkX));
  const top = Math.max(0, Math.round(pixelRect.top + shrinkY));
  const right = Math.min(raw.width, Math.round(pixelRect.left + pixelRect.width - shrinkX));
  const bottom = Math.min(raw.height, Math.round(pixelRect.top + pixelRect.height - shrinkY));
  if (right <= left || bottom <= top) return 0;

  let dark = 0;
  let total = 0;
  for (let y = top; y < bottom; y += 1) {
    const rowOffset = y * raw.width;
    for (let x = left; x < right; x += 1) {
      const luma = raw.data[rowOffset + x];
      total += 1;
      if (luma < DARK_LUMA_THRESHOLD) dark += 1;
    }
  }
  return total > 0 ? dark / total : 0;
}

function roiToPixels(roi: RegionOfInterest, raw: RawGreyscale) {
  return {
    left: roi.x1 * raw.width,
    top: roi.y1 * raw.height,
    width: (roi.x2 - roi.x1) * raw.width,
    height: (roi.y2 - roi.y1) * raw.height,
  };
}

function classifyFillRatios(labels: string[], ratios: number[]): BubbleReadout {
  const fillRatios: Record<string, number> = {};
  labels.forEach((label, index) => {
    fillRatios[label] = Math.round(ratios[index] * 1000) / 1000;
  });

  const sorted = ratios
    .map((ratio, index) => ({ ratio, label: labels[index] }))
    .sort((a, b) => b.ratio - a.ratio);
  const best = sorted[0];
  const secondBest = sorted[1];

  if (!best || best.ratio < FILL_RATIO_THRESHOLD) {
    return { value: null, status: "blank", fillRatios };
  }
  const filledCount = sorted.filter((entry) => entry.ratio >= FILL_RATIO_THRESHOLD).length;
  if (filledCount > 1 && secondBest && best.ratio - secondBest.ratio < MARGIN_THRESHOLD) {
    return { value: null, status: "multiple", fillRatios };
  }
  if (secondBest && best.ratio - secondBest.ratio < MARGIN_THRESHOLD / 2) {
    return { value: null, status: "ambiguous", fillRatios };
  }
  return { value: best.label, status: "single", fillRatios };
}

/**
 * Reads a digit-bubble grid (roll number / test ID): `region.digits`
 * columns, each with one bubble per entry in `region.rowValues` stacked
 * top-to-bottom. Purely deterministic pixel math -- no AI call, so it's
 * fast, cheap, and reliable at the density a roll-number grid needs.
 */
export function readDigitGrid(raw: RawGreyscale, region: DigitGridRegion): DigitGridReadout {
  const bounds = roiToPixels(region.roi, raw);
  const columnWidth = bounds.width / region.digits;
  const rowHeight = bounds.height / region.rowValues.length;

  const columns: BubbleReadout[] = [];
  for (let col = 0; col < region.digits; col += 1) {
    const ratios = region.rowValues.map((_, row) =>
      cellFillRatio(raw, {
        left: bounds.left + col * columnWidth,
        top: bounds.top + row * rowHeight,
        width: columnWidth,
        height: rowHeight,
      }),
    );
    columns.push(classifyFillRatios(region.rowValues, ratios));
  }

  const confident = columns.filter((column) => column.status === "single").length;
  return {
    value: columns.map((column) => column.value ?? "?").join(""),
    confidence: region.digits > 0 ? confident / region.digits : 0,
    columns,
  };
}

/**
 * Reads the full answer-bubble grid: `region.columns` vertical columns of
 * questions (numbered column-major, matching a standard OMR sheet layout
 * where column 1 holds questions 1..N/columns, column 2 the next block,
 * and so on), grouped into `region.blockSize`-question blocks purely for
 * labeling/organization -- the underlying grid math treats every question
 * independently via even subdivision of the region.
 */
export function readAnswerGrid(raw: RawGreyscale, region: AnswerGridRegion): AnswerGridReadout {
  const bounds = roiToPixels(region.roi, raw);
  const questionsPerColumn = Math.ceil(region.totalQuestions / region.columns);
  const columnWidth = bounds.width / region.columns;
  const rowHeight = bounds.height / questionsPerColumn;
  const optionWidth = columnWidth / region.options.length;

  const flatAnswers: Array<BubbleReadout & { question: number }> = [];
  for (let question = 1; question <= region.totalQuestions; question += 1) {
    const column = Math.floor((question - 1) / questionsPerColumn);
    const rowInColumn = (question - 1) % questionsPerColumn;
    const ratios = region.options.map((_, optionIndex) =>
      cellFillRatio(raw, {
        left: bounds.left + column * columnWidth + optionIndex * optionWidth,
        top: bounds.top + rowInColumn * rowHeight,
        width: optionWidth,
        height: rowHeight,
      }),
    );
    const readout = classifyFillRatios(region.options, ratios);
    flatAnswers.push({ ...readout, question });
  }

  const blockSize = Math.max(1, region.blockSize || 5);
  const blocks: AnswerBlock[] = [];
  for (let start = 1; start <= region.totalQuestions; start += blockSize) {
    const end = Math.min(region.totalQuestions, start + blockSize - 1);
    blocks.push({
      startQuestion: start,
      endQuestion: end,
      answers: flatAnswers.filter((answer) => answer.question >= start && answer.question <= end),
    });
  }

  const confident = flatAnswers.filter((answer) => answer.status === "single" || answer.status === "blank").length;
  return {
    blocks,
    flatAnswers,
    confidence: region.totalQuestions > 0 ? confident / region.totalQuestions : 0,
  };
}
