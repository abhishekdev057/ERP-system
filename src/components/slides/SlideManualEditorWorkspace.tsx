"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Download, LoaderCircle, RefreshCcw, Save, SlidersHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import { SLIDE_MANUAL_EDITOR_STORAGE_KEY } from "@/lib/slides-manual-editor";
import type { PdfInput, Question, QuestionOption } from "@/types/pdf";

type ManualEditorDraft = {
    payload: PdfInput;
    documentTitle?: string;
    savedAt: string;
};

type PreviewResponse = {
    previewUrl?: string;
    downloadUrl?: string;
    filename?: string;
    questionCount?: number;
    error?: string;
    details?: string;
};

function clampScale(value: number) {
    if (!Number.isFinite(value)) return 1;
    return Math.min(1.35, Math.max(0.7, value));
}

function clampDiagramScale(value: number) {
    if (!Number.isFinite(value)) return 1;
    return Math.min(1.8, Math.max(0.55, value));
}

function downloadUrl(url: string, filename: string) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
}

export function SlideManualEditorWorkspace() {
    const [payload, setPayload] = useState<PdfInput | null>(null);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [downloadHref, setDownloadHref] = useState<string | null>(null);
    const [rendering, setRendering] = useState(false);
    const [loadedAt, setLoadedAt] = useState<string | null>(null);

    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(SLIDE_MANUAL_EDITOR_STORAGE_KEY);
            if (!raw) return;
            const draft = JSON.parse(raw) as ManualEditorDraft;
            if (draft?.payload?.questions?.length) {
                setPayload(draft.payload);
                setLoadedAt(draft.savedAt);
            }
        } catch {
            toast.error("Could not load manual editor draft.");
        }
    }, []);

    useEffect(() => {
        if (!payload) return;
        window.localStorage.setItem(
            SLIDE_MANUAL_EDITOR_STORAGE_KEY,
            JSON.stringify({
                payload,
                documentTitle: payload.title,
                savedAt: new Date().toISOString(),
            } satisfies ManualEditorDraft)
        );
    }, [payload]);

    const questions = payload?.questions || [];
    const selectedQuestion = questions[selectedIndex] || null;
    const filename = `${payload?.title || "edited-slides"}-manual.pdf`;

    const selectedOverrides = selectedQuestion?.slideOverrides || {};
    const usesBoardLikeTemplate = payload?.templateId === "board" || payload?.templateId === "simple";
    const questionScale = selectedOverrides.questionScale ?? 1;
    const optionScale = selectedOverrides.optionScale ?? 1;
    const structureScale = selectedOverrides.structureScale ?? 1;
    const diagramScale = selectedOverrides.diagramScale ?? 1;
    const diagramTransparentBg = selectedOverrides.diagramTransparentBg ?? usesBoardLikeTemplate;
    const diagramTintToText = selectedOverrides.diagramTintToText ?? usesBoardLikeTemplate;

    const deckStatus = useMemo(() => {
        if (!payload) return "No deck loaded";
        return `${payload.title || "Untitled deck"} · ${questions.length} slides · ${payload.templateId || "template"}`;
    }, [payload, questions.length]);

    const updateQuestion = (updater: (question: Question) => Question) => {
        setPayload((previous) => {
            if (!previous) return previous;
            return {
                ...previous,
                questions: previous.questions.map((question, index) =>
                    index === selectedIndex ? updater(question) : question
                ),
            };
        });
        setPreviewUrl(null);
        setDownloadHref(null);
    };

    const updateQuestionField = (field: keyof Pick<Question, "questionHindi" | "questionEnglish" | "answer">, value: string) => {
        updateQuestion((question) => ({ ...question, [field]: value }));
    };

    const updateOption = (optionIndex: number, field: keyof QuestionOption, value: string) => {
        updateQuestion((question) => ({
            ...question,
            options: (question.options || []).map((option, index) =>
                index === optionIndex ? { ...option, [field]: value } : option
            ),
        }));
    };

    const updateScale = (field: "questionScale" | "optionScale" | "structureScale" | "diagramScale", value: number) => {
        updateQuestion((question) => ({
            ...question,
            slideOverrides: {
                ...question.slideOverrides,
                [field]: field === "diagramScale" ? clampDiagramScale(value) : clampScale(value),
            },
        }));
    };

    const updateDiagramToggle = (field: "diagramTransparentBg" | "diagramTintToText", value: boolean) => {
        updateQuestion((question) => ({
            ...question,
            slideOverrides: {
                ...question.slideOverrides,
                [field]: value,
            },
        }));
    };

    const renderEditedPdf = async (mode: "preview" | "download") => {
        if (!payload) {
            toast.error("No manual editor draft found. Open it from Slides Workspace first.");
            return;
        }

        setRendering(true);
        try {
            const response = await fetch("/api/content-studio/slides-preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...payload,
                    shouldSave: false,
                }),
            });
            const data = (await response.json()) as PreviewResponse;
            if (!response.ok || !data.previewUrl || !data.downloadUrl) {
                throw new Error(data.error || data.details || "Manual PDF render failed.");
            }

            setPreviewUrl(data.previewUrl);
            setDownloadHref(data.downloadUrl);
            if (mode === "download") {
                downloadUrl(data.downloadUrl, data.filename || filename);
            } else {
                toast.success(`Edited preview ready with ${data.questionCount || questions.length} slides.`);
            }
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : "Manual PDF render failed.");
        } finally {
            setRendering(false);
        }
    };

    if (!payload || !selectedQuestion) {
        return (
            <div className="min-h-screen bg-slate-100 px-6 py-10">
                <div className="mx-auto max-w-3xl rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-[0_28px_80px_-48px_rgba(15,23,42,0.32)]">
                    <h1 className="text-2xl font-bold text-slate-950">Manual slide editor is waiting</h1>
                    <p className="mt-3 text-sm leading-6 text-slate-500">
                        Open this page from Slides Workspace so it can load the exact deck, theme, and output language.
                    </p>
                    <Link href="/content-studio/slides" className="btn btn-primary mt-6 text-xs">
                        Back to Slides Workspace
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="page-container page-container-studio">
            <div className="mb-6 flex h-[85vh] min-h-[640px] flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
                {/* Header bar */}
                <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-white px-5 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-marigold-500 text-white">
                        <SlidersHorizontal className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-marigold-500">Manual PDF Studio</p>
                        <p className="line-clamp-1 text-sm font-bold text-slate-900">{deckStatus}</p>
                    </div>
                    {loadedAt && (
                        <span className="hidden shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-500 xl:block">
                            Draft saved {new Date(loadedAt).toLocaleString()}
                        </span>
                    )}
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                        <Link href="/content-studio/slides" className="btn btn-ghost text-xs">Back</Link>
                        <button type="button" onClick={() => void renderEditedPdf("preview")} disabled={rendering} className="btn btn-secondary text-xs">
                            {rendering ? <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-1.5 h-4 w-4" />}
                            Render Preview
                        </button>
                        <button type="button" onClick={() => { if (downloadHref) { downloadUrl(downloadHref, filename); return; } void renderEditedPdf("download"); }} disabled={rendering} className="btn btn-primary text-xs">
                            <Download className="mr-1.5 h-4 w-4" />
                            Download PDF
                        </button>
                    </div>
                </div>

                {/* 3-panel body */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left: slides list */}
                    <div className="flex w-[240px] shrink-0 flex-col overflow-hidden border-r border-slate-100 bg-[#f4f6f8]">
                        <div className="shrink-0 border-b border-slate-200/60 p-3">
                            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">
                                Slides · {questions.length}
                            </p>
                        </div>
                        <div className="flex-1 space-y-2 overflow-y-auto p-3">
                            {questions.map((question, index) => (
                                <button
                                    key={question.clientId || `${question.number}-${index}`}
                                    type="button"
                                    onClick={() => setSelectedIndex(index)}
                                    className={`w-full rounded-xl border p-3 text-left transition ${
                                        index === selectedIndex
                                            ? "border-marigold-300 bg-white shadow-[0_8px_24px_-12px_rgba(59,130,246,0.3)]"
                                            : "border-slate-200/60 bg-white/50 hover:border-marigold-200 hover:bg-white"
                                    }`}
                                >
                                    <p className="text-xs font-bold text-slate-900">Q{question.number || index + 1}</p>
                                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-5 text-slate-400">
                                        {question.questionHindi || question.questionEnglish || "No text"}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Center: edit form */}
                    <div className="flex flex-1 flex-col overflow-hidden">
                        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-5 py-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-marigold-500">Slide {selectedIndex + 1}</p>
                                <p className="text-sm font-bold text-slate-900">Q{selectedQuestion.number}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
                                    {selectedQuestion.questionType || "MCQ"}
                                </span>
                                <button type="button" onClick={() => toast.success("Manual edits are auto-saved in this browser draft.")} className="btn btn-ghost text-xs">
                                    <Save className="mr-1.5 h-3.5 w-3.5" />
                                    Auto Saved
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 space-y-4 overflow-y-auto p-5">
                            <label className="block space-y-2">
                                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Question Hindi</span>
                                <textarea
                                    value={selectedQuestion.questionHindi || ""}
                                    onChange={(event) => updateQuestionField("questionHindi", event.target.value)}
                                    className="min-h-[120px] w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-7 text-slate-800 outline-none transition focus:border-marigold-300 focus:bg-white focus:ring-4 focus:ring-marigold-100"
                                />
                            </label>
                            <label className="block space-y-2">
                                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Question English</span>
                                <textarea
                                    value={selectedQuestion.questionEnglish || ""}
                                    onChange={(event) => updateQuestionField("questionEnglish", event.target.value)}
                                    className="min-h-[120px] w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-7 text-slate-800 outline-none transition focus:border-marigold-300 focus:bg-white focus:ring-4 focus:ring-marigold-100"
                                />
                            </label>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <SlidersHorizontal className="h-4 w-4 text-marigold-500" />
                                    <h3 className="text-sm font-bold text-slate-900">Per-slide font controls</h3>
                                </div>
                                {[
                                    ["questionScale", "Question text", questionScale],
                                    ["optionScale", "Options", optionScale],
                                    ["structureScale", "Structured blocks", structureScale],
                                ].map(([field, label, value]) => (
                                    <label key={String(field)} className="mb-3 block">
                                        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                                            <span>{String(label)}</span>
                                            <span>{Math.round(Number(value) * 100)}%</span>
                                        </div>
                                        <input type="range" min="0.7" max="1.35" step="0.05" value={Number(value)}
                                            onChange={(event) => updateScale(field as "questionScale" | "optionScale" | "structureScale", Number(event.target.value))}
                                            className="w-full accent-marigold-600"
                                        />
                                    </label>
                                ))}
                                <label className="mb-3 block">
                                    <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                                        <span>Diagram size</span>
                                        <span>{Math.round(Number(diagramScale) * 100)}%</span>
                                    </div>
                                    <input type="range" min="0.55" max="1.8" step="0.05" value={Number(diagramScale)}
                                        onChange={(event) => updateScale("diagramScale", Number(event.target.value))}
                                        className="w-full accent-marigold-600"
                                    />
                                </label>
                                <div className="grid gap-2 pt-1 text-sm font-semibold text-slate-700">
                                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                                        <span>Transparent diagram bg</span>
                                        <input type="checkbox" checked={Boolean(diagramTransparentBg)}
                                            onChange={(event) => updateDiagramToggle("diagramTransparentBg", event.target.checked)}
                                            className="h-4 w-4 accent-marigold-600" />
                                    </label>
                                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                                        <span>Tint to font color</span>
                                        <input type="checkbox" checked={Boolean(diagramTintToText)}
                                            onChange={(event) => updateDiagramToggle("diagramTintToText", event.target.checked)}
                                            className="h-4 w-4 accent-marigold-600" />
                                    </label>
                                </div>
                            </div>
                            {(selectedQuestion.options || []).length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-bold text-slate-900">Options</h3>
                                    {(selectedQuestion.options || []).map((option, optionIndex) => (
                                        <div key={optionIndex} className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                                            <input value={option.hindi || ""} onChange={(event) => updateOption(optionIndex, "hindi", event.target.value)}
                                                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                                placeholder={`Option ${optionIndex + 1} Hindi`} />
                                            <input value={option.english || ""} onChange={(event) => updateOption(optionIndex, "english", event.target.value)}
                                                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-marigold-300 focus:ring-4 focus:ring-marigold-100"
                                                placeholder={`Option ${optionIndex + 1} English`} />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: dark preview */}
                    <div className="flex w-[420px] shrink-0 flex-col overflow-hidden border-l border-slate-100 bg-slate-950">
                        <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 py-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Live PDF Preview</p>
                                <p className="text-xs text-slate-300">Render after edits to inspect final pages.</p>
                            </div>
                            {previewUrl && (
                                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[10px] font-semibold text-emerald-400">Ready</span>
                            )}
                        </div>
                        <div className="flex-1 overflow-hidden">
                            {previewUrl ? (
                                <iframe title="Edited PDF Preview" src={previewUrl} className="h-full w-full bg-white" />
                            ) : (
                                <div className="flex h-full items-center justify-center p-8 text-center">
                                    {rendering ? (
                                        <div className="flex flex-col items-center gap-3">
                                            <LoaderCircle className="h-8 w-8 animate-spin text-marigold-400" />
                                            <p className="text-sm text-slate-300">Rendering slides…</p>
                                        </div>
                                    ) : (
                                        <p className="text-sm text-slate-400">Make edits, then click Render Preview.</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
