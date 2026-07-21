"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  ScanLine,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import { PageShell } from "@/components/ui/PageShell";

type AcademicClass = {
  id: string;
  name: string;
  batches: Array<{ id: string; classId: string; name: string }>;
};

type OmrResult = {
  id: string;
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

type OmrTest = {
  id: string;
  name: string;
  subject?: string | null;
  testDate?: string | null;
  totalQuestions: number;
  marksPerCorrect: number;
  negativeMarks: number;
  status: string;
  academicClass?: { id: string; name: string } | null;
  academicBatch?: { id: string; name: string } | null;
  results: OmrResult[];
  submissions: Array<{
    id: string;
    sourceFileName: string;
    status: string;
    errorMessage?: string | null;
  }>;
};

type Student = {
  id: string;
  name: string;
  studentCode?: string | null;
  academicClassId?: string | null;
  academicBatchId?: string | null;
};

const initialDraft = {
  name: "",
  subject: "",
  testDate: "",
  academicClassId: "",
  academicBatchId: "",
  totalQuestions: "",
  answerKey: "",
  marksPerCorrect: "1",
  negativeMarks: "0",
};

export function OmrWorkspace() {
  const [tests, setTests] = useState<OmrTest[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [draft, setDraft] = useState(initialDraft);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);

  const load = async (keepSelection = true) => {
    try {
      const testResponse = await fetch("/api/operations/omr/tests", {
        cache: "no-store",
      });
      const data = await testResponse.json().catch(() => ({}));
      if (!testResponse.ok)
        throw new Error(data.error || "Failed to load OMR workspace");
      const nextTests = Array.isArray(data.tests) ? data.tests : [];
      setTests(nextTests);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setStudents(Array.isArray(data.students) ? data.students : []);
      if (
        !keepSelection ||
        !selectedTestId ||
        !nextTests.some((test: OmrTest) => test.id === selectedTestId)
      ) {
        setSelectedTestId(nextTests[0]?.id || null);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to load OMR workspace");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedTest = tests.find((test) => test.id === selectedTestId) || null;
  const draftBatches =
    classes.find((item) => item.id === draft.academicClassId)?.batches || [];
  const eligibleStudents = useMemo(() => {
    if (!selectedTest) return [];
    return students.filter((student) =>
      selectedTest.academicBatch
        ? student.academicBatchId === selectedTest.academicBatch.id
        : student.academicClassId === selectedTest.academicClass?.id,
    );
  }, [selectedTest, students]);

  const createTest = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const answers = draft.answerKey
        .split(/[\n,;|\s]+/)
        .map((value) => value.trim())
        .filter(Boolean);
      const response = await fetch("/api/operations/omr/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          totalQuestions: Number(draft.totalQuestions || answers.length),
          answerKey: answers,
          marksPerCorrect: Number(draft.marksPerCorrect),
          negativeMarks: Number(draft.negativeMarks),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to create test");
      setTests((current) => [data.test, ...current]);
      setSelectedTestId(data.test.id);
      setDraft(initialDraft);
      setShowCreate(false);
      toast.success("OMR test created");
    } catch (error: any) {
      toast.error(error.message || "Failed to create test");
    } finally {
      setSaving(false);
    }
  };

  const evaluatePdf = async () => {
    if (!selectedTest || !pdf) return toast.error("Choose an OMR PDF first");
    setEvaluating(true);
    try {
      const formData = new FormData();
      formData.append("file", pdf);
      const response = await fetch(
        `/api/operations/omr/tests/${selectedTest.id}/evaluate`,
        { method: "POST", body: formData },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "OMR evaluation failed");
      setPdf(null);
      await load(true);
      toast.success(
        `${data.extractedSheetCount} sheets checked · ${data.unresolvedCount} need review`,
      );
    } catch (error: any) {
      toast.error(error.message || "OMR evaluation failed");
    } finally {
      setEvaluating(false);
    }
  };

  const mapStudent = async (resultId: string, studentId: string) => {
    if (!selectedTest || !studentId) return;
    try {
      const response = await fetch(
        `/api/operations/omr/tests/${selectedTest.id}/results/${resultId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to map student");
      setTests((current) =>
        current.map((test) =>
          test.id === selectedTest.id
            ? {
                ...test,
                results: test.results.map((result) =>
                  result.id === resultId ? data.result : result,
                ),
              }
            : test,
        ),
      );
      toast.success("Result mapped to student");
    } catch (error: any) {
      toast.error(error.message || "Failed to map student");
    }
  };

  if (loading) {
    return (
      <PageShell width="editor">
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-marigold-500" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell width="editor" className="py-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-700">
            <ScanLine className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-950">OMR Evaluation</h1>
            <p className="text-sm text-slate-500">
              Upload scanned PDF sheets, read bubbles, match students, and
              publish accurate results.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreate((value) => !value)}
        >
          <Plus className="h-4 w-4" /> New test
        </button>
      </header>

      {showCreate ? (
        <form
          onSubmit={createTest}
          className="mt-4 grid gap-3 rounded-[24px] border border-slate-200 bg-white p-5 md:grid-cols-4"
        >
          <label className="md:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Test name
            </span>
            <input
              required
              className="input w-full"
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
              placeholder="NEET Mock Test 09"
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Class
            </span>
            <select
              required
              className="input w-full"
              value={draft.academicClassId}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  academicClassId: event.target.value,
                  academicBatchId: "",
                })
              }
            >
              <option value="">Select</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Batch (optional)
            </span>
            <select
              className="input w-full"
              value={draft.academicBatchId}
              onChange={(event) =>
                setDraft({ ...draft, academicBatchId: event.target.value })
              }
            >
              <option value="">Entire class</option>
              {draftBatches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Subject
            </span>
            <input
              className="input w-full"
              value={draft.subject}
              onChange={(event) =>
                setDraft({ ...draft, subject: event.target.value })
              }
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Test date
            </span>
            <input
              type="date"
              className="input w-full"
              value={draft.testDate}
              onChange={(event) =>
                setDraft({ ...draft, testDate: event.target.value })
              }
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Questions
            </span>
            <input
              required
              min="1"
              max="500"
              type="number"
              className="input w-full"
              value={draft.totalQuestions}
              onChange={(event) =>
                setDraft({ ...draft, totalQuestions: event.target.value })
              }
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="mb-1 block text-xs font-semibold text-slate-600">
                + Marks
              </span>
              <input
                type="number"
                step="0.25"
                className="input w-full"
                value={draft.marksPerCorrect}
                onChange={(event) =>
                  setDraft({ ...draft, marksPerCorrect: event.target.value })
                }
              />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold text-slate-600">
                − Marks
              </span>
              <input
                type="number"
                step="0.25"
                min="0"
                className="input w-full"
                value={draft.negativeMarks}
                onChange={(event) =>
                  setDraft({ ...draft, negativeMarks: event.target.value })
                }
              />
            </label>
          </div>
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Answer key (comma/space/newline separated)
            </span>
            <textarea
              required
              className="input min-h-20 w-full"
              value={draft.answerKey}
              onChange={(event) =>
                setDraft({ ...draft, answerKey: event.target.value })
              }
              placeholder="A, B, C, D, A..."
            />
          </label>
          <div className="flex justify-end gap-2 md:col-span-4">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </button>
            <button disabled={saving} className="btn btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{" "}
              Create test
            </button>
          </div>
        </form>
      ) : null}

      {!classes.length ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Create a class and batch first. Tests and students are always linked
          to real academic records.
        </div>
      ) : null}

      <div className="mt-4 grid min-h-[620px] gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="rounded-[24px] border border-slate-200 bg-white p-3">
          <p className="px-2 pb-2 text-xs font-bold uppercase tracking-widest text-slate-400">
            Tests
          </p>
          <div className="space-y-2">
            {tests.map((test) => (
              <button
                key={test.id}
                type="button"
                onClick={() => setSelectedTestId(test.id)}
                className={`w-full rounded-2xl border p-3 text-left ${test.id === selectedTestId ? "border-violet-300 bg-violet-50" : "border-slate-100 hover:bg-slate-50"}`}
              >
                <div className="flex justify-between gap-2">
                  <strong className="text-sm text-slate-900">
                    {test.name}
                  </strong>
                  <span className="text-[10px] font-bold text-violet-600">
                    {test.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {test.academicClass?.name}
                  {test.academicBatch ? ` · ${test.academicBatch.name}` : ""}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {test.results.length} results · {test.totalQuestions}{" "}
                  questions
                </p>
              </button>
            ))}
          </div>
          {!tests.length ? (
            <div className="p-6 text-center text-sm text-slate-400">
              No OMR tests yet.
            </div>
          ) : null}
        </aside>

        <section className="rounded-[24px] border border-slate-200 bg-white p-5">
          {selectedTest ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-violet-600">
                    {selectedTest.status}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-950">
                    {selectedTest.name}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {selectedTest.subject || "General"} ·{" "}
                    {selectedTest.academicClass?.name}
                    {selectedTest.academicBatch
                      ? ` / ${selectedTest.academicBatch.name}`
                      : ""}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 px-4 py-3 text-right">
                  <strong className="text-lg text-slate-900">
                    {selectedTest.totalQuestions}
                  </strong>
                  <p className="text-xs text-slate-500">
                    questions · max{" "}
                    {selectedTest.totalQuestions * selectedTest.marksPerCorrect}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-violet-200 bg-violet-50/50 p-4">
                <FileUp className="h-6 w-6 text-violet-600" />
                <label className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800">
                    Upload scanned OMR PDF
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="mt-1 block w-full text-xs text-slate-500"
                    onChange={(event) =>
                      setPdf(event.target.files?.[0] || null)
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={!pdf || evaluating}
                  onClick={evaluatePdf}
                  className="btn btn-primary"
                >
                  {evaluating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ScanLine className="h-4 w-4" />
                  )}{" "}
                  {evaluating ? "Reading sheets…" : "Check & map"}
                </button>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs uppercase tracking-wider text-slate-400">
                      <th className="p-3">Student</th>
                      <th className="p-3">Score</th>
                      <th className="p-3">Breakdown</th>
                      <th className="p-3">Confidence</th>
                      <th className="p-3">Mapping</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTest.results.map((result) => (
                      <tr key={result.id} className="border-b border-slate-100">
                        <td className="p-3">
                          <strong className="text-slate-900">
                            {result.student?.name ||
                              result.extractedStudentName ||
                              "Unmatched sheet"}
                          </strong>
                          <p className="text-xs text-slate-400">
                            {result.student?.studentCode ||
                              result.extractedStudentCode ||
                              "No student code"}
                          </p>
                        </td>
                        <td className="p-3">
                          <strong>
                            {result.score}/{result.maxScore}
                          </strong>
                        </td>
                        <td className="p-3 text-xs text-slate-500">
                          <span className="text-emerald-600">
                            {result.correctCount} correct
                          </span>{" "}
                          ·{" "}
                          <span className="text-rose-600">
                            {result.incorrectCount} wrong
                          </span>{" "}
                          · {result.blankCount} blank
                        </td>
                        <td className="p-3 text-xs">
                          {result.confidence == null
                            ? "—"
                            : `${Math.round(result.confidence * 100)}%`}
                        </td>
                        <td className="p-3">
                          {result.student ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" /> Matched
                            </span>
                          ) : (
                            <select
                              className="input max-w-48 text-xs"
                              defaultValue=""
                              onChange={(event) =>
                                void mapStudent(result.id, event.target.value)
                              }
                            >
                              <option value="">Map student…</option>
                              {eligibleStudents.map((student) => (
                                <option key={student.id} value={student.id}>
                                  {student.name} · {student.studentCode}
                                </option>
                              ))}
                            </select>
                          )}
                          {result.reviewReason ? (
                            <p className="mt-1 max-w-xs text-[11px] text-amber-700">
                              {result.reviewReason}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!selectedTest.results.length ? (
                  <div className="py-16 text-center">
                    <Users className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">
                      Upload a PDF to generate student-mapped results.
                    </p>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Create or select an OMR test.
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
