import fs from "fs";
import fsp from "fs/promises";
import os from "os";
import path from "path";
import sharp from "sharp";
import { PdfData, Question } from "@/types/pdf";
import { getQuestionAnswerText, isQuestionMeaningful } from "@/lib/question-utils";
import { withServerBrowserPage } from "@/lib/server-browser";

// ─── CSS ──────────────────────────────────────────────────────────────────────
// Latin text uses the serif stack; Chromium falls back per-glyph to the
// embedded "NotoSansHindi" face for Devanagari. Without that embedded face the
// Linux server (which has no Hindi fonts installed) renders Hindi as blank,
// while macOS silently substitutes its own Devanagari font.
const CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }

body {
    font-family: 'Times New Roman', Georgia, 'NotoSansHindi', 'Noto Sans Devanagari', serif;
    font-size: 12pt;
    color: #111;
    background: #fff;
    line-height: 1.4;
}

/* ── Page layout ── */
.page-wrapper {
    width: 100%;
    max-width: 820px;
    margin: 0 auto;
    padding: 20px 32px 20px 32px;
}

/* ── Header ── */
.exam-header {
    margin-bottom: 14px;
    padding-bottom: 8px;
    border-bottom: 2.5px solid #222;
}
.exam-header-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
}
.exam-header-copy {
    flex: 1;
    text-align: center;
}
.exam-logo-wrap {
    flex-shrink: 0;
    width: 62px;
    height: 62px;
    display: flex;
    align-items: center;
    justify-content: center;
}
.exam-logo {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
}
.exam-institute {
    font-size: 20pt;
    font-weight: bold;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
}
.exam-title {
    font-size: 14pt;
    font-weight: bold;
    margin-bottom: 3px;
}
.exam-meta {
    font-size: 9.5pt;
    color: #555;
}

/* ── Section heading ── */
.section-heading {
    font-size: 11pt;
    font-weight: bold;
    font-style: italic;
    background: #eeeeee;
    padding: 4px 10px;
    margin: 14px 0 6px 0;
    border-left: 4px solid #444;
}

/* ── Question block ── */
.question-block {
    margin-bottom: 6px;
    break-inside: auto;
    page-break-inside: auto;
}
.question-stem {
    font-size: 12.5pt;
    line-height: 1.5;
    margin-bottom: 5px;
    break-after: avoid;
    page-break-after: avoid;
}
.q-num {
    font-weight: bold;
}
.q-line {
    display: block;
    margin-bottom: 2px;
}
.q-line:last-child {
    margin-bottom: 0;
}
.q-text-hindi {
    font-weight: 700;
}
.q-text-english {
    font-style: italic;
    margin-left: 18px;
}

/* ── Diagram block ── */
.diagram-section {
    margin: 5px 0 8px 14px;
    max-width: 360px;
}
.diagram-viewport {
    width: 100%;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 6px;
    background: #fff;
    overflow: hidden;
}
.diagram-image {
    display: block;
    width: 100%;
    max-height: 220px;
    object-fit: contain;
}
.diagram-image-cropped {
    position: relative;
    max-width: none;
    max-height: none;
}
.diagram-caption {
    margin-top: 4px;
    font-size: 9pt;
    color: #64748b;
    font-style: italic;
}

/* ── MCQ options: 2 per row for long options, 4 per row for short ── */
.options-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2px 18px;
    width: 100%;
    margin-left: 14px;
    margin-bottom: 2px;
    font-size: 11.5pt;
    break-inside: auto;
    page-break-inside: auto;
}
.opt-cell {
    padding: 0 4px 0 0;
    break-inside: avoid;
    page-break-inside: avoid;
    line-height: 1.25;
}
.opt-cell.full-width {
    grid-column: 1 / -1;
}
.opt-label {
    font-weight: bold;
    display: inline-block;
    margin-right: 4px;
}
.opt-line {
    display: block;
}
.opt-line-hindi {
    display: inline;
    font-weight: 700;
}
.opt-line-english {
    margin-left: 22px;
    margin-top: 0;
}

/* ── Match the column table ── */
.match-table {
    width: 90%;
    margin: 4px 0 6px 14px;
    border-collapse: collapse;
    font-size: 11.5pt;
    break-inside: auto;
    page-break-inside: auto;
}
.match-table th {
    background: #e8eaf6;
    font-weight: bold;
    border: 1px solid #999;
    padding: 3px 8px;
    text-align: left;
    width: 50%;
}
.match-table td {
    border: 1px solid #ccc;
    padding: 3px 8px;
    vertical-align: top;
    width: 50%;
}
.match-table tr {
    break-inside: avoid;
    page-break-inside: avoid;
}

/* ── Assertion blocks ── */
.assertion-block {
    margin: 2px 0 2px 14px;
    font-size: 11.5pt;
}
.assertion-label {
    font-weight: bold;
    text-decoration: underline;
}

/* ── Blank / answer lines ── */
.blank-line {
    margin: 2px 0 4px 14px;
    font-size: 11.5pt;
    color: #555;
}

/* ── Inline answer ── */
.inline-answer {
    font-size: 10.5pt;
    color: #1a6e1a;
    background: rgba(22, 163, 74, 0.08);
    border: 1px solid rgba(22, 163, 74, 0.18);
    border-radius: 8px;
    padding: 4px 8px;
    margin-left: 14px;
    margin-top: 1px;
    margin-bottom: 4px;
    display: inline-block;
}
.ans-label {
    font-weight: bold;
}

@page { size: A4; margin: 15mm 18mm; }
`;

// ─── HTML helpers ──────────────────────────────────────────────────────────────

let cachedHindiFontFace: string | null = null;

/** @font-face for the bundled Noto Sans Devanagari, embedded as a data URI so
 *  the PDF never depends on fonts installed on the server. */
function getEmbeddedHindiFontFace(): string {
    if (cachedHindiFontFace !== null) return cachedHindiFontFace;
    try {
        const fontPath = path.join(process.cwd(), "public", "fonts", "NotoSansDevanagari-Regular.ttf");
        const base64 = fs.readFileSync(fontPath).toString("base64");
        cachedHindiFontFace = `
@font-face {
    font-family: 'NotoSansHindi';
    src: url(data:font/truetype;charset=utf-8;base64,${base64}) format('truetype');
    font-weight: 400;
    font-style: normal;
}`;
    } catch (error) {
        console.error("[exam-pdf] Could not load Devanagari font; Hindi may not render:", error);
        cachedHindiFontFace = "";
    }
    return cachedHindiFontFace;
}

/** Drop a leading "(A)", "A)", "A.", "(1)" marker that matches the option's own
 *  position, because the template already prints "A)" — otherwise the PDF shows
 *  "A) (A) Horn rings". */
function stripOptionMarker(line: string, index: number): string {
    const letter = String.fromCharCode(65 + index);
    const number = String(index + 1);
    // "(A)" / "[A]" in any form, or "A)" / "A." / "A:" only when followed by
    // a space — so "B.Sc degree" or "1.5 kg" are never truncated.
    const match = line.match(/^\s*(?:[\(\[]\s*([A-Za-z]|\d{1,2})\s*[\)\]]|([A-Za-z]|\d{1,2})\s*[\).:](?=\s))\s*/);
    if (!match) return line;
    const marker = (match[1] || match[2]).toUpperCase();
    if (marker !== letter && marker !== number) return line;
    const rest = line.slice(match[0].length);
    return rest.trim() ? rest : line;
}

function esc(str: string | undefined | null): string {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function collapseWhitespace(value: string | undefined | null): string {
    return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeComparableText(value: string | undefined | null): string {
    return collapseWhitespace(value)
        .replace(/।/g, ".")
        .replace(/\s*([,.;:/!?()[\]{}-])\s*/g, "$1")
        .toLowerCase();
}

function isEquivalentText(first: string | undefined | null, second: string | undefined | null): boolean {
    if (!collapseWhitespace(first) || !collapseWhitespace(second)) return false;
    return normalizeComparableText(first) === normalizeComparableText(second);
}

function uniqueBilingual(english: string | undefined | null, hindi: string | undefined | null, order: "english-first" | "hindi-first"): string[] {
    const primary = order === "english-first" ? collapseWhitespace(english) : collapseWhitespace(hindi);
    const secondary = order === "english-first" ? collapseWhitespace(hindi) : collapseWhitespace(english);
    if (!primary && !secondary) return [];
    if (!secondary) return primary ? [primary] : [];
    if (!primary) return [secondary];
    if (isEquivalentText(primary, secondary)) return [primary];
    return [primary, secondary];
}

function isExamExportableQuestion(question: Question): boolean {
    return isQuestionMeaningful(question);
}

/** Question stem: bold number + italic text */
function stemHtml(qNum: number, hindi: string, english: string): string {
    const parts = uniqueBilingual(english, hindi, "hindi-first").map(esc);
    const hindiLine = parts[0] || "";
    const englishLine = parts[1] || "";

    return `<div class="question-stem">
        <span class="q-line q-text-hindi"><span class="q-num">${qNum}.</span> ${hindiLine}</span>
        ${englishLine ? `<span class="q-line q-text-english">${englishLine}</span>` : ""}
    </div>`;
}

/**
 * MCQ options:
 * Hindi first, English on the next line in each option.
 */
function optionsHtml(options: Question["options"]): string {
    const filteredOptions = (options || []).filter((option) =>
        uniqueBilingual(option?.english, option?.hindi, "hindi-first").length > 0
    );
    if (filteredOptions.length === 0) return "";
    const labels = ["A", "B", "C", "D", "E", "F", "G", "H"];

    const cells = filteredOptions.map((option, index) => {
        const lines = uniqueBilingual(option?.english, option?.hindi, "hindi-first")
            .map((line) => stripOptionMarker(line, index))
            .map(esc);
        const hindiLine = lines[0] || "";
        const englishLine = lines[1] || "";
        return `<div class="opt-cell${filteredOptions.length % 2 === 1 && index === filteredOptions.length - 1 ? " full-width" : ""}">
            <span class="opt-label">${labels[index]})</span>
            <span class="opt-line opt-line-hindi">${hindiLine}</span>
            ${englishLine ? `<span class="opt-line opt-line-english">${englishLine}</span>` : ""}
        </div>`;
    }).join("");

    return `<div class="options-grid">${cells}</div>`;
}

function matchTableHtml(left: any[], right: any[]): string {
    const maxRows = Math.max(left.length, right.length);
    const colLabels = "ABCDEFGHIJ";
    let rows = "";
    for (let i = 0; i < maxRows; i++) {
        const leftLines = left[i] ? uniqueBilingual(left[i].english, left[i].hindi, "hindi-first").map(esc) : [];
        const rightLines = right[i] ? uniqueBilingual(right[i].english, right[i].hindi, "hindi-first").map(esc) : [];
        rows += `<tr>
            <td><strong>${colLabels[i]}.</strong> ${leftLines[0] || "&nbsp;"}${leftLines[1] ? `<br>${leftLines[1]}` : ""}</td>
            <td><strong>${i + 1}.</strong> ${rightLines[0] || "&nbsp;"}${rightLines[1] ? `<br>${rightLines[1]}` : ""}</td>
        </tr>`;
    }
    return `<table class="match-table">
        <thead><tr><th>Column A</th><th>Column B</th></tr></thead>
        <tbody>${rows}</tbody>
    </table>`;
}

function assertionHtml(options: Question["options"]): string {
    const labels = ["Statement (I)", "Statement (II)", "Statement (III)", "Statement (IV)"];
    // Show first 2 as assertion/reason statements
    const stmts = (options || []).slice(0, 2).map((opt, i) => {
        const lines = uniqueBilingual(opt.english, opt.hindi, "hindi-first").map(esc);
        return `<div class="assertion-block"><span class="assertion-label">${labels[i]}:</span> ${lines[0] || "&nbsp;"}${lines[1] ? `<br><span style="margin-left:22px;display:inline-block;">${lines[1]}</span>` : ""}</div>`;
    }).join("");
    // Remaining options are MCQ choices (code options)
    const choices = (options || []).slice(2);
    return stmts + (choices.length > 0 ? optionsHtml(choices) : "");
}

function stemAlreadyContainsAssertionStatements(question: Question): boolean {
    const combined = `${question.questionHindi || ""}\n${question.questionEnglish || ""}`;
    const hasFirst =
        /(?:statement|assertion|reason|कथन)\s*[-–—:]?\s*\(?\s*i\s*\)?/i.test(combined);
    const hasSecond =
        /(?:statement|assertion|reason|कथन)\s*[-–—:]?\s*\(?\s*ii\s*\)?/i.test(combined);
    return hasFirst && hasSecond;
}

function answerHtml(ans: string, sol: string): string {
    if (!ans && !sol) return "";
    let html = `<div class="inline-answer"><span class="ans-label">✓ Ans:</span> ${esc(ans)}`;
    if (sol) {
        html += ` <span style="color:#888">|</span> <span class="ans-label">Sol:</span> ${esc(sol)}`;
    }
    return html + `</div>`;
}

function multilineHtml(value: string | undefined | null): string {
    return esc(value).replace(/\r\n?|\n/g, "<br />");
}

// ─── Image compression for PDF embedding ─────────────────────────────────────
// Compress raster images to JPEG (max 900px wide, quality 82) before embedding.
// This reduces a typical scanned-textbook PNG from 5-15 MB to 60-200 KB, cutting
// PDF size by 20-100×. SVG/GIF fall back to raw embed.

const PDF_IMG_MAX_PX = 900;
const PDF_IMG_QUALITY = 82;
const PDF_LOGO_MAX_PX = 360;

type ExamImageOptions = {
    /** Keep transparency (PNG). Used for the institute logo, which is
     *  usually a transparent PNG; JPEG turned its transparent area black. */
    keepAlpha?: boolean;
};

function encodeForPdf(pipeline: sharp.Sharp, options: ExamImageOptions): Promise<{ buf: Buffer; mime: string }> {
    if (options.keepAlpha) {
        return pipeline
            .resize(PDF_LOGO_MAX_PX, PDF_LOGO_MAX_PX, { fit: "inside", withoutEnlargement: true })
            .png({ compressionLevel: 9 })
            .toBuffer()
            .then((buf) => ({ buf, mime: "image/png" }));
    }
    return pipeline
        .resize(PDF_IMG_MAX_PX, PDF_IMG_MAX_PX, { fit: "inside", withoutEnlargement: true })
        // JPEG has no alpha channel; without flattening, transparent pixels
        // render black in the exported paper.
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: PDF_IMG_QUALITY, mozjpeg: true })
        .toBuffer()
        .then((buf) => ({ buf, mime: "image/jpeg" }));
}

async function compressRasterFileToJpeg(absolutePath: string, options: ExamImageOptions = {}): Promise<string> {
    if (!fs.existsSync(absolutePath)) return "";
    const ext = path.extname(absolutePath).toLowerCase();
    if (ext === ".svg" || ext === ".gif") {
        const base64 = fs.readFileSync(absolutePath).toString("base64");
        const mime = ext === ".svg" ? "image/svg+xml" : "image/gif";
        return `data:${mime};base64,${base64}`;
    }
    try {
        const { buf, mime } = await encodeForPdf(sharp(absolutePath).rotate(), options);
        return `data:${mime};base64,${buf.toString("base64")}`;
    } catch {
        // Fallback: raw embed (better than blank)
        const base64 = fs.readFileSync(absolutePath).toString("base64");
        return `data:image/png;base64,${base64}`;
    }
}

async function compressDataUriToJpeg(dataUri: string, options: ExamImageOptions = {}): Promise<string> {
    const match = dataUri.match(/^data:([^;,]+);base64,(.+)$/);
    if (!match) return dataUri;
    const mime = match[1];
    if (mime === "image/svg+xml" || mime === "image/gif") return dataUri;
    try {
        const inputBuf = Buffer.from(match[2], "base64");
        const { buf, mime: outMime } = await encodeForPdf(sharp(inputBuf).rotate(), options);
        return `data:${outMime};base64,${buf.toString("base64")}`;
    } catch {
        return dataUri;
    }
}

async function resolveExamImageSrc(imagePath: string | undefined, options: ExamImageOptions = {}): Promise<string> {
    if (!imagePath) return "";

    if (imagePath.startsWith("data:image/")) {
        return compressDataUriToJpeg(imagePath, options);
    }

    if (/^https?:\/\//i.test(imagePath)) {
        return imagePath;
    }

    if (imagePath.startsWith("file://")) {
        try {
            const absolutePath = decodeURIComponent(new URL(imagePath).pathname);
            return compressRasterFileToJpeg(absolutePath, options);
        } catch {
            return "";
        }
    }

    if (imagePath.startsWith("/") && !imagePath.includes("..")) {
        const absolutePath = path.join(process.cwd(), "public", imagePath.replace(/^\/+/, ""));
        return compressRasterFileToJpeg(absolutePath, options);
    }

    if (path.isAbsolute(imagePath)) {
        return compressRasterFileToJpeg(imagePath, options);
    }

    return "";
}

async function diagramHtml(question: Question): Promise<string> {
    const configuredDiagramPath = question.diagramImagePath || question.autoDiagramImagePath;
    const hasLegacyCrop = Boolean(question.diagramBounds && question.sourceImagePath);
    const pathTarget = configuredDiagramPath || (hasLegacyCrop ? question.sourceImagePath : "");
    if (!pathTarget) return "";

    const caption =
        question.diagramCaptionEnglish ||
        question.diagramCaptionHindi ||
        "Diagram";

    const srcUri = await resolveExamImageSrc(pathTarget);
    if (!srcUri) return "";

    if (!configuredDiagramPath && question.diagramBounds && question.sourceImagePath) {
        const { x, y, width, height } = question.diagramBounds;
        const safeWidth = Math.max(width, 0.03);
        const safeHeight = Math.max(height, 0.03);
        const scaledWidth = 100 / safeWidth;
        const scaledHeight = 100 / safeHeight;
        const offsetLeft = -(x / safeWidth) * 100;
        const offsetTop = -(y / safeHeight) * 100;

        return `
            <figure class="diagram-section">
                <div class="diagram-viewport">
                    <img
                        class="diagram-image diagram-image-cropped"
                        src="${srcUri}"
                        style="left:${offsetLeft.toFixed(4)}%;top:${offsetTop.toFixed(4)}%;width:${scaledWidth.toFixed(4)}%;height:${scaledHeight.toFixed(4)}%;"
                        alt="Question diagram"
                    />
                </div>
                <figcaption class="diagram-caption">${multilineHtml(caption)}</figcaption>
            </figure>
        `;
    }

    return `
        <figure class="diagram-section">
            <div class="diagram-viewport">
                <img class="diagram-image" src="${srcUri}" alt="Question diagram" />
            </div>
            <figcaption class="diagram-caption">${multilineHtml(caption)}</figcaption>
        </figure>
    `;
}

function getQuestionSolutionText(question: Question): string {
    const bilingual = uniqueBilingual(question.solutionEnglish, question.solutionHindi, "hindi-first");
    if (bilingual.length > 0) {
        return bilingual.join(" / ");
    }
    return collapseWhitespace(question.solution);
}

function isGenericExamTitle(value: string | undefined | null): boolean {
    const normalized = collapseWhitespace(value).toLowerCase();
    return !normalized || normalized === "extracted question set";
}

// ─── Main HTML generator ──────────────────────────────────────────────────────

export async function generateExamHtml(data: PdfData): Promise<string> {
    const TYPE_LABELS: Record<string, string> = {
        MCQ: "Multiple Choice Questions",
        TRUE_FALSE: "True / False",
        ASSERTION_REASON: "Assertion & Reason",
        MATCH_COLUMN: "Match the Column",
        FIB: "Fill in the Blanks",
        NUMERICAL: "Numerical Questions",
        SHORT_ANSWER: "Short Answer Questions",
        LONG_ANSWER: "Long Answer Questions",
        UNKNOWN: "Questions",
    };

    const includeAnswers = data.includeAnswers === true;
    const includeSections = data.includeSections === true;
    const questions = (data.questions || []).filter(isExamExportableQuestion);
    const normalizedTitle = isGenericExamTitle(data.title)
        ? collapseWhitespace(data.subject) || "Exam Paper"
        : collapseWhitespace(data.title);
    const logoSrc = await resolveExamImageSrc(data.logoPath, { keepAlpha: true });
    let body = "";
    let currentType: string | null = null;
    let globalCounter = 0;

    for (const q of questions) {
        globalCounter++;
        const qNum = globalCounter;
        const qType = q.questionType || "UNKNOWN";
        const ans = getQuestionAnswerText(q);
        const sol = getQuestionSolutionText(q);

        // Section heading when type changes
        if (includeSections && qType !== currentType) {
            currentType = qType;
            const label = TYPE_LABELS[qType] || qType;
            body += `<div class="section-heading">${esc(label)}</div>`;
        }

        let inner = "";

        // Question stem + diagram (async — compresses image before embedding)
        inner += stemHtml(qNum, q.questionHindi || "", q.questionEnglish || "");
        inner += await diagramHtml(q);

        // Type-specific options/body
        if (qType === "MCQ" || qType === "TRUE_FALSE") {
            inner += optionsHtml(q.options || []);

        } else if (qType === "ASSERTION_REASON") {
            if (stemAlreadyContainsAssertionStatements(q)) {
                inner += optionsHtml(q.options || []);
            } else {
                inner += assertionHtml(q.options || []);
            }

        } else if (qType === "MATCH_COLUMN") {
            const left = q.matchColumns?.left || [];
            const right = q.matchColumns?.right || [];
            if (left.length > 0 || right.length > 0) {
                inner += matchTableHtml(left, right);
            }
            if ((q.options || []).length > 0) {
                inner += `<div style="margin-left:14px;font-size:10.5pt;margin-top:2px;font-style:italic;">Codes:</div>`;
                inner += optionsHtml(q.options);
            }

        } else if (qType === "FIB") {
            inner += `<div class="blank-line">Ans: _________________________________________</div>`;

        } else if (qType === "NUMERICAL") {
            inner += `<div class="blank-line">Answer: _______________</div>`;

        } else if (qType === "SHORT_ANSWER" || qType === "LONG_ANSWER") {
            const lines = qType === "SHORT_ANSWER" ? 2 : 4;
            const lineHtml = `<div style="border-bottom:1px solid #bbb; height:18px; margin-bottom:4px;"></div>`;
            inner += `<div style="margin:4px 0 6px 14px;">${lineHtml.repeat(lines)}</div>`;
        }

        if (includeAnswers) {
            inner += answerHtml(ans, sol);
        }

        body += `<div class="question-block">${inner}</div>`;
    }

    const metaParts = [
        data.subject,
        data.date ? `Date: ${data.date}` : "",
    ].filter(Boolean).map(esc);

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>${esc(data.title || "Exam Paper")}</title>
    <style>${getEmbeddedHindiFontFace()}${CSS}</style>
</head>
<body>
<div class="page-wrapper">
    <div class="exam-header">
        <div class="exam-header-inner">
            ${logoSrc ? `<div class="exam-logo-wrap"><img class="exam-logo" src="${logoSrc}" alt="Institute logo" /></div>` : ""}
            <div class="exam-header-copy">
                <div class="exam-institute">${esc(data.instituteName || "")}</div>
                ${normalizedTitle ? `<div class="exam-title">${esc(normalizedTitle)}</div>` : ""}
                ${metaParts.length > 0 ? `<div class="exam-meta">${metaParts.join(" &nbsp;|&nbsp; ")}</div>` : ""}
            </div>
        </div>
    </div>
    ${body || "<p>No questions found.</p>"}
</div>
</body>
</html>`;
}

// ─── PDF renderer ─────────────────────────────────────────────────────────────

export async function generateExamPdf(data: PdfData): Promise<Buffer> {
    const html = await generateExamHtml(data);
    const questionCount = Array.isArray(data.questions) ? data.questions.length : 0;
    const navigationTimeout = Math.min(600000, Math.max(120000, questionCount * 80));
    const pdfTimeout = Math.min(600000, Math.max(180000, questionCount * 100));

    return withServerBrowserPage("exam pdf generation", async (page) => {
        const tmpFile = path.join(
            os.tmpdir(),
            `nexora-exam-pdf-${Date.now()}-${Math.random().toString(36).slice(2)}.html`
        );
        try {
            await fsp.writeFile(tmpFile, html, "utf8");
            await page.goto(`file://${tmpFile}`, {
                waitUntil: "domcontentloaded",
                timeout: navigationTimeout,
            });
        } finally {
            fsp.unlink(tmpFile).catch(() => {});
        }

        // domcontentloaded fires before web fonts finish decoding; printing
        // then would fall back to a font without Devanagari glyphs.
        try {
            await page.evaluate(async () => {
                await document.fonts.ready;
            });
        } catch {
            // Non-fatal: continue with whatever fonts are ready.
        }

        const pdf = await page.pdf({
            format: "A4",
            printBackground: true,
            margin: { top: "15mm", bottom: "15mm", left: "18mm", right: "18mm" },
            timeout: pdfTimeout,
        });

        return Buffer.from(pdf);
    });
}
