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
        <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.16),transparent_34%),linear-gradient(180deg,#eef4ff,#f8fafc)] px-5 py-6">
            <div className="mx-auto max-w-[1720px]">
                <header className="rounded-[32px] border border-white/70 bg-white/90 p-5 shadow-[0_28px_90px_-52px_rgba(15,23,42,0.35)] backdrop-blur">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-blue-500">Manual PDF Studio</p>
                            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Edit slide text and sizing before final download</h1>
                            <p className="mt-1 text-sm text-slate-500">{deckStatus}</p>
                            {loadedAt && <p className="mt-1 text-xs text-slate-400">Draft loaded {new Date(loadedAt).toLocaleString()}</p>}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link href="/content-studio/slides" className="btn btn-ghost text-xs">
                                Back
                            </Link>
                            <button
                                type="button"
                                onClick={() => void renderEditedPdf("preview")}
                                disabled={rendering}
                                className="btn btn-secondary text-xs"
                            >
                                {rendering ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
                                Render Preview
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (downloadHref) {
                                        downloadUrl(downloadHref, filename);
                                        return;
                                    }
                                    void renderEditedPdf("download");
                                }}
                                disabled={rendering}
                                className="btn btn-primary text-xs"
                            >
                                <Download className="mr-2 h-4 w-4" />
                                Download Edited PDF
                            </button>
                        </div>
                    </div>
                </header>

                <main className="mt-5 grid gap-5 xl:grid-cols-[300px_minmax(0,620px)_minmax(0,1fr)]">
                    <aside className="rounded-[28px] border border-slate-200 bg-white/95 p-4 shadow-[0_24px_70px_-48px_rgba(15,23,42,0.3)]">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">Slides</h2>
                            <span className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-500">
                                {questions.length}
                            </span>
                        </div>
                        <div className="mt-4 max-h-[calc(100vh-210px)] space-y-2 overflow-y-auto pr-1">
                            {questions.map((question, index) => (
                                <button
                                    key={question.clientId || `${question.number}-${index}`}
                                    type="button"
                                    onClick={() => setSelectedIndex(index)}
                                    className={`w-full rounded-2xl border p-3 text-left transition ${
                                        index === selectedIndex
                                            ? "border-blue-300 bg-blue-50 shadow-[0_18px_44px_-34px_rgba(59,130,246,0.45)]"
                                            : "border-slate-200 bg-white hover:border-blue-200"
                                    }`}
                                >
                                    <p className="text-sm font-bold text-slate-900">Q{question.number || index + 1}</p>
                                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                                        {question.questionHindi || question.questionEnglish || "No question text"}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </aside>

                    <section className="rounded-[28px] border border-slate-200 bg-white/95 p-5 shadow-[0_24px_70px_-48px_rgba(15,23,42,0.3)]">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-blue-500">Slide {selectedIndex + 1}</p>
                                <h2 className="mt-1 text-xl font-bold text-slate-950">Q{selectedQuestion.number}</h2>
                            </div>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
                                {selectedQuestion.questionType || "Question"}
                            </span>
                        </div>

                        <div className="mt-5 space-y-4">
                            <label className="block space-y-2">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Question Hindi</span>
                                <textarea
                                    value={selectedQuestion.questionHindi || ""}
                                    onChange={(event) => updateQuestionField("questionHindi", event.target.value)}
                                    className="min-h-[150px] w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-7 text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                />
                            </label>
                            <label className="block space-y-2">
                                <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Question English</span>
                                <textarea
                                    value={selectedQuestion.questionEnglish || ""}
                                    onChange={(event) => updateQuestionField("questionEnglish", event.target.value)}
                                    className="min-h-[150px] w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-7 text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                                />
                            </label>

                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <SlidersHorizontal className="h-4 w-4 text-blue-500" />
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
                                        <input
                                            type="range"
                                            min="0.7"
                                            max="1.35"
                                            step="0.05"
                                            value={Number(value)}
                                            onChange={(event) => updateScale(field as "questionScale" | "optionScale" | "structureScale", Number(event.target.value))}
                                            className="w-full accent-blue-600"
                                        />
                                    </label>
                                ))}
                                <label className="mb-3 block">
                                    <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                                        <span>Diagram size</span>
                                        <span>{Math.round(Number(diagramScale) * 100)}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0.55"
                                        max="1.8"
                                        step="0.05"
                                        value={Number(diagramScale)}
                                        onChange={(event) => updateScale("diagramScale", Number(event.target.value))}
                                        className="w-full accent-blue-600"
                                    />
                                </label>
                                <div className="grid gap-2 pt-1 text-sm font-semibold text-slate-700">
                                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                                        <span>Transparent diagram bg</span>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(diagramTransparentBg)}
                                            onChange={(event) => updateDiagramToggle("diagramTransparentBg", event.target.checked)}
                                            className="h-4 w-4 accent-blue-600"
                                        />
                                    </label>
                                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                                        <span>Tint to font color</span>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(diagramTintToText)}
                                            onChange={(event) => updateDiagramToggle("diagramTintToText", event.target.checked)}
                                            className="h-4 w-4 accent-blue-600"
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h3 className="text-sm font-bold text-slate-900">Options</h3>
                                {(selectedQuestion.options || []).map((option, optionIndex) => (
                                    <div key={optionIndex} className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                                        <input
                                            value={option.hindi || ""}
                                            onChange={(event) => updateOption(optionIndex, "hindi", event.target.value)}
                                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-100"
                                            placeholder={`Option ${optionIndex + 1} Hindi`}
                                        />
                                        <input
                                            value={option.english || ""}
                                            onChange={(event) => updateOption(optionIndex, "english", event.target.value)}
                                            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-100"
                                            placeholder={`Option ${optionIndex + 1} English`}
                                        />
                                    </div>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={() => toast.success("Manual edits are auto-saved in this browser draft.")}
                                className="btn btn-secondary text-xs"
                            >
                                <Save className="mr-2 h-4 w-4" />
                                Draft Auto Saved
                            </button>
                        </div>
                    </section>

                    <section className="rounded-[28px] border border-slate-200 bg-slate-950 p-4 shadow-[0_24px_70px_-48px_rgba(15,23,42,0.45)]">
                        <div className="mb-3 flex items-center justify-between gap-3 px-1">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Live PDF Preview</p>
                                <p className="mt-1 text-sm text-slate-300">Render after edits to inspect final pages.</p>
                            </div>
                            {previewUrl && (
                                <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
                                    Ready
                                </span>
                            )}
                        </div>
                        <div className="overflow-hidden rounded-[22px] border border-white/10 bg-white">
                            {previewUrl ? (
                                <iframe title="Edited PDF Preview" src={previewUrl} className="h-[calc(100vh-210px)] min-h-[640px] w-full bg-white" />
                            ) : (
                                <div className="flex h-[calc(100vh-210px)] min-h-[640px] items-center justify-center bg-slate-50 p-8 text-center text-sm text-slate-500">
                                    Make edits, then click Render Preview.
                                </div>
                            )}
                        </div>
                    </section>
                </main>
            </div>
        </div>
    );
}
