"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Crosshair, Loader2, Plus, Save, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";

type RegionOfInterest = { x1: number; y1: number; x2: number; y2: number };
type Point = { x: number; y: number };
type TemplateCorners = { tl: Point; tr: Point; bl: Point; br: Point };
type DigitGridRegion = { roi: RegionOfInterest; digits: number; rowValues: string[] };
type AnswerGridRegion = {
  roi: RegionOfInterest;
  totalQuestions: number;
  columns: number;
  options: string[];
  blockSize: number;
};
type TextFieldDefinition = { key: string; label: string; roi: RegionOfInterest };

type OmrTemplateSummary = {
  id: string;
  name: string;
  status: "DRAFT" | "READY";
  sampleImageUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  updatedAt: string;
};

type OmrTemplateFull = OmrTemplateSummary & {
  corners: TemplateCorners;
  rollNumberRegion: DigitGridRegion;
  testIdRegion: DigitGridRegion | null;
  textFields: TextFieldDefinition[];
  answersRegion: AnswerGridRegion;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

const REGION_COLORS: Record<string, string> = {
  rollNumber: "#7c3aed",
  testId: "#0ea5e9",
  answers: "#d97706",
  text: "#059669",
};

function DragCorner({
  onDrag,
  cursor,
  style,
}: {
  onDrag: (dx: number, dy: number) => void;
  cursor: string;
  style: React.CSSProperties;
}) {
  const handleDown = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const container = (event.currentTarget as HTMLElement).closest("[data-omr-canvas]") as HTMLElement | null;
    const rect = container?.getBoundingClientRect();
    if (!rect) return;
    function onMove(moveEvent: MouseEvent) {
      onDrag((moveEvent.clientX - startX) / rect!.width, (moveEvent.clientY - startY) / rect!.height);
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };
  return (
    <div
      onMouseDown={handleDown}
      style={{
        position: "absolute",
        width: 12,
        height: 12,
        marginLeft: -6,
        marginTop: -6,
        borderRadius: 9999,
        border: "2px solid white",
        cursor,
        ...style,
      }}
    />
  );
}

function RoiBox({
  roi,
  color,
  label,
  selected,
  onSelect,
  onChange,
}: {
  roi: RegionOfInterest;
  color: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
  onChange: (roi: RegionOfInterest) => void;
}) {
  const startMove = (event: React.MouseEvent) => {
    onSelect();
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const container = (event.currentTarget as HTMLElement).closest("[data-omr-canvas]") as HTMLElement | null;
    const rect = container?.getBoundingClientRect();
    if (!rect) return;
    const start = { ...roi };
    const width = start.x2 - start.x1;
    const height = start.y2 - start.y1;
    function onMove(moveEvent: MouseEvent) {
      const dx = (moveEvent.clientX - startX) / rect!.width;
      const dy = (moveEvent.clientY - startY) / rect!.height;
      const x1 = clamp(start.x1 + dx, 0, 1 - width);
      const y1 = clamp(start.y1 + dy, 0, 1 - height);
      onChange({ x1, y1, x2: x1 + width, y2: y1 + height });
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const resize = (corner: "tl" | "tr" | "bl" | "br") => (dx: number, dy: number) => {
    const next = { ...roi };
    if (corner === "tl") {
      next.x1 = clamp(roi.x1 + dx, 0, roi.x2 - 0.02);
      next.y1 = clamp(roi.y1 + dy, 0, roi.y2 - 0.02);
    } else if (corner === "tr") {
      next.x2 = clamp(roi.x2 + dx, roi.x1 + 0.02, 1);
      next.y1 = clamp(roi.y1 + dy, 0, roi.y2 - 0.02);
    } else if (corner === "bl") {
      next.x1 = clamp(roi.x1 + dx, 0, roi.x2 - 0.02);
      next.y2 = clamp(roi.y2 + dy, roi.y1 + 0.02, 1);
    } else {
      next.x2 = clamp(roi.x2 + dx, roi.x1 + 0.02, 1);
      next.y2 = clamp(roi.y2 + dy, roi.y1 + 0.02, 1);
    }
    onChange(next);
  };

  return (
    <div
      onMouseDown={startMove}
      style={{
        position: "absolute",
        left: `${roi.x1 * 100}%`,
        top: `${roi.y1 * 100}%`,
        width: `${(roi.x2 - roi.x1) * 100}%`,
        height: `${(roi.y2 - roi.y1) * 100}%`,
        border: `2px solid ${color}`,
        background: `${color}22`,
        cursor: "move",
        zIndex: selected ? 20 : 10,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: -18,
          left: 0,
          fontSize: 10,
          fontWeight: 700,
          color,
          background: "white",
          padding: "1px 4px",
          borderRadius: 4,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
      <DragCorner onDrag={resize("tl")} cursor="nwse-resize" style={{ left: 0, top: 0, background: color }} />
      <DragCorner onDrag={resize("tr")} cursor="nesw-resize" style={{ left: "100%", top: 0, background: color }} />
      <DragCorner onDrag={resize("bl")} cursor="nesw-resize" style={{ left: 0, top: "100%", background: color }} />
      <DragCorner onDrag={resize("br")} cursor="nwse-resize" style={{ left: "100%", top: "100%", background: color }} />
    </div>
  );
}

function CornerDot({ point, onChange }: { point: Point; onChange: (point: Point) => void }) {
  const startDrag = (event: React.MouseEvent) => {
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const container = (event.currentTarget as HTMLElement).closest("[data-omr-canvas]") as HTMLElement | null;
    const rect = container?.getBoundingClientRect();
    if (!rect) return;
    const start = { ...point };
    function onMove(moveEvent: MouseEvent) {
      const dx = (moveEvent.clientX - startX) / rect!.width;
      const dy = (moveEvent.clientY - startY) / rect!.height;
      onChange({ x: clamp(start.x + dx, 0, 1), y: clamp(start.y + dy, 0, 1) });
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };
  return (
    <div
      onMouseDown={startDrag}
      title="Corner marker"
      style={{
        position: "absolute",
        left: `${point.x * 100}%`,
        top: `${point.y * 100}%`,
        width: 16,
        height: 16,
        marginLeft: -8,
        marginTop: -8,
        borderRadius: 4,
        border: "2px solid white",
        background: "#e11d48",
        cursor: "grab",
        zIndex: 30,
      }}
    />
  );
}

export function OmrTemplateEditor({ onBack }: { onBack: () => void }) {
  const [templates, setTemplates] = useState<OmrTemplateSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [template, setTemplate] = useState<OmrTemplateFull | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [activeRegion, setActiveRegion] = useState<string>("rollNumber");
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const loadTemplates = async (selectAfter?: string) => {
    setLoadingList(true);
    try {
      const response = await fetch("/api/operations/omr/templates");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to load templates");
      setTemplates(data.templates || []);
      if (selectAfter) setSelectedId(selectAfter);
    } catch (error: any) {
      toast.error(error.message || "Failed to load templates");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    void loadTemplates();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setTemplate(null);
      return;
    }
    setLoadingDetail(true);
    fetch(`/api/operations/omr/templates/${selectedId}`)
      .then((response) => response.json())
      .then((data) => {
        if (data.template) setTemplate(data.template);
      })
      .catch(() => toast.error("Failed to load template detail"))
      .finally(() => setLoadingDetail(false));
  }, [selectedId]);

  const uploadSample = async (file: File) => {
    setCreating(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", newName || file.name.replace(/\.[a-z0-9]+$/i, ""));
      const response = await fetch("/api/operations/omr/templates", { method: "POST", body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to create template");
      toast.success("Draft layout detected — review and adjust below");
      setNewName("");
      await loadTemplates(data.template.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to create template");
    } finally {
      setCreating(false);
    }
  };

  const [redetecting, setRedetecting] = useState(false);
  const redetectCorners = async () => {
    if (!template) return;
    setRedetecting(true);
    try {
      const response = await fetch(`/api/operations/omr/templates/${template.id}/redetect-corners`, {
        method: "POST",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to re-detect corners");
      setTemplate((current) => (current ? { ...current, corners: data.template.corners } : current));
      toast.success(`Corners re-detected (confidence ${Math.round((data.confidence || 0) * 100)}%) — review and save.`);
    } catch (error: any) {
      toast.error(error.message || "Failed to re-detect corners");
    } finally {
      setRedetecting(false);
    }
  };

  const saveTemplate = async (statusOverride?: "DRAFT" | "READY") => {
    if (!template) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/operations/omr/templates/${template.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: template.name,
          corners: template.corners,
          rollNumberRegion: template.rollNumberRegion,
          testIdRegion: template.testIdRegion,
          answersRegion: template.answersRegion,
          textFields: template.textFields,
          ...(statusOverride ? { status: statusOverride } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to save template");
      setTemplate(data.template);
      await loadTemplates();
      toast.success(statusOverride === "READY" ? "Template marked ready" : "Template saved");
    } catch (error: any) {
      toast.error(error.message || "Failed to save template");
    } finally {
      setSaving(false);
    }
  };

  const deleteTemplate = async (id: string) => {
    if (!confirm("Delete this OMR template? Tests using it will fall back to AI-only reading.")) return;
    try {
      const response = await fetch(`/api/operations/omr/templates/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete template");
      if (selectedId === id) setSelectedId(null);
      await loadTemplates();
      toast.success("Template deleted");
    } catch (error: any) {
      toast.error(error.message || "Failed to delete template");
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back to workflows
        </button>
        <div>
          <h2 className="text-lg font-bold text-slate-950">OMR Sheet Templates</h2>
          <p className="text-xs text-slate-500">
            Calibrate one template per sheet design; every institute can have its own. AI drafts the layout from a
            sample sheet — adjust the boxes to match exactly before marking it ready.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-[20px] border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-violet-300 bg-violet-50/60 p-3">
            <input
              type="text"
              placeholder="Template name (optional)"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              className="input w-full text-xs"
            />
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-white py-2 text-xs font-bold text-violet-700 hover:bg-violet-50">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload sample sheet
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={creating}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadSample(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>

          <div className="mt-4 space-y-2">
            {loadingList ? <Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-300" /> : null}
            {templates.map((item) => (
              <div
                key={item.id}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs ${
                  selectedId === item.id ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white"
                }`}
              >
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedId(item.id)}>
                  <strong className="block truncate text-slate-800">{item.name}</strong>
                  <span
                    className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      item.status === "READY" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {item.status}
                  </span>
                </button>
                <button type="button" onClick={() => deleteTemplate(item.id)} className="text-slate-300 hover:text-rose-500">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {!loadingList && !templates.length ? (
              <p className="text-center text-[11px] text-slate-400">No templates yet — upload a sample sheet to start.</p>
            ) : null}
          </div>
        </aside>

        <section className="rounded-[20px] border border-slate-200 bg-white p-4">
          {!template ? (
            <div className="flex min-h-[300px] items-center justify-center text-sm text-slate-400">
              {loadingDetail ? <Loader2 className="h-6 w-6 animate-spin" /> : "Select or upload a template to calibrate it."}
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <input
                    className="input flex-1 text-sm font-semibold"
                    value={template.name}
                    onChange={(event) => setTemplate({ ...template, name: event.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary text-xs"
                    disabled={redetecting}
                    title="Re-measure the 4 corner markers on this sample photo -- fixes misalignment if bubble reads on real sheets come back mostly blank"
                    onClick={() => void redetectCorners()}
                  >
                    {redetecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />} Re-detect corners
                  </button>
                  <button type="button" className="btn btn-secondary text-xs" disabled={saving} onClick={() => void saveTemplate()}>
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary text-xs"
                    disabled={saving}
                    onClick={() => void saveTemplate("READY")}
                  >
                    Mark ready
                  </button>
                </div>
                <div
                  ref={canvasRef}
                  data-omr-canvas
                  style={{ position: "relative", width: "100%", userSelect: "none" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={template.sampleImageUrl} alt={template.name} style={{ width: "100%", display: "block" }} draggable={false} />
                  {(["tl", "tr", "bl", "br"] as const).map((corner) => (
                    <CornerDot
                      key={corner}
                      point={template.corners[corner]}
                      onChange={(point) =>
                        setTemplate({ ...template, corners: { ...template.corners, [corner]: point } })
                      }
                    />
                  ))}
                  <RoiBox
                    roi={template.rollNumberRegion.roi}
                    color={REGION_COLORS.rollNumber}
                    label="Roll number"
                    selected={activeRegion === "rollNumber"}
                    onSelect={() => setActiveRegion("rollNumber")}
                    onChange={(roi) =>
                      setTemplate({ ...template, rollNumberRegion: { ...template.rollNumberRegion, roi } })
                    }
                  />
                  {template.testIdRegion ? (
                    <RoiBox
                      roi={template.testIdRegion.roi}
                      color={REGION_COLORS.testId}
                      label="Test ID"
                      selected={activeRegion === "testId"}
                      onSelect={() => setActiveRegion("testId")}
                      onChange={(roi) =>
                        setTemplate({
                          ...template,
                          testIdRegion: template.testIdRegion ? { ...template.testIdRegion, roi } : null,
                        })
                      }
                    />
                  ) : null}
                  <RoiBox
                    roi={template.answersRegion.roi}
                    color={REGION_COLORS.answers}
                    label="Answers"
                    selected={activeRegion === "answers"}
                    onSelect={() => setActiveRegion("answers")}
                    onChange={(roi) => setTemplate({ ...template, answersRegion: { ...template.answersRegion, roi } })}
                  />
                  {template.textFields.map((field, index) => (
                    <RoiBox
                      key={field.key}
                      roi={field.roi}
                      color={REGION_COLORS.text}
                      label={field.label}
                      selected={activeRegion === field.key}
                      onSelect={() => setActiveRegion(field.key)}
                      onChange={(roi) => {
                        const next = [...template.textFields];
                        next[index] = { ...field, roi };
                        setTemplate({ ...template, textFields: next });
                      }}
                    />
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  Drag a box to move it, drag a corner to resize. Drag the red dots to the sheet&apos;s own corner markers.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "rollNumber", label: "Roll number" },
                    { key: "testId", label: "Test ID" },
                    { key: "answers", label: "Answers" },
                    ...template.textFields.map((field) => ({ key: field.key, label: field.label })),
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveRegion(item.key)}
                      className={`rounded-full border px-2.5 py-1 font-semibold ${
                        activeRegion === item.key
                          ? "border-violet-300 bg-violet-50 text-violet-700"
                          : "border-slate-200 text-slate-500"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {activeRegion === "rollNumber" ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">Digit columns</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        className="input w-full"
                        value={template.rollNumberRegion.digits}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            rollNumberRegion: { ...template.rollNumberRegion, digits: Number(event.target.value) || 1 },
                          })
                        }
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">
                        Row values top-to-bottom (comma separated)
                      </span>
                      <input
                        className="input w-full"
                        value={template.rollNumberRegion.rowValues.join(",")}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            rollNumberRegion: {
                              ...template.rollNumberRegion,
                              rowValues: event.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                            },
                          })
                        }
                      />
                    </label>
                  </div>
                ) : null}

                {activeRegion === "testId" ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    {template.testIdRegion ? (
                      <>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-600">Digit columns</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            className="input w-full"
                            value={template.testIdRegion.digits}
                            onChange={(event) =>
                              setTemplate({
                                ...template,
                                testIdRegion: template.testIdRegion
                                  ? { ...template.testIdRegion, digits: Number(event.target.value) || 1 }
                                  : null,
                              })
                            }
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-slate-600">Row values (comma separated)</span>
                          <input
                            className="input w-full"
                            value={template.testIdRegion.rowValues.join(",")}
                            onChange={(event) =>
                              setTemplate({
                                ...template,
                                testIdRegion: template.testIdRegion
                                  ? {
                                      ...template.testIdRegion,
                                      rowValues: event.target.value.split(",").map((v) => v.trim()).filter(Boolean),
                                    }
                                  : null,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="text-rose-500"
                          onClick={() => {
                            setTemplate({ ...template, testIdRegion: null });
                            setActiveRegion("rollNumber");
                          }}
                        >
                          Remove test ID block
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary w-full text-xs"
                        onClick={() =>
                          setTemplate({
                            ...template,
                            testIdRegion: {
                              roi: { x1: 0.4, y1: 0.1, x2: 0.55, y2: 0.3 },
                              digits: 3,
                              rowValues: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
                            },
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Add test ID block
                      </button>
                    )}
                  </div>
                ) : null}

                {activeRegion === "answers" ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">Total questions</span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        className="input w-full"
                        value={template.answersRegion.totalQuestions}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            answersRegion: { ...template.answersRegion, totalQuestions: Number(event.target.value) || 1 },
                          })
                        }
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">Columns</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        className="input w-full"
                        value={template.answersRegion.columns}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            answersRegion: { ...template.answersRegion, columns: Number(event.target.value) || 1 },
                          })
                        }
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">Options (comma separated)</span>
                      <input
                        className="input w-full"
                        value={template.answersRegion.options.join(",")}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            answersRegion: {
                              ...template.answersRegion,
                              options: event.target.value.split(",").map((v) => v.trim().toUpperCase()).filter(Boolean),
                            },
                          })
                        }
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-semibold text-slate-600">Questions per labeled block</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        className="input w-full"
                        value={template.answersRegion.blockSize}
                        onChange={(event) =>
                          setTemplate({
                            ...template,
                            answersRegion: { ...template.answersRegion, blockSize: Number(event.target.value) || 5 },
                          })
                        }
                      />
                    </label>
                  </div>
                ) : null}

                {template.textFields.some((field) => field.key === activeRegion) ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    {(() => {
                      const index = template.textFields.findIndex((field) => field.key === activeRegion);
                      const field = template.textFields[index];
                      return (
                        <>
                          <label className="block">
                            <span className="mb-1 block font-semibold text-slate-600">Label</span>
                            <input
                              className="input w-full"
                              value={field.label}
                              onChange={(event) => {
                                const next = [...template.textFields];
                                next[index] = { ...field, label: event.target.value };
                                setTemplate({ ...template, textFields: next });
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            className="text-rose-500"
                            onClick={() => {
                              const next = template.textFields.filter((_, i) => i !== index);
                              setTemplate({ ...template, textFields: next });
                              setActiveRegion("rollNumber");
                            }}
                          >
                            Remove this field
                          </button>
                        </>
                      );
                    })()}
                  </div>
                ) : null}

                <button
                  type="button"
                  className="btn btn-secondary w-full text-xs"
                  onClick={() => {
                    const key = `field_${template.textFields.length + 1}`;
                    const next = [
                      ...template.textFields,
                      { key, label: "New field", roi: { x1: 0.5, y1: 0.1, x2: 0.9, y2: 0.15 } },
                    ];
                    setTemplate({ ...template, textFields: next });
                    setActiveRegion(key);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add text field (name / class / mobile / date…)
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
