"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    Check,
    Download,
    FileText,
    Image as ImageIcon,
    Loader2,
    RotateCcw,
    Stamp,
    UploadCloud,
} from "lucide-react";

type Position = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

const POSITIONS: { value: Position; label: string }[] = [
    { value: "top-left", label: "Top left" },
    { value: "top-right", label: "Top right" },
    { value: "center", label: "Center" },
    { value: "bottom-left", label: "Bottom left" },
    { value: "bottom-right", label: "Bottom right" },
];

const POSITION_STYLE: Record<Position, React.CSSProperties> = {
    "top-left": { top: "4%", left: "4%" },
    "top-right": { top: "4%", right: "4%" },
    center: { top: "50%", left: "50%", transform: "translate(-50%, -50%)" },
    "bottom-left": { bottom: "4%", left: "4%" },
    "bottom-right": { bottom: "4%", right: "4%" },
};

const ACCEPTED_TARGET_TYPES = "application/pdf,image/png,image/jpeg,image/webp,image/gif";
const ACCEPTED_WATERMARK_TYPES = "image/png,image/jpeg,image/webp,image/gif";

function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function WatermarkWorkspace() {
    const [targetFile, setTargetFile] = useState<File | null>(null);
    const [targetPreviewUrl, setTargetPreviewUrl] = useState<string | null>(null);
    const [watermarkMode, setWatermarkMode] = useState<"logo" | "custom">("logo");
    const [customWatermarkFile, setCustomWatermarkFile] = useState<File | null>(null);
    const [customWatermarkPreviewUrl, setCustomWatermarkPreviewUrl] = useState<string | null>(null);
    const [orgLogoUrl, setOrgLogoUrl] = useState<string | null>(null);
    const [logoLoading, setLogoLoading] = useState(true);
    const [opacity, setOpacity] = useState(35);
    const [scale, setScale] = useState(22);
    const [position, setPosition] = useState<Position>("bottom-right");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const targetInputRef = useRef<HTMLInputElement>(null);
    const watermarkInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let cancelled = false;
        fetch("/api/content-studio/watermark")
            .then((res) => (res.ok ? res.json() : { logoUrl: null }))
            .then((data) => {
                if (!cancelled) setOrgLogoUrl(data.logoUrl || null);
            })
            .catch(() => {
                if (!cancelled) setOrgLogoUrl(null);
            })
            .finally(() => {
                if (!cancelled) setLogoLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!targetFile || !targetFile.type.startsWith("image/")) {
            setTargetPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(targetFile);
        setTargetPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [targetFile]);

    useEffect(() => {
        if (!customWatermarkFile) {
            setCustomWatermarkPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(customWatermarkFile);
        setCustomWatermarkPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [customWatermarkFile]);

    const previewWatermarkUrl = watermarkMode === "custom" ? customWatermarkPreviewUrl : orgLogoUrl;
    const isPdf = targetFile?.type === "application/pdf";
    const canSubmit = Boolean(targetFile) && (watermarkMode === "custom" ? Boolean(customWatermarkFile) : Boolean(orgLogoUrl)) && !isSubmitting;

    const helperText = useMemo(() => {
        if (watermarkMode === "logo" && !logoLoading && !orgLogoUrl) {
            return "Your organization has no logo saved yet. Upload a custom watermark image instead, or add a logo from Organization Profile.";
        }
        return null;
    }, [watermarkMode, logoLoading, orgLogoUrl]);

    async function handleApply() {
        if (!targetFile) return;
        setIsSubmitting(true);
        setErrorMessage(null);
        setSuccessMessage(null);
        try {
            const formData = new FormData();
            formData.append("file", targetFile);
            if (watermarkMode === "custom" && customWatermarkFile) {
                formData.append("watermark", customWatermarkFile);
            }
            formData.append("opacity", String(opacity / 100));
            formData.append("scale", String(scale / 100));
            formData.append("position", position);

            const response = await fetch("/api/content-studio/watermark", {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || "Failed to apply watermark");
            }

            const blob = await response.blob();
            const disposition = response.headers.get("Content-Disposition") || "";
            const match = /filename="([^"]+)"/.exec(disposition);
            const downloadName = match?.[1] || `watermarked-${targetFile.name}`;

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = downloadName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            setSuccessMessage("Watermark applied. Your download has started.");
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : "Failed to apply watermark");
        } finally {
            setIsSubmitting(false);
        }
    }

    function resetTarget() {
        setTargetFile(null);
        setSuccessMessage(null);
        setErrorMessage(null);
        if (targetInputRef.current) targetInputRef.current.value = "";
    }

    return (
        <div className="mb-6 flex h-[88vh] min-h-[680px] flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-marigold-50 to-marigold-50 text-marigold-600">
                    <Stamp className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                    <h1 className="text-sm font-extrabold tracking-tight text-slate-950">Watermark Studio</h1>
                    <p className="text-xs text-slate-500">Stamp your organization logo, or any image, onto PDFs and images.</p>
                </div>
                <span className="ml-auto rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-[11px] font-semibold text-marigold-700">
                    PDF &amp; image support
                </span>
            </div>

            <div className="flex flex-1 overflow-hidden">
                {/* Left panel: source + watermark selection */}
                <div className="w-[280px] shrink-0 overflow-y-auto border-r border-slate-100 bg-[#f4f6f8] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">1. File to watermark</p>
                    <button
                        type="button"
                        onClick={() => targetInputRef.current?.click()}
                        className="mt-2 flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center transition hover:border-marigold-300 hover:bg-marigold-50/40"
                    >
                        <UploadCloud className="h-5 w-5 text-slate-400" aria-hidden="true" />
                        <span className="text-xs font-semibold text-slate-600">
                            {targetFile ? "Replace file" : "Upload PDF or image"}
                        </span>
                        <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, GIF, or PDF · up to 25MB</span>
                    </button>
                    <input
                        ref={targetInputRef}
                        type="file"
                        accept={ACCEPTED_TARGET_TYPES}
                        className="hidden"
                        onChange={(event) => {
                            const file = event.target.files?.[0] || null;
                            setTargetFile(file);
                            setSuccessMessage(null);
                            setErrorMessage(null);
                        }}
                    />

                    {targetFile ? (
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                            {isPdf ? (
                                <FileText className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                            ) : (
                                <ImageIcon className="h-4 w-4 shrink-0 text-marigold-500" aria-hidden="true" />
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-slate-800">{targetFile.name}</p>
                                <p className="text-[10px] text-slate-400">{formatSize(targetFile.size)}</p>
                            </div>
                            <button
                                type="button"
                                onClick={resetTarget}
                                className="text-[10px] font-bold text-slate-400 hover:text-rose-500"
                            >
                                Clear
                            </button>
                        </div>
                    ) : null}

                    <p className="mt-6 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">2. Watermark image</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setWatermarkMode("logo")}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                                watermarkMode === "logo"
                                    ? "border-marigold-600 bg-marigold-600 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-marigold-200"
                            }`}
                        >
                            Org logo
                        </button>
                        <button
                            type="button"
                            onClick={() => setWatermarkMode("custom")}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                                watermarkMode === "custom"
                                    ? "border-marigold-600 bg-marigold-600 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-marigold-200"
                            }`}
                        >
                            Custom image
                        </button>
                    </div>

                    {watermarkMode === "custom" ? (
                        <button
                            type="button"
                            onClick={() => watermarkInputRef.current?.click()}
                            className="mt-3 flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-marigold-300"
                        >
                            <UploadCloud className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            {customWatermarkFile ? customWatermarkFile.name : "Choose watermark image"}
                        </button>
                    ) : null}
                    <input
                        ref={watermarkInputRef}
                        type="file"
                        accept={ACCEPTED_WATERMARK_TYPES}
                        className="hidden"
                        onChange={(event) => setCustomWatermarkFile(event.target.files?.[0] || null)}
                    />

                    {helperText ? (
                        <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-700">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {helperText}
                        </p>
                    ) : null}
                </div>

                {/* Center panel: live preview */}
                <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-6">
                    {targetFile && targetPreviewUrl ? (
                        <div className="relative max-h-full max-w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={targetPreviewUrl} alt="Upload preview" className="max-h-[60vh] max-w-full object-contain" />
                            {previewWatermarkUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={previewWatermarkUrl}
                                    alt="Watermark preview"
                                    className="pointer-events-none absolute"
                                    style={{
                                        ...POSITION_STYLE[position],
                                        width: `${scale}%`,
                                        opacity: opacity / 100,
                                    }}
                                />
                            ) : null}
                        </div>
                    ) : targetFile && isPdf ? (
                        <div className="flex flex-col items-center gap-3 text-center">
                            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-rose-50 text-rose-500">
                                <FileText className="h-7 w-7" aria-hidden="true" />
                            </span>
                            <p className="text-sm font-bold text-slate-700">{targetFile.name}</p>
                            <p className="text-xs text-slate-400">
                                Live preview isn&apos;t available for PDFs — the watermark is stamped on every page when you apply it.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-3 text-center text-slate-400">
                            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100">
                                <Stamp className="h-7 w-7" aria-hidden="true" />
                            </span>
                            <p className="text-sm font-semibold text-slate-500">Upload a PDF or image to preview the watermark</p>
                        </div>
                    )}
                </div>

                {/* Right panel: controls + apply */}
                <div className="w-[300px] shrink-0 overflow-y-auto border-l border-slate-100 bg-[#f4f6f8] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">Position</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        {POSITIONS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => setPosition(option.value)}
                                className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold transition ${
                                    position === option.value
                                        ? "border-marigold-600 bg-marigold-600 text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:border-marigold-200"
                                } ${option.value === "center" ? "col-span-2" : ""}`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>

                    <div className="mt-5">
                        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
                            <span>Opacity</span>
                            <span className="text-slate-700">{opacity}%</span>
                        </div>
                        <input
                            type="range"
                            min={5}
                            max={100}
                            value={opacity}
                            onChange={(event) => setOpacity(Number(event.target.value))}
                            className="mt-2 w-full accent-marigold-600"
                        />
                    </div>

                    <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
                            <span>Size</span>
                            <span className="text-slate-700">{scale}%</span>
                        </div>
                        <input
                            type="range"
                            min={5}
                            max={60}
                            value={scale}
                            onChange={(event) => setScale(Number(event.target.value))}
                            className="mt-2 w-full accent-marigold-600"
                        />
                    </div>

                    <button
                        type="button"
                        disabled={!canSubmit}
                        onClick={handleApply}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-marigold-600 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-marigold-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                        {isSubmitting ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Download className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isSubmitting ? "Applying..." : "Apply & download"}
                    </button>

                    {successMessage ? (
                        <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] leading-4 text-emerald-700">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {successMessage}
                        </p>
                    ) : null}
                    {errorMessage ? (
                        <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-4 text-rose-700">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {errorMessage}
                        </p>
                    ) : null}

                    {targetFile ? (
                        <button
                            type="button"
                            onClick={resetTarget}
                            className="mt-3 flex w-full items-center justify-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600"
                        >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Start over
                        </button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
