"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Stamp,
  UploadCloud,
} from "lucide-react";
import { fetchUploadWithRetry } from "@/lib/client-upload";

type Position = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
type ViewKind = "source" | "output";

type WatermarkJob = {
  id: string;
  sourceFileName: string;
  sourceMimeType: string;
  sourceSizeBytes: number;
  sourcePageCount?: number | null;
  sourceUrl: string;
  watermarkMode: string;
  watermarkFileName: string;
  watermarkUrl: string;
  outputFileName: string;
  outputMimeType: string;
  outputSizeBytes: number;
  outputUrl: string;
  downloadUrl: string;
  position: Position;
  opacity: number;
  scale: number;
  status: string;
  createdAt: string;
};

const POSITIONS: Array<{ value: Position; label: string }> = [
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
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function WatermarkWorkspace() {
  const [jobs, setJobs] = useState<WatermarkJob[]>([]);
  const [activeJob, setActiveJob] = useState<WatermarkJob | null>(null);
  const [viewKind, setViewKind] = useState<ViewKind>("output");
  const [targetFile, setTargetFile] = useState<File | null>(null);
  const [targetPreviewUrl, setTargetPreviewUrl] = useState<string | null>(null);
  const [watermarkMode, setWatermarkMode] = useState<"logo" | "custom">("logo");
  const [customWatermarkFile, setCustomWatermarkFile] = useState<File | null>(null);
  const [customWatermarkPreviewUrl, setCustomWatermarkPreviewUrl] = useState<string | null>(null);
  const [orgLogoUrl, setOrgLogoUrl] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(35);
  const [scale, setScale] = useState(22);
  const [position, setPosition] = useState<Position>("bottom-right");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const targetInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);
  const pdfDocumentRef = useRef<any>(null);
  const previewBlobUrlRef = useRef<string | null>(null);
  const previewRunRef = useRef(0);

  const clearPreviewBlob = () => {
    if (previewBlobUrlRef.current) URL.revokeObjectURL(previewBlobUrlRef.current);
    previewBlobUrlRef.current = null;
  };

  const loadWorkspace = async () => {
    try {
      const response = await fetch("/api/content-studio/watermark", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to load Watermark Studio");
      const nextJobs = Array.isArray(data.jobs) ? data.jobs : [];
      setOrgLogoUrl(data.logoUrl || null);
      setJobs(nextJobs);
      if (!targetFile && !activeJob && nextJobs[0]) setActiveJob(nextJobs[0]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load Watermark Studio");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWorkspace();
    return clearPreviewBlob;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!customWatermarkFile) {
      setCustomWatermarkPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(customWatermarkFile);
    setCustomWatermarkPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [customWatermarkFile]);

  const renderPdfPage = async (pageNumber: number, runId = previewRunRef.current) => {
    const document = pdfDocumentRef.current;
    if (!document || runId !== previewRunRef.current) return;
    setPreviewLoading(true);
    try {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.25 });
      const canvas = window.document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: context, viewport, canvas }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
      canvas.width = 0;
      canvas.height = 0;
      if (!blob || runId !== previewRunRef.current) return;
      clearPreviewBlob();
      const url = URL.createObjectURL(blob);
      previewBlobUrlRef.current = url;
      setTargetPreviewUrl(url);
      setPdfPage(pageNumber);
    } finally {
      if (runId === previewRunRef.current) setPreviewLoading(false);
    }
  };

  const openPdfPreview = async (source: File | string) => {
    const runId = previewRunRef.current + 1;
    previewRunRef.current = runId;
    clearPreviewBlob();
    setPreviewLoading(true);
    setTargetPreviewUrl(null);
    setPdfPage(1);
    try {
      const runtimeUrl = "/pdfjs/pdf.mjs";
      const pdfjs: any = await import(/* webpackIgnore: true */ runtimeUrl);
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      let buffer: ArrayBuffer;
      if (source instanceof File) buffer = await source.arrayBuffer();
      else {
        const response = await fetch(source, { cache: "no-store" });
        if (!response.ok) throw new Error("Saved PDF preview could not be opened");
        buffer = await response.arrayBuffer();
      }
      const document = await pdfjs.getDocument({
        data: new Uint8Array(buffer),
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        wasmUrl: "/pdfjs/wasm/",
      }).promise;
      if (runId !== previewRunRef.current) return;
      pdfDocumentRef.current = document;
      setPdfPageCount(document.numPages);
      await renderPdfPage(1, runId);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "PDF preview failed");
      setPreviewLoading(false);
    }
  };

  const openImagePreview = (url: string) => {
    previewRunRef.current += 1;
    pdfDocumentRef.current = null;
    setPreviewLoading(false);
    setPdfPageCount(0);
    setPdfPage(1);
    clearPreviewBlob();
    setTargetPreviewUrl(url);
  };

  const chooseTarget = (file: File | null) => {
    setTargetFile(file);
    setActiveJob(null);
    setViewKind("source");
    setSuccessMessage(null);
    setErrorMessage(null);
    if (!file) {
      previewRunRef.current += 1;
      pdfDocumentRef.current = null;
      setPreviewLoading(false);
      setTargetPreviewUrl(null);
      setPdfPageCount(0);
      return;
    }
    if (file.type === "application/pdf") void openPdfPreview(file);
    else {
      clearPreviewBlob();
      const url = URL.createObjectURL(file);
      previewBlobUrlRef.current = url;
      previewRunRef.current += 1;
      pdfDocumentRef.current = null;
      setPreviewLoading(false);
      setPdfPageCount(0);
      setPdfPage(1);
      setTargetPreviewUrl(url);
    }
  };

  const openJob = (job: WatermarkJob, kind: ViewKind = "output") => {
    setActiveJob(job);
    setTargetFile(null);
    setViewKind(kind);
    setSuccessMessage(null);
    setErrorMessage(null);
    setOpacity(Math.round(job.opacity * 100));
    setScale(Math.round(job.scale * 100));
    setPosition(job.position);
  };

  useEffect(() => {
    if (!activeJob) return;
    const mime = viewKind === "output" ? activeJob.outputMimeType : activeJob.sourceMimeType;
    const url = viewKind === "output" ? activeJob.outputUrl : activeJob.sourceUrl;
    if (mime === "application/pdf") void openPdfPreview(url);
    else openImagePreview(url);
    // Run only when the selected saved file/view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, viewKind]);

  const previewWatermarkUrl = activeJob
    ? activeJob.watermarkUrl
    : watermarkMode === "custom"
      ? customWatermarkPreviewUrl
      : orgLogoUrl;
  const showOverlay = Boolean(targetPreviewUrl) && (targetFile !== null || (activeJob && viewKind === "source"));
  const canSubmit = Boolean(targetFile)
    && (watermarkMode === "custom" ? Boolean(customWatermarkFile) : Boolean(orgLogoUrl))
    && !isSubmitting;
  const isPdf = targetFile?.type === "application/pdf"
    || (activeJob ? (viewKind === "output" ? activeJob.outputMimeType : activeJob.sourceMimeType) === "application/pdf" : false);

  const helperText = useMemo(() => watermarkMode === "logo" && !orgLogoUrl
    ? "No organization logo is saved. Upload a custom watermark or add the logo in Organization Profile."
    : null, [watermarkMode, orgLogoUrl]);

  const handleApply = async () => {
    if (!targetFile) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", targetFile);
      if (watermarkMode === "custom" && customWatermarkFile) formData.append("watermark", customWatermarkFile);
      formData.append("opacity", String(opacity / 100));
      formData.append("scale", String(scale / 100));
      formData.append("position", position);
      const response = await fetchUploadWithRetry("/api/content-studio/watermark", { method: "POST", body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to apply watermark");
      const job: WatermarkJob = data.job;
      setJobs((current) => [job, ...current.filter((item) => item.id !== job.id)]);
      setTargetFile(null);
      setActiveJob(job);
      setViewKind("output");
      setSuccessMessage("Saved successfully. The original, logo, and processed output are available in history.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to apply watermark");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startNew = () => {
    previewRunRef.current += 1;
    pdfDocumentRef.current = null;
    setActiveJob(null);
    setTargetFile(null);
    setTargetPreviewUrl(null);
    setPdfPageCount(0);
    setPreviewLoading(false);
    setSuccessMessage(null);
    setErrorMessage(null);
    clearPreviewBlob();
    if (targetInputRef.current) targetInputRef.current.value = "";
  };

  if (loading) {
    return <div className="grid min-h-[640px] place-items-center rounded-[28px] border border-slate-200 bg-white"><Loader2 className="h-7 w-7 animate-spin text-marigold-600" /></div>;
  }

  return (
    <div className="mb-6 min-h-[760px] overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_28px_80px_-48px_rgba(15,23,42,.4)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-white via-amber-50/50 to-violet-50/40 px-5 py-4">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-marigold-600 text-white"><Stamp className="h-5 w-5" /></span>
        <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-marigold-700">Persistent creative workspace</p><h1 className="text-lg font-extrabold text-slate-950">Watermark Studio</h1><p className="text-xs text-slate-500">Preview the exact placement, save every original and output, and reopen them anytime.</p></div>
        <button type="button" onClick={startNew} className="btn btn-primary ml-auto"><Plus className="h-4 w-4" /> New watermark</button>
      </header>

      <div className="grid min-h-[680px] xl:grid-cols-[280px_minmax(0,1fr)_300px]">
        <aside className="border-b border-slate-100 bg-slate-50/70 p-4 xl:border-b-0 xl:border-r">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">Upload</p>
          <label className="mt-2 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition hover:border-marigold-400 hover:bg-amber-50/40">
            <UploadCloud className="h-5 w-5 text-marigold-600" />
            <strong className="text-xs text-slate-700">Upload PDF or image</strong>
            <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, GIF or PDF · 25MB</span>
            <input ref={targetInputRef} type="file" accept={ACCEPTED_TARGET_TYPES} className="hidden" onChange={(event) => chooseTarget(event.target.files?.[0] || null)} />
          </label>
          {targetFile ? <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5">{targetFile.type === "application/pdf" ? <FileText className="h-4 w-4 text-rose-500" /> : <ImageIcon className="h-4 w-4 text-violet-500" />}<div className="min-w-0"><p className="truncate text-xs font-bold text-slate-700">{targetFile.name}</p><p className="text-[10px] text-slate-400">{formatSize(targetFile.size)}{pdfPageCount ? ` · ${pdfPageCount} pages` : ""}</p></div></div> : null}

          <div className="mt-6 flex items-center justify-between"><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">Saved history</p><span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-400">{jobs.length}</span></div>
          <div className="mt-2 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {jobs.map((job) => <button key={job.id} type="button" onClick={() => openJob(job)} className={`w-full rounded-xl border p-3 text-left transition ${activeJob?.id === job.id ? "border-marigold-400 bg-amber-50" : "border-slate-200 bg-white hover:border-slate-300"}`}><div className="flex items-start gap-2">{job.outputMimeType === "application/pdf" ? <FileText className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" /> : <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />}<div className="min-w-0 flex-1"><strong className="block truncate text-xs text-slate-800">{job.outputFileName}</strong><p className="mt-0.5 text-[10px] text-slate-400">{job.sourcePageCount ? `${job.sourcePageCount} pages · ` : ""}{formatSize(job.outputSizeBytes)}</p><p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-marigold-700">{shortDate(job.createdAt)} · {job.watermarkMode === "CUSTOM" ? "Custom" : "Org logo"}</p></div></div></button>)}
            {!jobs.length ? <div className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center"><History className="mx-auto h-5 w-5 text-slate-300" /><p className="mt-2 text-xs text-slate-400">Saved outputs will appear here.</p></div> : null}
          </div>
        </aside>

        <main className="flex min-w-0 flex-col bg-[radial-gradient(circle_at_top,#fff7ed_0,white_45%)] p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Live preview</p><h2 className="text-sm font-bold text-slate-800">{activeJob ? activeJob.outputFileName : targetFile?.name || "Your watermarked file"}</h2></div>
            {activeJob ? <div className="flex rounded-xl border border-slate-200 bg-white p-1"><button type="button" onClick={() => setViewKind("source")} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${viewKind === "source" ? "bg-slate-900 text-white" : "text-slate-500"}`}>Original + placement</button><button type="button" onClick={() => setViewKind("output")} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${viewKind === "output" ? "bg-slate-900 text-white" : "text-slate-500"}`}>Saved output</button></div> : null}
          </div>

          <div className="relative mt-4 flex min-h-[520px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/80 p-4">
            {previewLoading ? <div className="absolute inset-0 z-20 grid place-items-center bg-white/75"><div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-marigold-600" /><p className="mt-2 text-xs text-slate-500">Rendering preview…</p></div></div> : null}
            {targetPreviewUrl ? <div className="relative max-h-full max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"><img src={targetPreviewUrl} alt={isPdf ? `PDF page ${pdfPage}` : "Watermark preview"} className="max-h-[540px] max-w-full object-contain" />{showOverlay && previewWatermarkUrl ? <img src={previewWatermarkUrl} alt="Logo placement preview" className="pointer-events-none absolute max-h-[92%] object-contain" style={{ ...POSITION_STYLE[activeJob?.position || position], width: `${(activeJob?.scale || scale / 100) * 100}%`, opacity: activeJob?.opacity ?? opacity / 100 }} /> : null}</div> : <div className="text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white text-slate-300 shadow-sm"><Eye className="h-7 w-7" /></span><p className="mt-3 text-sm font-semibold text-slate-500">Upload a file or open a saved result</p><p className="mt-1 text-xs text-slate-400">PDF pages and images preview here with the selected logo placement.</p></div>}
          </div>
          {pdfPageCount > 0 ? <div className="mt-3 flex items-center justify-center gap-3"><button aria-label="Previous PDF page" type="button" disabled={pdfPage <= 1 || previewLoading} onClick={() => void renderPdfPage(pdfPage - 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><span className="text-xs font-semibold text-slate-500">Page {pdfPage} of {pdfPageCount}</span><button aria-label="Next PDF page" type="button" disabled={pdfPage >= pdfPageCount || previewLoading} onClick={() => void renderPdfPage(pdfPage + 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div> : null}
        </main>

        <aside className="border-t border-slate-100 bg-slate-50/70 p-4 xl:border-l xl:border-t-0">
          {activeJob ? <>
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">Saved output</p>
            <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3"><p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800"><Check className="h-4 w-4" /> Permanently saved</p><p className="mt-1 text-[10px] leading-relaxed text-emerald-700">Original upload, exact logo used, settings and processed output are stored privately.</p></div>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Logo used</p><div className="mt-2 flex items-center gap-3"><span className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><img src={activeJob.watermarkUrl} alt="Saved watermark logo" className="max-h-12 max-w-12 object-contain" /></span><div><strong className="block text-xs text-slate-800">{activeJob.watermarkMode === "CUSTOM" ? "Custom watermark" : "Organization logo"}</strong><span className="text-[10px] text-slate-400">{activeJob.watermarkFileName}</span></div></div></div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-white p-2.5"><dt className="text-[9px] uppercase text-slate-400">Position</dt><dd className="mt-0.5 font-bold capitalize text-slate-700">{activeJob.position.replace("-", " ")}</dd></div><div className="rounded-xl bg-white p-2.5"><dt className="text-[9px] uppercase text-slate-400">Opacity</dt><dd className="mt-0.5 font-bold text-slate-700">{Math.round(activeJob.opacity * 100)}%</dd></div><div className="rounded-xl bg-white p-2.5"><dt className="text-[9px] uppercase text-slate-400">Logo size</dt><dd className="mt-0.5 font-bold text-slate-700">{Math.round(activeJob.scale * 100)}%</dd></div><div className="rounded-xl bg-white p-2.5"><dt className="text-[9px] uppercase text-slate-400">Output size</dt><dd className="mt-0.5 font-bold text-slate-700">{formatSize(activeJob.outputSizeBytes)}</dd></div></dl>
            <a href={activeJob.downloadUrl} className="btn btn-primary mt-5 w-full justify-center"><Download className="h-4 w-4" /> Download saved output</a>
            <button type="button" onClick={startNew} className="btn btn-secondary mt-2 w-full justify-center"><Plus className="h-4 w-4" /> Create another</button>
          </> : <>
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">Watermark image</p>
            <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => setWatermarkMode("logo")} className={`rounded-xl border px-3 py-2 text-xs font-bold ${watermarkMode === "logo" ? "border-marigold-600 bg-marigold-600 text-white" : "border-slate-200 bg-white text-slate-600"}`}>Org logo</button><button type="button" onClick={() => setWatermarkMode("custom")} className={`rounded-xl border px-3 py-2 text-xs font-bold ${watermarkMode === "custom" ? "border-marigold-600 bg-marigold-600 text-white" : "border-slate-200 bg-white text-slate-600"}`}>Custom image</button></div>
            {watermarkMode === "custom" ? <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-xs font-semibold text-slate-600"><UploadCloud className="h-4 w-4 text-marigold-600" /><span className="min-w-0 truncate">{customWatermarkFile?.name || "Choose logo image"}</span><input ref={watermarkInputRef} type="file" accept={ACCEPTED_WATERMARK_TYPES} className="hidden" onChange={(event) => setCustomWatermarkFile(event.target.files?.[0] || null)} /></label> : null}
            {previewWatermarkUrl ? <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5"><span className="grid h-12 w-12 place-items-center overflow-hidden rounded-lg bg-slate-50"><img src={previewWatermarkUrl} alt="Selected logo" className="max-h-10 max-w-10 object-contain" /></span><div><strong className="block text-xs text-slate-700">Logo preview</strong><span className="text-[10px] text-slate-400">This exact image will be saved with the job.</span></div></div> : null}
            {helperText ? <p className="mt-3 flex gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-relaxed text-amber-800"><AlertTriangle className="h-4 w-4 shrink-0" />{helperText}</p> : null}

            <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[.16em] text-slate-500">Position</p>
            <div className="mt-2 grid grid-cols-2 gap-2">{POSITIONS.map((option) => <button key={option.value} type="button" onClick={() => setPosition(option.value)} className={`rounded-lg border px-2 py-2 text-[11px] font-bold ${position === option.value ? "border-marigold-600 bg-marigold-600 text-white" : "border-slate-200 bg-white text-slate-600"} ${option.value === "center" ? "col-span-2" : ""}`}>{option.label}</button>)}</div>
            <div className="mt-5"><div className="flex justify-between text-[10px] font-bold uppercase text-slate-500"><span>Opacity</span><span>{opacity}%</span></div><input type="range" min="5" max="100" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="mt-2 w-full accent-marigold-600" /></div>
            <div className="mt-4"><div className="flex justify-between text-[10px] font-bold uppercase text-slate-500"><span>Logo size</span><span>{scale}%</span></div><input type="range" min="5" max="60" value={scale} onChange={(event) => setScale(Number(event.target.value))} className="mt-2 w-full accent-marigold-600" /></div>
            <button type="button" disabled={!canSubmit} onClick={() => void handleApply()} className="btn btn-primary mt-6 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{isSubmitting ? "Applying & saving…" : "Apply & save"}</button>
          </>}
          {successMessage ? <p className="mt-3 flex gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[10px] leading-relaxed text-emerald-800"><Check className="h-4 w-4 shrink-0" />{successMessage}</p> : null}
          {errorMessage ? <p className="mt-3 flex gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[10px] leading-relaxed text-rose-800"><AlertTriangle className="h-4 w-4 shrink-0" />{errorMessage}</p> : null}
        </aside>
      </div>
    </div>
  );
}
