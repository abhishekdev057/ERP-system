import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { enforceToolAccess } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { readPublicAsset } from "@/lib/organization-assets";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const auth = await enforceToolAccess("watermark");
        const organization = auth.organizationId
            ? await prisma.organization.findUnique({ where: { id: auth.organizationId }, select: { logo: true } })
            : null;
        return NextResponse.json({ logoUrl: organization?.logo || null });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("Watermark logo lookup error:", error);
        return NextResponse.json({ error: "Failed to load organization logo" }, { status: 500 });
    }
}

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const ALLOWED_TARGET_TYPES = [...ALLOWED_IMAGE_TYPES, "application/pdf"];
const MAX_TARGET_SIZE = 25 * 1024 * 1024; // 25MB
const MAX_WATERMARK_SIZE = 5 * 1024 * 1024; // 5MB

type WatermarkPosition = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
const VALID_POSITIONS: WatermarkPosition[] = ["center", "top-left", "top-right", "bottom-left", "bottom-right"];

function clamp(value: number, min: number, max: number) {
    if (Number.isNaN(value)) return min;
    return Math.min(max, Math.max(min, value));
}

function parsePosition(value: FormDataEntryValue | null): WatermarkPosition {
    const candidate = String(value || "");
    return (VALID_POSITIONS as string[]).includes(candidate) ? (candidate as WatermarkPosition) : "bottom-right";
}

// Placement is computed in top-left image space (y grows downward) for both
// raster images and PDF pages; the PDF branch converts to PDF's
// bottom-left-origin coordinate space right before drawing.
function computePlacement(
    containerWidth: number,
    containerHeight: number,
    watermarkAspect: number,
    scale: number,
    position: WatermarkPosition
) {
    const width = Math.max(16, containerWidth * scale);
    const height = width / watermarkAspect;
    const margin = Math.max(8, containerWidth * 0.035);

    let left: number;
    let top: number;
    switch (position) {
        case "top-left":
            left = margin;
            top = margin;
            break;
        case "top-right":
            left = containerWidth - width - margin;
            top = margin;
            break;
        case "bottom-left":
            left = margin;
            top = containerHeight - height - margin;
            break;
        case "center":
            left = (containerWidth - width) / 2;
            top = (containerHeight - height) / 2;
            break;
        case "bottom-right":
        default:
            left = containerWidth - width - margin;
            top = containerHeight - height - margin;
            break;
    }

    return { left, top, width, height };
}

// Normalizes any supported watermark image to an RGBA PNG with its alpha
// channel pre-scaled by `opacity`, so both the PDF and image render paths
// share one opacity mechanism instead of two.
async function buildWatermarkPng(bytes: Buffer, opacity: number): Promise<Buffer> {
    return sharp(bytes)
        .ensureAlpha()
        .linear([1, 1, 1, opacity], [0, 0, 0, 0])
        .png()
        .toBuffer();
}

function baseName(fileName: string) {
    const withoutExt = fileName.replace(/\.[^/.]+$/, "");
    return withoutExt || "file";
}

export async function POST(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("watermark");

        const formData = await request.formData();
        const file = formData.get("file") as File | null;
        const watermarkFile = formData.get("watermark") as File | null;
        const opacity = clamp(parseFloat(String(formData.get("opacity") || "0.35")), 0.05, 1);
        const scale = clamp(parseFloat(String(formData.get("scale") || "0.22")), 0.05, 0.6);
        const position = parsePosition(formData.get("position"));

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }
        if (!ALLOWED_TARGET_TYPES.includes(file.type)) {
            return NextResponse.json({ error: "Unsupported file type. Upload a PDF, PNG, JPG, WEBP, or GIF." }, { status: 400 });
        }
        if (file.size > MAX_TARGET_SIZE) {
            return NextResponse.json({ error: "File too large. Maximum 25MB." }, { status: 413 });
        }

        let watermarkBytes: Buffer;
        if (watermarkFile) {
            if (!ALLOWED_IMAGE_TYPES.includes(watermarkFile.type)) {
                return NextResponse.json({ error: "Watermark image must be PNG, JPG, WEBP, or GIF." }, { status: 400 });
            }
            if (watermarkFile.size > MAX_WATERMARK_SIZE) {
                return NextResponse.json({ error: "Watermark image too large. Maximum 5MB." }, { status: 413 });
            }
            watermarkBytes = Buffer.from(await watermarkFile.arrayBuffer());
        } else {
            const organizationId = auth.organizationId;
            const organization = organizationId
                ? await prisma.organization.findUnique({ where: { id: organizationId }, select: { logo: true } })
                : null;
            if (!organization?.logo) {
                return NextResponse.json(
                    { error: "No organization logo is set. Upload a watermark image or add a logo in Organization Profile." },
                    { status: 400 }
                );
            }
            watermarkBytes = await readPublicAsset(organization.logo);
        }

        const watermarkMeta = await sharp(watermarkBytes).metadata();
        const watermarkAspect = (watermarkMeta.width || 1) / (watermarkMeta.height || 1);
        const watermarkPng = await buildWatermarkPng(watermarkBytes, opacity);

        const targetBuffer = Buffer.from(await file.arrayBuffer());
        const originalName = baseName(file.name || "file");

        if (file.type === "application/pdf") {
            const pdfDoc = await PDFDocument.load(targetBuffer);
            const embeddedWatermark = await pdfDoc.embedPng(watermarkPng);
            const pages = pdfDoc.getPages();

            for (const page of pages) {
                const { width: pageWidth, height: pageHeight } = page.getSize();
                const placement = computePlacement(pageWidth, pageHeight, watermarkAspect, scale, position);
                page.drawImage(embeddedWatermark, {
                    x: placement.left,
                    y: pageHeight - placement.top - placement.height,
                    width: placement.width,
                    height: placement.height,
                });
            }

            const outputBytes = await pdfDoc.save();
            return new NextResponse(new Uint8Array(outputBytes), {
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": `attachment; filename="watermarked-${originalName}.pdf"`,
                },
            });
        }

        const targetMeta = await sharp(targetBuffer).metadata();
        const targetWidth = targetMeta.width || 1;
        const targetHeight = targetMeta.height || 1;
        const placement = computePlacement(targetWidth, targetHeight, watermarkAspect, scale, position);
        const resizedWatermark = await sharp(watermarkPng)
            .resize(Math.round(placement.width), Math.round(placement.height))
            .toBuffer();

        const outputBuffer = await sharp(targetBuffer)
            .composite([{ input: resizedWatermark, left: Math.round(placement.left), top: Math.round(placement.top) }])
            .toBuffer();

        const extension = (file.type.split("/")[1] || "png").replace("jpeg", "jpg");
        return new NextResponse(new Uint8Array(outputBuffer), {
            headers: {
                "Content-Type": file.type,
                "Content-Disposition": `attachment; filename="watermarked-${originalName}.${extension}"`,
            },
        });
    } catch (error) {
        if (error instanceof NextResponse) return error;
        console.error("Watermark error:", error);
        return NextResponse.json({ error: "Failed to apply watermark" }, { status: 500 });
    }
}
