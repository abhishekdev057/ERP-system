import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { withServerBrowserPage } from "@/lib/server-browser";

const PDFJS_MODULE_PATH = path.join(process.cwd(), "public", "pdfjs", "pdf.mjs");
const PDFJS_WORKER_PATH = path.join(process.cwd(), "public", "pdfjs", "pdf.worker.min.mjs");

let pdfjsModuleDataUrlPromise: Promise<string> | null = null;
let pdfjsWorkerDataUrlPromise: Promise<string> | null = null;

async function getPdfjsModuleDataUrl(): Promise<string> {
  if (!pdfjsModuleDataUrlPromise) {
    pdfjsModuleDataUrlPromise = readFile(PDFJS_MODULE_PATH, "utf8").then(
      (source) => `data:text/javascript;base64,${Buffer.from(source, "utf8").toString("base64")}`,
    );
  }
  return pdfjsModuleDataUrlPromise;
}

async function getPdfjsWorkerDataUrl(): Promise<string> {
  if (!pdfjsWorkerDataUrlPromise) {
    pdfjsWorkerDataUrlPromise = readFile(PDFJS_WORKER_PATH, "utf8").then(
      (source) => `data:application/javascript;base64,${Buffer.from(source, "utf8").toString("base64")}`,
    );
  }
  return pdfjsWorkerDataUrlPromise;
}

async function renderPdfPageViaBrowser(
  pdfBytes: Buffer,
  pageNumber: number,
  targetLongEdge: number,
): Promise<Buffer> {
  const [moduleUrl, workerUrl] = await Promise.all([
    getPdfjsModuleDataUrl(),
    getPdfjsWorkerDataUrl(),
  ]);

  const pngBase64 = await withServerBrowserPage("omr-pdf-render", async (browserPage) => {
    await browserPage.goto("about:blank");
    const result = await browserPage.evaluate(
      async (args) => {
        const { moduleUrl, workerUrl, pdfBase64, pageNumber, targetLongEdge } = args;
        // eslint-disable-next-line no-eval
        const pdfjsLib = await import(/* webpackIgnore: true */ moduleUrl);
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
        const binary = atob(pdfBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        const doc = await loadingTask.promise;
        if (pageNumber < 1 || pageNumber > doc.numPages) {
          throw new Error(`PDF page ${pageNumber} does not exist (document has ${doc.numPages} pages).`);
        }
        const page = await doc.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = targetLongEdge / Math.max(baseViewport.width, baseViewport.height);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas 2D context is unavailable.");
        await page.render({ canvasContext: context, viewport }).promise;
        return canvas.toDataURL("image/png");
      },
      { moduleUrl, workerUrl, pdfBase64: pdfBytes.toString("base64"), pageNumber, targetLongEdge },
    );
    return result;
  });

  const base64 = pngBase64.split(",")[1];
  if (!base64) throw new Error("PDF page rendering did not return image data.");
  return Buffer.from(base64, "base64");
}

export type OmrSourceInput = {
  bytes: Buffer;
  mimeType: string;
  pageNumber?: number;
  targetLongEdge?: number;
};

/**
 * Rasterizes an uploaded OMR source (a single PDF page, or a photographed
 * JPG/PNG sheet) to a normalized PNG buffer suitable for the alignment and
 * bubble-detection pipeline. PDF rendering reuses the app's existing pooled
 * headless-Chromium browser plus the already-bundled pdfjs-dist runtime
 * (both loaded as inline data: URLs so no network/file:// access is
 * required) -- no new native dependency.
 */
export async function renderSourceToImage(input: OmrSourceInput): Promise<Buffer> {
  const targetLongEdge = input.targetLongEdge || 1800;
  const mimeType = String(input.mimeType || "").toLowerCase();

  if (mimeType.startsWith("image/")) {
    return sharp(input.bytes)
      .rotate()
      .resize({
        width: targetLongEdge,
        height: targetLongEdge,
        fit: "inside",
        withoutEnlargement: false,
      })
      .png()
      .toBuffer();
  }

  if (mimeType === "application/pdf") {
    const pageNumber = input.pageNumber && input.pageNumber > 0 ? input.pageNumber : 1;
    return renderPdfPageViaBrowser(input.bytes, pageNumber, targetLongEdge);
  }

  throw new Error(`Unsupported OMR source type: ${input.mimeType}`);
}
