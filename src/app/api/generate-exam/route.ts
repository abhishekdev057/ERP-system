import { NextRequest, NextResponse } from "next/server";
import { generateExamPdf } from "@/lib/exam-pdf-generator";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { getPdfDocumentById } from "@/lib/services/pdf-document-service";
import { validateAndNormalizePdfInput } from "@/lib/pdf-validation";
import { buildExamExportData, ExportOutputLanguageMode } from "@/lib/exam-export-data";
import type { PdfData } from "@/types/pdf";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function sanitize(v: string | undefined): string {
    return (v || "exam-paper").replace(/[\\/:"*?<>|]+/g, "-").trim();
}

function normalizeExamTitle(title: string | undefined, subject: string | undefined): string {
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle || cleanTitle.toLowerCase() === "extracted question set") {
        return String(subject || "").trim() || "Exam Paper";
    }
    return cleanTitle;
}

function parseBooleanValue(value: unknown): boolean {
    if (typeof value === "boolean") return value;
    const normalized = String(value || "").trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on";
}

function parseSelectedIndices(value: unknown): number[] | null {
    if (Array.isArray(value)) {
        const parsed = value
            .map((entry) => Number.parseInt(String(entry), 10))
            .filter((entry) => Number.isFinite(entry) && entry >= 0);
        return parsed.length > 0 ? parsed : null;
    }

    const raw = String(value || "").trim();
    if (!raw) return null;

    const parsed = raw
        .split(",")
        .map((entry) => Number.parseInt(entry.trim(), 10))
        .filter((entry) => Number.isFinite(entry) && entry >= 0);

    return parsed.length > 0 ? parsed : null;
}

async function parseExamRequestBody(request: NextRequest): Promise<Record<string, unknown>> {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        return (await request.json()) as Record<string, unknown>;
    }

    const formData = await request.formData();
    const body: Record<string, unknown> = {};

    formData.forEach((value, key) => {
        if (typeof value === "string") {
            body[key] = value;
        }
    });

    if (Object.prototype.hasOwnProperty.call(body, "selectedIndices")) {
        body.selectedIndices = parseSelectedIndices(body.selectedIndices);
    }

    if (Object.prototype.hasOwnProperty.call(body, "shuffleQuestions")) {
        body.shuffleQuestions = parseBooleanValue(body.shuffleQuestions);
    }

    if (Object.prototype.hasOwnProperty.call(body, "includeAnswers")) {
        body.includeAnswers = parseBooleanValue(body.includeAnswers);
    }

    if (Object.prototype.hasOwnProperty.call(body, "includeSections")) {
        body.includeSections = parseBooleanValue(body.includeSections);
    }

    return body;
}

export async function POST(request: NextRequest) {
    try {
        const data = await parseExamRequestBody(request);
        const auth = await enforceToolAccess("pdf-to-pdf");

        let exportData: unknown = data;

        if (typeof data?.documentId === "string" && data.documentId.trim()) {
            const document = await getPdfDocumentById(
                data.documentId.trim(),
                auth.organizationId,
                auth.userId,
                auth.role
            );

            if (!document) {
                return NextResponse.json({ error: "Document not found" }, { status: 404 });
            }

            const validation = validateAndNormalizePdfInput(document.jsonData);
            if (!validation.ok) {
                return NextResponse.json(
                    {
                        error: "Stored document payload is invalid",
                        issues: validation.issues,
                    },
                    { status: 422 }
                );
            }

            exportData = buildExamExportData(validation.value, {
                titleOverride: typeof data.titleOverride === "string" ? data.titleOverride : undefined,
                shuffleQuestions: parseBooleanValue(data.shuffleQuestions),
                outputLanguageMode: (
                    data.outputLanguageMode === "english" ||
                    data.outputLanguageMode === "hindi" ||
                    data.outputLanguageMode === "both"
                )
                    ? (data.outputLanguageMode as ExportOutputLanguageMode)
                    : "both",
                selectedIndices: parseSelectedIndices(data.selectedIndices),
            });
        }

        if (
            !exportData ||
            typeof exportData !== "object" ||
            !Array.isArray((exportData as { questions?: unknown }).questions)
        ) {
            return NextResponse.json({ error: "Invalid payload: questions array required" }, { status: 400 });
        }

        const exportPayload = exportData as Record<string, unknown> & {
            title?: string;
            date?: string;
            subject?: string;
            instituteName?: string;
            logoPath?: string;
            questions: unknown[];
        };

        const organization = auth.organizationId
            ? await prisma.organization.findUnique({
                where: { id: auth.organizationId },
                select: {
                    name: true,
                    logo: true,
                },
            })
            : null;

        const preparedData: PdfData = {
            ...exportPayload,
            title: normalizeExamTitle(exportPayload.title, exportPayload.subject),
            date: typeof exportPayload.date === "string" ? exportPayload.date : "",
            instituteName: String(exportPayload.instituteName || organization?.name || "").trim(),
            // The institute's saved logo is authoritative; a client-supplied
            // path is only a fallback for accounts without one.
            logoPath: organization?.logo
                || (typeof exportPayload.logoPath === "string" && exportPayload.logoPath.trim()
                    ? exportPayload.logoPath.trim()
                    : undefined),
            includeAnswers: parseBooleanValue(data.includeAnswers),
            includeSections: parseBooleanValue(data.includeSections),
        } as PdfData;

        const pdfBuffer = await generateExamPdf(preparedData);

        const filename = `${sanitize(preparedData.title)}-Exam-Paper.pdf`;
        const headers = new Headers();
        headers.set("Content-Type", "application/pdf");
        headers.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
        headers.set("Cache-Control", "no-store");
        headers.set("Content-Length", String(pdfBuffer.byteLength));

        return new NextResponse(new Uint8Array(pdfBuffer), { status: 200, headers });
    } catch (error) {
        if (error instanceof Response) {
            return error;
        }
        console.error("[generate-exam] Error:", error);
        return NextResponse.json(
            {
                error: "Failed to generate exam PDF",
                details: error instanceof Error ? error.message : String(error),
            },
            { status: 500 }
        );
    }
}
