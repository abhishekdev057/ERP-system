import { NextRequest, NextResponse } from "next/server";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { generatePdf } from "@/lib/pdf-generator";
import { validateAndNormalizePdfInput } from "@/lib/pdf-validation";
import {
    buildSlidePreviewFilename,
    writeSlidePreviewPdf,
} from "@/lib/slides-preview-store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("slides");

        const body = (await request.json()) as Record<string, unknown>;
        const validation = validateAndNormalizePdfInput(body);

        if (!validation.ok) {
            return NextResponse.json(
                {
                    error: validation.error,
                    issues: validation.issues,
                },
                { status: 400 }
            );
        }

        const normalized = validation.value;
        // The institute's saved logo is authoritative for exported slides.
        const organization = auth.organizationId
            ? await prisma.organization.findUnique({
                where: { id: auth.organizationId },
                select: { name: true, logo: true },
            })
            : null;
        normalized.logoPath = organization?.logo || normalized.logoPath;
        normalized.instituteName = normalized.instituteName || organization?.name || "";
        const pdfBuffer = await generatePdf(normalized);
        const filename = buildSlidePreviewFilename(normalized.title, normalized.date);
        const preview = await writeSlidePreviewPdf(pdfBuffer, {
            filename,
            createdAt: new Date().toISOString(),
            questionCount: normalized.questions.length,
        });

        return NextResponse.json({
            ...preview,
            filename,
            byteLength: pdfBuffer.byteLength,
            questionCount: normalized.questions.length,
        });
    } catch (error) {
        if (error instanceof Response) return error;
        console.error("[slides-preview] Failed to create preview:", error);
        return NextResponse.json(
            {
                error: "Failed to render slide preview.",
                details: error instanceof Error ? error.message : String(error),
            },
            { status: 500 }
        );
    }
}
