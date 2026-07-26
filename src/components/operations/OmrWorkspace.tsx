"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  FileUp,
  ImagePlus,
  Layers3,
  Loader2,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  UserRoundCheck,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import { PageShell } from "@/components/ui/PageShell";
import { fetchUploadWithRetry } from "@/lib/client-upload";
import { OmrTemplateEditor } from "./OmrTemplateEditor";

type AcademicClass = {
  id: string;
  name: string;
  batches: Array<{ id: string; classId: string; name: string }>;
};

type Student = {
  id: string;
  name: string;
  studentCode?: string | null;
  academicClassId?: string | null;
  academicBatchId?: string | null;
};

type OmrAnswer = {
  question: number;
  value?: string | null;
  status?: string;
  rawMark?: string | null;
};

type ExtractedField = {
  value?: string | null;
  raw?: string | null;
  confidence?: number | null;
};

type OmrResult = {
  id: string;
  submissionId: string;
  sourcePageNumber?: number | null;
  pageType?: string | null;
  rawText?: string | null;
  extractedFields?: Record<string, ExtractedField | string | null> | null;
  answers?: OmrAnswer[] | null;
  extractedStudentCode?: string | null;
  extractedStudentName?: string | null;
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  blankCount: number;
  confidence?: number | null;
  status: string;
  reviewReason?: string | null;
  student?: {
    id: string;
    name: string;
    studentCode?: string | null;
    photoUrl?: string | null;
  } | null;
};

type OmrSubmission = {
  id: string;
  sourceFileName: string;
  status: string;
  pageCount?: number | null;
  sizeBytes?: number | null;
  errorMessage?: string | null;
  createdAt?: string;
};

type FormatDefinition = {
  name?: string;
  identityFields?: Array<{
    key: string;
    label: string;
    kind: "text" | "bubble_digits" | "bubble_text";
    required: boolean;
  }>;
  answerOptions?: string[];
};

type OmrTest = {
  id: string;
  name: string;
  subject?: string | null;
  testDate?: string | null;
  totalQuestions: number;
  marksPerCorrect: number;
  negativeMarks: number;
  answerKey?: string[];
  formatDefinition?: FormatDefinition | null;
  status: string;
  academicClass?: { id: string; name: string } | null;
  academicBatch?: { id: string; name: string } | null;
  results: OmrResult[];
  submissions: OmrSubmission[];
};

type PagePreview = { pageNumber: number; url: string; width: number; height: number };

const formatFieldOptions = [
  { key: "rollNumber", label: "Roll number", kind: "bubble_digits" as const, required: true },
  { key: "studentName", label: "Student name", kind: "text" as const, required: true },
  { key: "studentCode", label: "Student code", kind: "text" as const, required: false },
  { key: "testCode", label: "Test / booklet code", kind: "bubble_text" as const, required: false },
];

const initialDraft = {
  name: "",
  subject: "",
  testDate: "",
  academicClassId: "",
  academicBatchId: "",
  templateId: "",
  totalQuestions: "",
  answerKey: "",
  marksPerCorrect: "1",
  negativeMarks: "0",
  answerOptions: "A, B, C, D",
};

function fieldDisplay(value: ExtractedField | string | null | undefined) {
  if (value && typeof value === "object") return value.value || value.raw || "Not detected";
  return value || "Not detected";
}

function formatBytes(value?: number | null) {
  if (!value) return "";
  return value > 1024 * 1024
    ? `${(value / 1024 / 1024).toFixed(1)} MB`
    : `${Math.ceil(value / 1024)} KB`;
}

export function OmrWorkspace() {
  const [view, setView] = useState<"tests" | "templates">("tests");
  const [pickerTemplates, setPickerTemplates] = useState<Array<{ id: string; name: string; status: string }>>([]);
  const [tests, setTests] = useState<OmrTest[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);
  const [focusedPage, setFocusedPage] = useState(1);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [previews, setPreviews] = useState<PagePreview[]>([]);
  const [draft, setDraft] = useState(initialDraft);
  const [enabledFields, setEnabledFields] = useState(() => new Set(formatFieldOptions.map((field) => field.key)));
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const previewUrls = useRef<string[]>([]);

  const load = async (keepSelection = true) => {
    try {
      const response = await fetch("/api/operations/omr/tests", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to load OMR workspace");
      const nextTests: OmrTest[] = Array.isArray(data.tests) ? data.tests : [];
      setTests(nextTests);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setStudents(Array.isArray(data.students) ? data.students : []);
      if (!keepSelection || !selectedTestId || !nextTests.some((test) => test.id === selectedTestId)) {
        setSelectedTestId(nextTests[0]?.id || null);
      }
      return nextTests;
    } catch (error: any) {
      toast.error(error.message || "Failed to load OMR workspace");
      return [];
    } finally {
      setLoading(false);
    }
  };

  const loadPickerTemplates = () => {
    fetch("/api/operations/omr/templates", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setPickerTemplates(Array.isArray(data.templates) ? data.templates : []))
      .catch(() => undefined);
  };

  useEffect(() => {
    void load(false);
    loadPickerTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fetch whenever the workflow list or the "new workflow" form become
  // visible again, so a template created/marked-ready in the Templates
  // editor shows up in the picker immediately -- no manual page reload.
  useEffect(() => {
    if (view === "tests") loadPickerTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => {
    if (showCreate) loadPickerTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCreate]);

  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const selectedTest = tests.find((test) => test.id === selectedTestId) || null;

  const [keyDraft, setKeyDraft] = useState({ answerKey: "", marksPerCorrect: "1", negativeMarks: "0" });
  const [savingKey, setSavingKey] = useState(false);
  useEffect(() => {
    setKeyDraft({
      answerKey: (selectedTest?.answerKey || []).join(", "),
      marksPerCorrect: String(selectedTest?.marksPerCorrect ?? 1),
      negativeMarks: String(selectedTest?.negativeMarks ?? 0),
    });
  }, [selectedTest?.id, selectedTest?.answerKey, selectedTest?.marksPerCorrect, selectedTest?.negativeMarks]);

  const saveAnswerKey = async () => {
    if (!selectedTest) return;
    setSavingKey(true);
    try {
      const response = await fetch(`/api/operations/omr/tests/${selectedTest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerKey: keyDraft.answerKey,
          marksPerCorrect: Number(keyDraft.marksPerCorrect),
          negativeMarks: Number(keyDraft.negativeMarks),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to save answer key");
      setTests((current) => current.map((test) => (test.id === selectedTest.id ? { ...test, ...data.test } : test)));
      await load(true);
      toast.success(data.rescored ? "Answer key saved — results re-scored" : "Answer key saved");
    } catch (error: any) {
      toast.error(error.message || "Failed to save answer key");
    } finally {
      setSavingKey(false);
    }
  };

  const activeSubmission = selectedTest?.submissions.find((item) => item.id === activeSubmissionId) || null;
  const activeResults = useMemo(
    () => (selectedTest?.results || []).filter((result) => result.submissionId === activeSubmissionId),
    [activeSubmissionId, selectedTest],
  );
  const focusedResult = activeResults.find((result) => result.sourcePageNumber === focusedPage) || null;
  const draftBatches = classes.find((item) => item.id === draft.academicClassId)?.batches || [];
  const eligibleStudents = useMemo(() => {
    if (!selectedTest) return [];
    return students.filter((student) => selectedTest.academicBatch
      ? student.academicBatchId === selectedTest.academicBatch.id
      : selectedTest.academicClass
        ? student.academicClassId === selectedTest.academicClass.id
        : true);
  }, [selectedTest, students]);

  useEffect(() => {
    const latest = selectedTest?.submissions[0];
    setActiveSubmissionId(latest?.id || null);
    setFocusedPage(1);
    setSelectedPages(new Set());
    setPreviews([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTestId]);

  const clearPreviewUrls = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
  };

  const renderPdf = async (source: File | string) => {
    setRendering(true);
    setRenderProgress(0);
    clearPreviewUrls();
    setPreviews([]);
    try {
      const pdfRuntimeUrl = "/pdfjs/pdf.mjs";
      const pdfjsLib: any = await import(/* webpackIgnore: true */ pdfRuntimeUrl);
      pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      let sourceBuffer: ArrayBuffer;
      if (source instanceof File) {
        sourceBuffer = await source.arrayBuffer();
      } else {
        const response = await fetch(source, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not open the saved PDF");
        sourceBuffer = await response.arrayBuffer();
      }
      const data = new Uint8Array(sourceBuffer);
      const document = await pdfjsLib.getDocument({
        data,
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        wasmUrl: "/pdfjs/wasm/",
      }).promise;
      const next: PagePreview[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 0.65 });
        const canvas = window.document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) continue;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: context, viewport, canvas }).promise;
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
        if (blob) {
          const url = URL.createObjectURL(blob);
          previewUrls.current.push(url);
          next.push({ pageNumber, url, width: viewport.width, height: viewport.height });
          setPreviews([...next]);
        }
        canvas.width = 0;
        canvas.height = 0;
        setRenderProgress(Math.round((pageNumber / document.numPages) * 100));
      }
      setSelectedPages(new Set(next.map((page) => page.pageNumber)));
      setFocusedPage(1);
    } catch (error: any) {
      toast.error(error.message || "Could not preview this PDF");
    } finally {
      setRendering(false);
    }
  };

  const openSubmission = async (submission: OmrSubmission) => {
    if (!selectedTest) return;
    setActiveSubmissionId(submission.id);
    setSelectedPages(new Set());
    await renderPdf(`/api/operations/omr/tests/${selectedTest.id}/submissions/${submission.id}/file`);
  };

  const createTest = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const answers = draft.answerKey.split(/[\n,;|\s]+/).map((value) => value.trim()).filter(Boolean);
      const response = await fetch("/api/operations/omr/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          totalQuestions: Number(draft.totalQuestions || answers.length || 0),
          answerKey: answers,
          marksPerCorrect: Number(draft.marksPerCorrect),
          negativeMarks: Number(draft.negativeMarks),
          formatDefinition: {
            version: 1,
            name: "Nexora Standard OMR",
            identityFields: formatFieldOptions.filter((field) => enabledFields.has(field.key)),
            answerOptions: draft.answerOptions.split(/[\s,;|]+/).map((value) => value.trim().toUpperCase()).filter(Boolean),
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to create workflow");
      setTests((current) => [data.test, ...current]);
      setSelectedTestId(data.test.id);
      setDraft(initialDraft);
      setShowCreate(false);
      toast.success("OMR workflow created");
    } catch (error: any) {
      toast.error(error.message || "Failed to create workflow");
    } finally {
      setSaving(false);
    }
  };

  const deleteTest = async (testId: string) => {
    if (!confirm("Delete this OMR workflow? Its uploaded PDFs and extracted results will be removed too.")) return;
    try {
      const response = await fetch(`/api/operations/omr/tests/${testId}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to delete workflow");
      setTests((current) => current.filter((test) => test.id !== testId));
      if (selectedTestId === testId) setSelectedTestId(null);
      toast.success("OMR workflow deleted");
    } catch (error: any) {
      toast.error(error.message || "Failed to delete workflow");
    }
  };

  const uploadPdf = async (file: File) => {
    if (!selectedTest) return;
    if (file.type !== "application/pdf") return toast.error("Choose a PDF file");
    setUploading(true);
    void renderPdf(file);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetchUploadWithRetry(`/api/operations/omr/tests/${selectedTest.id}/submissions`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "PDF upload failed");
      setActiveSubmissionId(data.submission.id);
      await load(true);
      toast.success(`${data.submission.pageCount} PDF pages ready`);
    } catch (error: any) {
      toast.error(error.message || "PDF upload failed");
    } finally {
      setUploading(false);
    }
  };

  const uploadImages = async (files: File[]) => {
    if (!selectedTest || !files.length) return;
    const validFiles = files.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    );
    if (!validFiles.length) return toast.error("Choose JPG, PNG, or WEBP photos");
    setUploading(true);
    let lastSubmissionId: string | null = null;
    let uploadedCount = 0;
    try {
      for (const file of validFiles) {
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetchUploadWithRetry(
          `/api/operations/omr/tests/${selectedTest.id}/submissions`,
          { method: "POST", body: formData },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          toast.error(`${file.name}: ${data.error || "Upload failed"}`);
          continue;
        }
        lastSubmissionId = data.submission.id;
        uploadedCount += 1;
      }
      if (lastSubmissionId) setActiveSubmissionId(lastSubmissionId);
      await load(true);
      if (uploadedCount) toast.success(`${uploadedCount} photo${uploadedCount === 1 ? "" : "s"} ready`);
    } finally {
      setUploading(false);
    }
  };

  const extractPages = async (pageNumbers: number[]) => {
    if (!selectedTest || !activeSubmissionId || !pageNumbers.length) return toast.error("Select at least one page");
    setExtracting(true);
    setExtractProgress(0);
    try {
      const chunks: number[][] = [];
      for (let index = 0; index < pageNumbers.length; index += 20) chunks.push(pageNumbers.slice(index, index + 20));
      for (let index = 0; index < chunks.length; index += 1) {
        const response = await fetch(
          `/api/operations/omr/tests/${selectedTest.id}/submissions/${activeSubmissionId}/extract`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pages: chunks[index] }),
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Page extraction failed");
        setExtractProgress(Math.round(((index + 1) / chunks.length) * 100));
      }
      await load(true);
      toast.success(`${pageNumbers.length} page${pageNumbers.length === 1 ? "" : "s"} extracted`);
    } catch (error: any) {
      toast.error(error.message || "Page extraction failed");
    } finally {
      setExtracting(false);
    }
  };

  const mapStudent = async (resultId: string, studentId: string) => {
    if (!selectedTest || !studentId) return;
    try {
      const response = await fetch(`/api/operations/omr/tests/${selectedTest.id}/results/${resultId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to map student");
      setTests((current) => current.map((test) => test.id === selectedTest.id
        ? { ...test, results: test.results.map((result) => result.id === resultId ? data.result : result) }
        : test));
      toast.success("Result mapped to student");
    } catch (error: any) {
      toast.error(error.message || "Failed to map student");
    }
  };

  if (loading) {
    return <PageShell width="editor"><div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-violet-600" /></div></PageShell>;
  }

  if (view === "templates") {
    return (
      <PageShell width="editor" className="py-5">
        <OmrTemplateEditor onBack={() => setView("tests")} />
      </PageShell>
    );
  }

  return (
    <PageShell width="editor" className="py-5">
      <header className="rounded-[28px] border border-violet-100 bg-gradient-to-r from-white via-violet-50/60 to-amber-50/60 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-600 text-white"><ScanLine className="h-6 w-6" /></div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.22em] text-violet-600">PDF-first workflow</p>
              <h1 className="text-xl font-bold text-slate-950">OMR Reader & Result Mapping</h1>
              <p className="text-sm text-slate-500">Upload once, inspect every page, extract selectively, and map students whenever records are available.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setView("templates")}><ScanLine className="h-4 w-4" /> Sheet templates</button>
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate((value) => !value)}><Plus className="h-4 w-4" /> New workflow</button>
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {[
            ["1", "Define format", "Fields, questions & scoring"],
            ["2", "Upload PDF", "Preview single or many pages"],
            ["3", "Extract & map", "Exact content, mapping optional"],
          ].map(([number, title, caption]) => (
            <div key={number} className="flex items-center gap-3 rounded-2xl border border-white bg-white/80 px-3 py-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{number}</span>
              <div><strong className="block text-xs text-slate-800">{title}</strong><span className="text-[11px] text-slate-400">{caption}</span></div>
            </div>
          ))}
        </div>
      </header>

      {showCreate ? (
        <form onSubmit={createTest} className="mt-4 rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><ClipboardList className="h-5 w-5 text-violet-600" /><div><h2 className="font-bold text-slate-900">Configure the OMR format</h2><p className="text-xs text-slate-500">Only workflow name is required. Class, batch, students, question count, and answer key can be added later.</p></div></div>
          <div className="grid gap-3 md:grid-cols-4">
            <label className="md:col-span-2"><span className="mb-1 block text-xs font-semibold text-slate-600">Workflow / test name *</span><input required className="input w-full" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Scholarship Test · July" /></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Subject</span><input className="input w-full" value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} placeholder="Optional" /></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Test date</span><input type="date" className="input w-full" value={draft.testDate} onChange={(event) => setDraft({ ...draft, testDate: event.target.value })} /></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Class for mapping</span><select className="input w-full" value={draft.academicClassId} onChange={(event) => setDraft({ ...draft, academicClassId: event.target.value, academicBatchId: "" })}><option value="">No restriction</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Batch for mapping</span><select className="input w-full" value={draft.academicBatchId} onChange={(event) => setDraft({ ...draft, academicBatchId: event.target.value })}><option value="">No restriction</option>{draftBatches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="md:col-span-2"><span className="mb-1 block text-xs font-semibold text-slate-600">Sheet template</span><select className="input w-full" value={draft.templateId} onChange={(event) => setDraft({ ...draft, templateId: event.target.value })}><option value="">AI reading only (no calibrated template)</option>{pickerTemplates.filter((item) => item.status === "READY").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Questions</span><input min="0" max="500" type="number" className="input w-full" value={draft.totalQuestions} onChange={(event) => setDraft({ ...draft, totalQuestions: event.target.value })} placeholder="Auto-detect" /></label>
            <label><span className="mb-1 block text-xs font-semibold text-slate-600">Answer options</span><input className="input w-full" value={draft.answerOptions} onChange={(event) => setDraft({ ...draft, answerOptions: event.target.value })} /></label>
          </div>
          <div className="mt-4 rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fields to read on every OMR sheet</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {formatFieldOptions.map((field) => {
                const enabled = enabledFields.has(field.key);
                return <button key={field.key} type="button" onClick={() => setEnabledFields((current) => { const next = new Set(current); enabled ? next.delete(field.key) : next.add(field.key); return next; })} className={`flex items-center gap-2 rounded-xl border p-3 text-left ${enabled ? "border-violet-300 bg-white text-violet-800" : "border-slate-200 text-slate-400"}`}><span className={`grid h-5 w-5 place-items-center rounded-md ${enabled ? "bg-violet-600 text-white" : "bg-slate-200"}`}>{enabled ? <Check className="h-3 w-3" /> : null}</span><span><strong className="block text-xs">{field.label}</strong><small className="text-[10px]">{field.kind.replace("_", " ")}</small></span></button>;
              })}
            </div>
          </div>
          <label className="mt-4 block"><span className="mb-1 block text-xs font-semibold text-slate-600">Answer key <span className="font-normal text-slate-400">(optional; required only for scoring)</span></span><textarea className="input min-h-16 w-full" value={draft.answerKey} onChange={(event) => setDraft({ ...draft, answerKey: event.target.value })} placeholder="A, B, C, D... Leave blank to extract without scoring." /></label>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3"><div className="grid grid-cols-2 gap-2"><label><span className="mb-1 block text-[11px] text-slate-500">Correct</span><input type="number" step="0.25" className="input w-28" value={draft.marksPerCorrect} onChange={(event) => setDraft({ ...draft, marksPerCorrect: event.target.value })} /></label><label><span className="mb-1 block text-[11px] text-slate-500">Negative</span><input type="number" step="0.25" min="0" className="input w-28" value={draft.negativeMarks} onChange={(event) => setDraft({ ...draft, negativeMarks: event.target.value })} /></label></div><div className="flex gap-2"><button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button disabled={saving || !enabledFields.size} className="btn btn-primary">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create workflow</button></div></div>
        </form>
      ) : null}

      <div className="mt-4 grid min-h-[680px] gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-[24px] border border-slate-200 bg-white p-3">
          <p className="px-2 pb-2 text-xs font-bold uppercase tracking-widest text-slate-400">OMR workflows</p>
          <div className="space-y-2">
            {tests.map((test) => <div key={test.id} className={`group w-full rounded-2xl border p-3 transition ${test.id === selectedTestId ? "border-violet-300 bg-violet-50" : "border-slate-100 hover:bg-slate-50"}`}><div className="flex items-start gap-2"><button type="button" onClick={() => setSelectedTestId(test.id)} className="min-w-0 flex-1 text-left"><div className="flex justify-between gap-2"><strong className="line-clamp-2 text-sm text-slate-900">{test.name}</strong><ChevronRight className="h-4 w-4 shrink-0 text-slate-300" /></div><p className="mt-1 text-xs text-slate-500">{test.academicClass?.name || "Independent extraction"}{test.academicBatch ? ` · ${test.academicBatch.name}` : ""}</p><p className="mt-2 text-[11px] text-slate-400">{test.submissions.length} PDFs · {test.results.length} pages extracted</p></button><button type="button" onClick={() => void deleteTest(test.id)} title="Delete workflow" className="shrink-0 rounded-lg p-1.5 text-slate-300 opacity-70 transition hover:bg-rose-50 hover:text-rose-500 sm:opacity-0 sm:group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button></div></div>)}
          </div>
          {!tests.length ? <div className="p-6 text-center text-sm text-slate-400">Create your first PDF workflow.</div> : null}
        </aside>

        <section className="min-w-0 rounded-[24px] border border-slate-200 bg-white p-4 md:p-5">
          {selectedTest ? <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-600">{selectedTest.status}</p><h2 className="mt-1 text-xl font-bold text-slate-950">{selectedTest.name}</h2><p className="text-sm text-slate-500">{selectedTest.subject || "General OMR"} · {selectedTest.totalQuestions ? `${selectedTest.totalQuestions} questions` : "questions auto-detected"}</p></div>
              <div className="flex flex-wrap gap-2">{(selectedTest.formatDefinition?.identityFields || formatFieldOptions).map((field) => <span key={field.key} className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{field.label}</span>)}</div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Answer key <span className="font-normal normal-case text-slate-400">— add or edit anytime, before or after extraction; reading bubbles never waits on this</span></p>
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="min-w-[220px] flex-1"><span className="mb-1 block text-[11px] text-slate-500">Answers (comma separated, in question order)</span><input className="input w-full text-xs" value={keyDraft.answerKey} onChange={(event) => setKeyDraft({ ...keyDraft, answerKey: event.target.value })} placeholder="A, B, C, D…" /></label>
                <label><span className="mb-1 block text-[11px] text-slate-500">Correct</span><input type="number" step="0.25" className="input w-24 text-xs" value={keyDraft.marksPerCorrect} onChange={(event) => setKeyDraft({ ...keyDraft, marksPerCorrect: event.target.value })} /></label>
                <label><span className="mb-1 block text-[11px] text-slate-500">Negative</span><input type="number" step="0.25" min="0" className="input w-24 text-xs" value={keyDraft.negativeMarks} onChange={(event) => setKeyDraft({ ...keyDraft, negativeMarks: event.target.value })} /></label>
                <button type="button" className="btn btn-secondary text-xs" disabled={savingKey} onClick={() => void saveAnswerKey()}>{savingKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save key{selectedTest.results.length ? " & re-score" : ""}</button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-violet-300 bg-violet-50/60 p-4 hover:bg-violet-50"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-violet-600 shadow-sm">{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5" />}</span><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Upload a multi-page PDF</strong><small className="text-xs text-slate-500">Up to 500 pages · 50 MB · preview starts immediately</small></span><input type="file" accept="application/pdf" className="hidden" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadPdf(file); event.currentTarget.value = ""; }} /></label>
              <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-marigold-300 bg-marigold-50/60 p-4 hover:bg-marigold-50"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-marigold-600 shadow-sm">{uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}</span><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Upload photographed sheets</strong><small className="text-xs text-slate-500">JPG / PNG / WEBP · pick multiple at once</small></span><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading} onChange={(event) => { const files = Array.from(event.target.files || []); if (files.length) void uploadImages(files); event.currentTarget.value = ""; }} /></label>
              <div className="rounded-2xl border border-slate-200 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Saved PDFs</p><select className="input mt-1 w-full text-xs" value={activeSubmissionId || ""} onChange={(event) => { const submission = selectedTest.submissions.find((item) => item.id === event.target.value); if (submission) void openSubmission(submission); }}><option value="">Choose PDF…</option>{selectedTest.submissions.map((submission) => <option key={submission.id} value={submission.id}>{submission.sourceFileName} · {submission.pageCount || 0}p</option>)}</select></div>
            </div>

            {activeSubmission || previews.length || rendering ? (
              <div className="mt-4 grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><div className="flex items-center gap-2"><FileText className="h-4 w-4 text-violet-600" /><strong className="text-sm text-slate-800">{activeSubmission?.sourceFileName || "PDF preview"}</strong></div><p className="mt-0.5 text-[11px] text-slate-400">{activeSubmission?.pageCount || previews.length} pages {activeSubmission?.sizeBytes ? `· ${formatBytes(activeSubmission.sizeBytes)}` : ""} {activeSubmission ? `· ${activeSubmission.status}` : ""}</p></div>
                    <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-secondary text-xs" disabled={!previews.length || extracting} onClick={() => setSelectedPages((current) => current.size === previews.length ? new Set() : new Set(previews.map((page) => page.pageNumber)))}>{selectedPages.size === previews.length ? "Clear" : "Select all"}</button><button type="button" className="btn btn-secondary text-xs" disabled={!selectedPages.size || extracting || !activeSubmissionId} onClick={() => void extractPages(Array.from(selectedPages).sort((a, b) => a - b))}><ScanLine className="h-4 w-4" /> Extract selected</button><button type="button" className="btn btn-primary text-xs" disabled={extracting || !activeSubmissionId} onClick={() => void extractPages(previews.length ? previews.map((page) => page.pageNumber) : Array.from({ length: activeSubmission?.pageCount || 0 }, (_, index) => index + 1))}>{extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {extracting ? `${extractProgress}%` : "Extract all pages"}</button></div>
                  </div>
                  {rendering ? <div className="mt-3"><div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-violet-500 transition-all" style={{ width: `${renderProgress}%` }} /></div><p className="mt-1 text-[11px] text-slate-400">Rendering page previews… {renderProgress}%</p></div> : null}
                  {activeSubmission && !previews.length && !rendering ? <button type="button" onClick={() => void openSubmission(activeSubmission)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-10 text-sm font-semibold text-violet-700"><Layers3 className="h-5 w-5" /> Open all {activeSubmission.pageCount} page previews</button> : null}
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {previews.map((page) => {
                      const result = activeResults.find((item) => item.sourcePageNumber === page.pageNumber);
                      const checked = selectedPages.has(page.pageNumber);
                      return <article key={page.pageNumber} className={`group relative overflow-hidden rounded-xl border bg-white ${focusedPage === page.pageNumber ? "border-violet-500 ring-2 ring-violet-100" : "border-slate-200"}`}><button type="button" onClick={() => setFocusedPage(page.pageNumber)} className="block w-full"><img src={page.url} alt={`PDF page ${page.pageNumber}`} className="aspect-[.72] w-full bg-slate-100 object-contain" /></button><button type="button" aria-label={`Select page ${page.pageNumber}`} onClick={() => setSelectedPages((current) => { const next = new Set(current); checked ? next.delete(page.pageNumber) : next.add(page.pageNumber); return next; })} className={`absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-lg border shadow-sm ${checked ? "border-violet-600 bg-violet-600 text-white" : "border-white bg-white text-slate-400"}`}>{checked ? <Check className="h-3.5 w-3.5" /> : null}</button><div className="flex items-center justify-between px-2 py-1.5"><span className="text-[11px] font-bold text-slate-600">Page {page.pageNumber}</span>{result ? <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${result.status === "REVIEW" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{result.status}</span> : <span className="text-[9px] text-slate-300">Not extracted</span>}</div></article>;
                    })}
                  </div>
                </div>

                <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-600">Exact page result</p><h3 className="text-base font-bold text-slate-900">Page {focusedPage}</h3></div>{focusedResult?.confidence != null ? <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{Math.round(focusedResult.confidence * 100)}%</span> : null}</div>
                  {focusedResult ? <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-50 p-2.5"><span className="text-[10px] uppercase text-slate-400">Page type</span><strong className="block text-xs capitalize text-slate-800">{focusedResult.pageType || "other"}</strong></div><div className="rounded-xl bg-slate-50 p-2.5"><span className="text-[10px] uppercase text-slate-400">Result</span><strong className="block text-xs text-slate-800">{focusedResult.pageType === "omr" && focusedResult.maxScore ? `${focusedResult.score} / ${focusedResult.maxScore}` : "Extraction only"}</strong></div></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Detected fields</p><div className="mt-2 space-y-1.5">{Object.entries(focusedResult.extractedFields || {}).map(([key, value]) => <div key={key} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-2"><span className="text-[11px] capitalize text-slate-500">{key.replace(/([A-Z])/g, " $1")}</span><strong className="text-right text-xs text-slate-800">{fieldDisplay(value)}</strong></div>)}{!Object.keys(focusedResult.extractedFields || {}).length ? <p className="text-xs text-slate-400">No configured field was visible.</p> : null}</div></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Answers / marks</p><div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">{(focusedResult.answers || []).map((answer) => <span key={answer.question} title={answer.rawMark || answer.status || ""} className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${answer.status === "single" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>{answer.question}: {answer.value || answer.status || "blank"}</span>)}{!focusedResult.answers?.length ? <span className="text-xs text-slate-400">No answer bubbles found on this page.</span> : null}</div></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Exact readable content</p><pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-3 font-sans text-[11px] leading-relaxed text-slate-200">{focusedResult.rawText || "No readable text found."}</pre></div>
                    <div className="rounded-xl border border-slate-200 p-3"><div className="flex items-center gap-2"><UserRoundCheck className="h-4 w-4 text-violet-600" /><strong className="text-xs text-slate-800">Student mapping</strong></div>{focusedResult.student ? <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {focusedResult.student.name} · {focusedResult.student.studentCode}</p> : eligibleStudents.length ? <select className="input mt-2 w-full text-xs" defaultValue="" onChange={(event) => void mapStudent(focusedResult.id, event.target.value)}><option value="">Map later or choose student…</option>{eligibleStudents.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.studentCode || "No code"}</option>)}</select> : <p className="mt-2 text-xs leading-relaxed text-slate-500">No students exist in this scope. The extracted result is safely saved and can be mapped later.</p>}</div>
                    {focusedResult.reviewReason ? <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{focusedResult.reviewReason}</p> : null}
                  </div> : <div className="grid min-h-72 place-items-center text-center"><div><ScanLine className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-500">Page {focusedPage} is not extracted yet</p><p className="mt-1 text-xs text-slate-400">Select this page or run Extract all pages.</p>{activeSubmissionId ? <button type="button" disabled={extracting} onClick={() => void extractPages([focusedPage])} className="btn btn-primary mt-4 text-xs">Extract this page</button> : null}</div></div>}
                </aside>
              </div>
            ) : <div className="mt-6 grid min-h-[390px] place-items-center rounded-3xl border border-dashed border-slate-200 bg-slate-50/50 text-center"><div><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm"><Layers3 className="h-7 w-7" /></div><h3 className="mt-4 font-bold text-slate-700">Start with any OMR PDF</h3><p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">Students are optional. Every page and its exact extracted content will remain available for later mapping.</p></div></div>}
          </> : <div className="grid h-full place-items-center text-center"><div><Users className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm text-slate-500">Create or select an OMR workflow.</p></div></div>}
        </section>
      </div>
    </PageShell>
  );
}
