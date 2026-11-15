"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookImage,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileStack,
  ImagePlus,
  LoaderCircle,
  Palette,
  RefreshCcw,
  Search,
  Sparkles,
  SwatchBook,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { StudioWorkspaceHero } from "@/components/content-studio/StudioWorkspaceHero";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";
import { SLIDE_MANUAL_EDITOR_STORAGE_KEY } from "@/lib/slides-manual-editor";
import {
  PDF_TEMPLATE_IDS,
  PDF_TEMPLATES,
  type CustomPdfTemplateConfig,
  type PdfTemplateId,
  getPdfTemplateEntries,
} from "@/lib/pdf-templates";
import { formatDateTime } from "@/lib/utils";
import type { MatchColumns, PreviewResolution, Question } from "@/types/pdf";

type WorkspaceStats = {
  pageCount: number;
  questionCount: number;
  extractedPageCount: number;
  pendingPageCount: number;
  extractionState: "not_started" | "partial" | "extracted";
};

type SlidesDocumentRecord = {
  id: string;
  title: string;
  subject: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  workspaceType?: "IMAGE_TO_PDF" | "JSON_TO_PDF" | "PDF_TO_PDF";
  correctionMarkCount?: number;
  workspaceStats?: WorkspaceStats;
};

type SlidesDocumentDetail = {
  id: string;
  title: string;
  subject: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  jsonData: Record<string, unknown>;
};

type SlidesDocumentResponse = {
  documents: SlidesDocumentRecord[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    hasMore: boolean;
  };
};

type OutputLanguageMode = "english" | "hindi" | "both";

type SavedSlidesTemplate = CustomPdfTemplateConfig & {
  id: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
};

type TemplateChoice = {
  id: string;
  source: "builtin" | "custom";
  title: string;
  subtitle: string;
  badge: string;
  config: CustomPdfTemplateConfig;
  note?: string;
};

type VisualIdea = {
  id: string;
  prompt: string;
  assetUrl?: string;
  createdAt: string;
  note?: string;
};

const DOCUMENTS_PAGE_SIZE = 12;
const CUSTOM_TEMPLATE_STORAGE_KEY = "slides-workspace-custom-templates-v1";
const VISUAL_IDEA_STORAGE_KEY = "slides-workspace-visual-ideas-v1";
const PREVIEW_RESOLUTION: PreviewResolution = "1920x1080";

function createId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatRelativeCount(value: number, singular: string, plural?: string) {
  return `${value} ${value === 1 ? singular : plural || `${singular}s`}`;
}

function buildCustomTemplate(
  baseTemplateId: PdfTemplateId,
  name?: string,
): CustomPdfTemplateConfig {
  const base = PDF_TEMPLATES[baseTemplateId];
  return {
    name: name || `${base.name} Studio`,
    baseTemplateId,
    palette: {
      ...base.palette,
    },
    watermarkOpacity: base.watermarkOpacity,
  };
}

function readStoredTemplates(): SavedSlidesTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredTemplates(value: SavedSlidesTemplate[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    CUSTOM_TEMPLATE_STORAGE_KEY,
    JSON.stringify(value),
  );
}

function readStoredVisualIdeas(): VisualIdea[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VISUAL_IDEA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredVisualIdeas(value: VisualIdea[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    VISUAL_IDEA_STORAGE_KEY,
    JSON.stringify(value.slice(0, 12)),
  );
}

function getDocumentQuestions(
  document: SlidesDocumentDetail | null,
): Array<Record<string, unknown>> {
  if (!document || typeof document.jsonData !== "object" || !document.jsonData)
    return [];
  const rawQuestions = (document.jsonData as { questions?: unknown }).questions;
  return Array.isArray(rawQuestions)
    ? rawQuestions.filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      )
    : [];
}

function hasSlidesRenderableText(value: unknown): boolean {
  return String(value || "").trim().length > 0;
}

function hasRenderableSlidesQuestion(
  question: Record<string, unknown>,
): boolean {
  const options = Array.isArray(question.options) ? question.options : [];
  const matchColumns =
    question.matchColumns && typeof question.matchColumns === "object"
      ? (question.matchColumns as { left?: unknown; right?: unknown })
      : null;

  return Boolean(
    hasSlidesRenderableText(question.questionHindi) ||
    hasSlidesRenderableText(question.questionEnglish) ||
    hasSlidesRenderableText(question.diagramImagePath) ||
    hasSlidesRenderableText(question.autoDiagramImagePath) ||
    (Array.isArray(matchColumns?.left) && matchColumns.left.length > 0) ||
    (Array.isArray(matchColumns?.right) && matchColumns.right.length > 0) ||
    options.some((option) => {
      if (!option || typeof option !== "object") return false;
      const entry = option as { english?: unknown; hindi?: unknown };
      return (
        hasSlidesRenderableText(entry.english) ||
        hasSlidesRenderableText(entry.hindi)
      );
    }),
  );
}


function getLayoutFamilyLabel(templateId: PdfTemplateId) {
  return PDF_TEMPLATES[templateId]?.name || templateId;
}

function statusTone(state: WorkspaceStats["extractionState"] | undefined) {
  if (state === "extracted")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (state === "partial") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function isPdfTemplateIdValue(value: string): value is PdfTemplateId {
  return PDF_TEMPLATE_IDS.includes(value as PdfTemplateId);
}

function normalizeOutputLanguageMode(value: unknown): OutputLanguageMode {
  return value === "english" || value === "hindi" || value === "both"
    ? value
    : "both";
}

function inferSlidesOutputLanguageMode(
  document: SlidesDocumentDetail | null,
): OutputLanguageMode {
  if (!document?.jsonData || typeof document.jsonData !== "object")
    return "both";

  const explicitMode = normalizeOutputLanguageMode(
    (document.jsonData as { outputLanguageMode?: unknown }).outputLanguageMode,
  );
  if (explicitMode !== "both") {
    return explicitMode;
  }

  const sourceImages = Array.isArray(
    (document.jsonData as { sourceImages?: unknown }).sourceImages,
  )
    ? ((document.jsonData as { sourceImages?: Array<{ imageName?: unknown }> })
        .sourceImages ?? [])
    : [];

  const haystack = [
    document.title,
    document.subject,
    ...sourceImages.map((entry) =>
      typeof entry?.imageName === "string" ? entry.imageName : "",
    ),
  ]
    .join(" ")
    .toLowerCase();

  if (haystack.includes("hindi") && !haystack.includes("english")) {
    return "hindi";
  }

  if (haystack.includes("english") && !haystack.includes("hindi")) {
    return "english";
  }

  return "both";
}

function localizeMatchColumns(
  matchColumns: Question["matchColumns"],
  preferEnglish: boolean,
): MatchColumns | undefined {
  if (!matchColumns) return undefined;

  return {
    left: matchColumns.left.map((entry) => ({
      english: preferEnglish
        ? String(entry.english || entry.hindi || "").trim()
        : "",
      hindi: preferEnglish
        ? ""
        : String(entry.hindi || entry.english || "").trim(),
    })),
    right: matchColumns.right.map((entry) => ({
      english: preferEnglish
        ? String(entry.english || entry.hindi || "").trim()
        : "",
      hindi: preferEnglish
        ? ""
        : String(entry.hindi || entry.english || "").trim(),
    })),
  };
}

function inferSlidesLineLanguage(
  line: string,
): "hindi" | "english" | "neutral" {
  const devanagariCount = (line.match(/[\u0900-\u097F]/g) || []).length;
  const latinCount = (line.match(/[A-Za-z]/g) || []).length;

  if (devanagariCount >= 2 && devanagariCount >= latinCount) {
    return "hindi";
  }

  if (latinCount >= 2 && latinCount > devanagariCount) {
    return "english";
  }

  return "neutral";
}

function pruneTextBlockForLanguage(
  value: string | undefined | null,
  outputLanguageMode: OutputLanguageMode,
): string {
  const normalized = String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (outputLanguageMode === "both") {
    return normalized.join("\n");
  }

  const nextLines = normalized.filter((line) => {
    const dominant = inferSlidesLineLanguage(line);
    if (outputLanguageMode === "hindi") {
      return dominant !== "english";
    }
    return dominant !== "hindi";
  });

  return nextLines.join("\n").trim();
}

function pickLocalizedPrimaryText(
  primaryValue: string | undefined | null,
  fallbackValue: string | undefined | null,
  outputLanguageMode: Exclude<OutputLanguageMode, "both">,
): string {
  const primary = String(primaryValue || "").trim();
  if (primary) {
    return primary;
  }

  return pruneTextBlockForLanguage(fallbackValue || "", outputLanguageMode);
}

function applyLanguageModeToSlidesQuestion(
  question: Question,
  outputLanguageMode: OutputLanguageMode,
): Question {
  if (outputLanguageMode === "both") {
    return question;
  }

  const preferEnglish = outputLanguageMode === "english";
  const localizedQuestionPrimary = preferEnglish
    ? pickLocalizedPrimaryText(
        question.questionEnglish,
        question.questionHindi,
        "english",
      )
    : pickLocalizedPrimaryText(
        question.questionHindi,
        question.questionEnglish,
        "hindi",
      );
  const localizedSolutionPrimary = preferEnglish
    ? pickLocalizedPrimaryText(
        question.solutionEnglish || question.solution,
        question.solutionHindi,
        "english",
      )
    : pickLocalizedPrimaryText(
        question.solutionHindi || question.solution,
        question.solutionEnglish,
        "hindi",
      );

  return {
    ...question,
    questionEnglish: preferEnglish ? localizedQuestionPrimary : "",
    questionHindi: preferEnglish ? "" : localizedQuestionPrimary,
    solutionEnglish: preferEnglish
      ? localizedSolutionPrimary || undefined
      : undefined,
    solutionHindi: preferEnglish
      ? undefined
      : localizedSolutionPrimary || undefined,
    solution: localizedSolutionPrimary || question.solution,
    diagramCaptionEnglish: preferEnglish
      ? pickLocalizedPrimaryText(
          question.diagramCaptionEnglish,
          question.diagramCaptionHindi,
          "english",
        ) || undefined
      : undefined,
    diagramCaptionHindi: preferEnglish
      ? undefined
      : pickLocalizedPrimaryText(
          question.diagramCaptionHindi,
          question.diagramCaptionEnglish,
          "hindi",
        ) || undefined,
    options: (question.options || []).map((option) => ({
      english: preferEnglish
        ? pickLocalizedPrimaryText(option.english, option.hindi, "english")
        : "",
      hindi: preferEnglish
        ? ""
        : pickLocalizedPrimaryText(option.hindi, option.english, "hindi"),
    })),
    matchColumns: localizeMatchColumns(question.matchColumns, preferEnglish),
  };
}

export function SlidesWorkspace() {
  const [documents, setDocuments] = useState<SlidesDocumentRecord[]>([]);
  const [pagination, setPagination] = useState<
    SlidesDocumentResponse["pagination"]
  >({
    total: 0,
    limit: DOCUMENTS_PAGE_SIZE,
    offset: 0,
    page: 1,
    totalPages: 1,
    hasMore: false,
  });
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [documentsLoading, setDocumentsLoading] = useState(true);
  // Below xl the three panes don't fit side by side; this picks which one shows.
  const [mobilePane, setMobilePane] = useState<"documents" | "preview" | "theme">("documents");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null,
  );
  const [selectedDocument, setSelectedDocument] =
    useState<SlidesDocumentDetail | null>(null);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentLanguageOverrides, setDocumentLanguageOverrides] = useState<
    Record<string, OutputLanguageMode>
  >({});
  const [customTemplates, setCustomTemplates] = useState<SavedSlidesTemplate[]>(
    [],
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState("builtin:board");
  const [templateDraft, setTemplateDraft] = useState<CustomPdfTemplateConfig>(
    buildCustomTemplate("board", "Green Board Studio"),
  );
  const [templateNote, setTemplateNote] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDownloadUrl, setPreviewDownloadUrl] = useState<string | null>(
    null,
  );
  const [previewSignature, setPreviewSignature] = useState<string>("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewGeneratedAt, setPreviewGeneratedAt] = useState<string | null>(
    null,
  );
  const [visualPrompt, setVisualPrompt] = useState("");
  const [visualReferenceFile, setVisualReferenceFile] = useState<File | null>(
    null,
  );
  const [visualGenerating, setVisualGenerating] = useState(false);
  const [visualIdeas, setVisualIdeas] = useState<VisualIdea[]>([]);
  const [rightPanel, setRightPanel] = useState<"theme" | "colors" | "visual">("theme");

  useEffect(() => {
    setCustomTemplates(readStoredTemplates());
    setVisualIdeas(readStoredVisualIdeas());
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setDocumentsLoading(true);
      try {
        const params = new URLSearchParams({
          minimal: "true",
          workspaceStats: "true",
          limit: String(DOCUMENTS_PAGE_SIZE),
          offset: String((pagination.page - 1) * DOCUMENTS_PAGE_SIZE),
          sortBy: "updatedAt",
          sortOrder: "desc",
        });
        if (appliedQuery.trim()) params.set("q", appliedQuery.trim());

        const response = await fetch(`/api/documents?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as SlidesDocumentResponse;
        if (!response.ok) {
          throw new Error(
            (data as { error?: string }).error ||
              "Failed to load slide documents.",
          );
        }
        if (cancelled) return;

        const nextDocuments = data.documents || [];
        setDocuments(nextDocuments);
        setPagination((previous) => ({
          ...data.pagination,
          page: data.pagination?.page || previous.page,
        }));

        setSelectedDocumentId((current) =>
          current && nextDocuments.some((document) => document.id === current)
            ? current
            : nextDocuments[0]?.id || null,
        );
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load slide documents.",
          );
          setDocuments([]);
        }
      } finally {
        if (!cancelled) {
          setDocumentsLoading(false);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [appliedQuery, pagination.page]);

  useEffect(() => {
    if (!selectedDocumentId) {
      setSelectedDocument(null);
      return;
    }

    let cancelled = false;
    const run = async () => {
      setDocumentLoading(true);
      try {
        const response = await fetch(`/api/documents/${selectedDocumentId}`, {
          method: "GET",
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to load slide document.");
        }
        if (!cancelled) {
          setSelectedDocument(data.document || null);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load selected document.",
          );
          setSelectedDocument(null);
        }
      } finally {
        if (!cancelled) {
          setDocumentLoading(false);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [selectedDocumentId]);

  const templateChoices = useMemo<TemplateChoice[]>(() => {
    const builtIns = getPdfTemplateEntries().map((template) => ({
      id: `builtin:${template.id}`,
      source: "builtin" as const,
      title: template.name,
      subtitle: `Theme preset · Layout: ${getLayoutFamilyLabel(template.id)}`,
      badge: "Built-in Theme",
      config: buildCustomTemplate(template.id, template.name),
    }));

    const custom = customTemplates.map((template) => ({
      id: `custom:${template.id}`,
      source: "custom" as const,
      title: template.name,
      subtitle: `Custom theme · Layout: ${getLayoutFamilyLabel(template.baseTemplateId)}`,
      badge: "Saved Theme",
      config: {
        name: template.name,
        baseTemplateId: template.baseTemplateId,
        palette: {
          ...template.palette,
        },
        watermarkOpacity: template.watermarkOpacity,
      },
      note: template.note,
    }));

    return [...custom, ...builtIns];
  }, [customTemplates]);

  useEffect(() => {
    const activeTemplate = templateChoices.find(
      (template) => template.id === selectedTemplateId,
    );
    if (!activeTemplate) return;
    setTemplateDraft({
      name: activeTemplate.config.name,
      baseTemplateId: activeTemplate.config.baseTemplateId,
      palette: {
        ...activeTemplate.config.palette,
      },
      watermarkOpacity: activeTemplate.config.watermarkOpacity,
    });
    setTemplateNote(activeTemplate.note || "");
  }, [selectedTemplateId, templateChoices]);

  const selectedDocumentCard = useMemo(
    () =>
      documents.find((document) => document.id === selectedDocumentId) || null,
    [documents, selectedDocumentId],
  );

  const activeQuestionCount = useMemo(
    () =>
      getDocumentQuestions(selectedDocument).filter(hasRenderableSlidesQuestion)
        .length,
    [selectedDocument],
  );
  const inferredOutputLanguageMode = useMemo(
    () => inferSlidesOutputLanguageMode(selectedDocument),
    [selectedDocument],
  );
  const [outputLanguageMode, setOutputLanguageMode] =
    useState<OutputLanguageMode>("both");

  useEffect(() => {
    const documentId = selectedDocument?.id;
    if (!documentId) {
      setOutputLanguageMode(inferredOutputLanguageMode);
      return;
    }

    setOutputLanguageMode(
      documentLanguageOverrides[documentId] || inferredOutputLanguageMode,
    );
  }, [
    documentLanguageOverrides,
    inferredOutputLanguageMode,
    selectedDocument?.id,
  ]);

  const previewPayload = useMemo(() => {
    if (!selectedDocument?.jsonData) return null;
    const rawPayload = selectedDocument.jsonData as Record<string, unknown>;
    const rawQuestions = Array.isArray(rawPayload.questions)
      ? rawPayload.questions
      : [];
    const renderableQuestions = rawQuestions.filter(
      (question): question is Record<string, unknown> =>
        !!question &&
        typeof question === "object" &&
        hasRenderableSlidesQuestion(question as Record<string, unknown>),
    );
    const localizedQuestions = renderableQuestions.map((question) =>
      applyLanguageModeToSlidesQuestion(
        question as unknown as Question,
        outputLanguageMode,
      ),
    );

    return {
      ...rawPayload,
      title: selectedDocument.title,
      subject: selectedDocument.subject,
      date: selectedDocument.date,
      includeAnswers: false,
      outputLanguageMode,
      optionDisplayOrder:
        outputLanguageMode === "english" ? "english-first" : "hindi-first",
      questions: localizedQuestions,
      templateId: templateDraft.baseTemplateId,
      customTemplate: templateDraft,
      previewResolution: PREVIEW_RESOLUTION,
    };
  }, [outputLanguageMode, selectedDocument, templateDraft]);

  const currentPreviewSignature = useMemo(
    () =>
      JSON.stringify([
        selectedDocument?.id || null,
        templateDraft,
        PREVIEW_RESOLUTION,
        outputLanguageMode,
      ]),
    [selectedDocument?.id, templateDraft, outputLanguageMode],
  );

  const statsSummary = useMemo(() => {
    return {
      totalDocuments: pagination.total,
      totalPages: documents.reduce(
        (sum, document) =>
          sum + Number(document.workspaceStats?.pageCount || 0),
        0,
      ),
      totalQuestions: documents.reduce(
        (sum, document) =>
          sum + Number(document.workspaceStats?.questionCount || 0),
        0,
      ),
      totalTemplates: templateChoices.length,
    };
  }, [documents, pagination.total, templateChoices.length]);

  const canPreview = Boolean(previewPayload);
  const previewStale = Boolean(
    previewUrl && previewSignature !== currentPreviewSignature,
  );

  const applyTemplateBase = (baseTemplateId: PdfTemplateId) => {
    const template = PDF_TEMPLATES[baseTemplateId];
    setTemplateDraft({
      name: templateDraft.name || `${template.name} Studio`,
      baseTemplateId,
      palette: {
        ...template.palette,
        ...templateDraft.palette,
      },
      watermarkOpacity:
        templateDraft.watermarkOpacity ?? template.watermarkOpacity,
    });
  };

  const updatePaletteValue = (
    key: keyof CustomPdfTemplateConfig["palette"],
    value: string,
  ) => {
    setTemplateDraft((previous) => ({
      ...previous,
      palette: {
        ...previous.palette,
        [key]: value,
      },
    }));
  };

  const triggerPreviewDownload = (url: string, filename: string) => {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const runPreviewRequest = async (mode: "preview" | "download") => {
    if (!previewPayload || !selectedDocument) {
      toast.error("Select a document first.");
      return;
    }

    if (
      mode === "download" &&
      previewDownloadUrl &&
      previewSignature === currentPreviewSignature
    ) {
      triggerPreviewDownload(
        previewDownloadUrl,
        `${selectedDocument.title}-slides.pdf`,
      );
      return;
    }

    setPreviewLoading(true);
    try {
      const response = await fetch("/api/content-studio/slides-preview", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...previewPayload,
          shouldSave: false,
        }),
      });

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(
          errorPayload.error ||
            errorPayload.details ||
            "Failed to render slide preview.",
        );
      }

      const data = (await response.json()) as {
        previewUrl?: string;
        downloadUrl?: string;
        filename?: string;
        questionCount?: number;
      };

      if (!data.previewUrl || !data.downloadUrl) {
        throw new Error(
          "Slide preview was generated but no preview URL was returned.",
        );
      }

      setPreviewSignature(currentPreviewSignature);
      setPreviewGeneratedAt(new Date().toISOString());
      setPreviewUrl(data.previewUrl);
      setPreviewDownloadUrl(data.downloadUrl);

      if (mode === "download") {
        triggerPreviewDownload(
          data.downloadUrl,
          data.filename || `${selectedDocument.title}-slides.pdf`,
        );
      } else {
        toast.success(
          `Full slide preview is ready with ${data.questionCount || previewPayload.questions.length} slides.`,
        );
      }
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to render slide preview.",
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const openManualEditor = () => {
    if (!previewPayload || !selectedDocument) {
      toast.error("Select a deck before opening manual editor.");
      return;
    }

    window.localStorage.setItem(
      SLIDE_MANUAL_EDITOR_STORAGE_KEY,
      JSON.stringify({
        payload: previewPayload,
        documentTitle: selectedDocument.title,
        savedAt: new Date().toISOString(),
      }),
    );
    window.open(
      "/content-studio/slides/editor",
      "_blank",
      "noopener,noreferrer",
    );
  };

  const saveCurrentTemplate = () => {
    const timestamp = new Date().toISOString();
    const activeCustomTemplateId = selectedTemplateId.startsWith("custom:")
      ? selectedTemplateId.slice("custom:".length)
      : null;

    const nextTemplate: SavedSlidesTemplate = {
      id: activeCustomTemplateId || createId(),
      name: templateDraft.name.trim() || "Studio Template",
      baseTemplateId: templateDraft.baseTemplateId,
      palette: {
        ...templateDraft.palette,
      },
      watermarkOpacity: templateDraft.watermarkOpacity,
      note: templateNote.trim() || undefined,
      createdAt: activeCustomTemplateId
        ? customTemplates.find(
            (template) => template.id === activeCustomTemplateId,
          )?.createdAt || timestamp
        : timestamp,
      updatedAt: timestamp,
    };

    const nextTemplates = [
      nextTemplate,
      ...customTemplates.filter((template) => template.id !== nextTemplate.id),
    ].slice(0, 16);

    setCustomTemplates(nextTemplates);
    writeStoredTemplates(nextTemplates);
    setSelectedTemplateId(`custom:${nextTemplate.id}`);
    toast.success("Slide template saved.");
  };

  const deleteCurrentTemplate = () => {
    if (!selectedTemplateId.startsWith("custom:")) return;
    const templateId = selectedTemplateId.slice("custom:".length);
    const nextTemplates = customTemplates.filter(
      (template) => template.id !== templateId,
    );
    setCustomTemplates(nextTemplates);
    writeStoredTemplates(nextTemplates);
    setSelectedTemplateId("builtin:board");
    toast.success("Custom template removed.");
  };

  const handleGenerateVisual = async () => {
    const prompt = visualPrompt.trim();
    if (!prompt) {
      toast.error("Design brief likho pehle.");
      return;
    }

    setVisualGenerating(true);
    try {
      const formData = new FormData();
      formData.append(
        "mode",
        visualReferenceFile ? "image_from_reference" : "text_to_image",
      );
      formData.append("prompt", prompt);
      formData.append("imageModel", "nano_banana");
      if (visualReferenceFile) {
        formData.append("referenceFile", visualReferenceFile);
        formData.append("referenceName", visualReferenceFile.name);
      }

      const response = await fetch("/api/content-studio/media-generate", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Slide visual generate nahi ho paya.",
        );
      }

      const nextIdea: VisualIdea = {
        id: data.id || createId(),
        prompt,
        assetUrl: data.assetUrl,
        note: data.note,
        createdAt: data.createdAt || new Date().toISOString(),
      };
      const nextIdeas = [nextIdea, ...visualIdeas].slice(0, 12);
      setVisualIdeas(nextIdeas);
      writeStoredVisualIdeas(nextIdeas);
      toast.success("AI slide visual ready.");
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Slide visual generate nahi hua.",
      );
    } finally {
      setVisualGenerating(false);
    }
  };

  const builtinTemplateCount = PDF_TEMPLATE_IDS.length;

  return (
    <div className="page-container page-container-studio">
      <StudioWorkspaceHero
        theme="slides"
        eyebrow="Institute Suite · Slides"
        title="Slides Workspace"
        description="Load a saved deck, tune settings, preview, and export PDF."
        highlights={[
          "Deck browser",
          "Template lab",
          "HD preview",
          "Visualizer handoff",
        ]}
        actions={[
          { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
          {
            href: "/content-studio/extractor",
            label: "Question Extractor",
            tone: "ghost",
          },
          {
            href: selectedDocumentId
              ? `/content-studio/slides/visualize?documentId=${selectedDocumentId}`
              : "/content-studio/slides/visualize",
            label: "Visualize Slides",
            tone: "ghost",
          },
          {
            href: "/content-studio/media",
            label: "Media Studio",
            tone: "ghost",
          },
        ]}
        helperText="Deck browser, theme controls, preview lane, and visualizer handoff."
        compact
      />

      {/* ── Premium 3-panel workspace shell ── */}
      <div className="mb-6 flex h-[calc(100dvh-112px)] min-h-[520px] flex-col overflow-hidden rounded-[32px] md:h-[78vh] md:min-h-[580px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">

        {/* Header bar */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-100 bg-white px-3 py-3 sm:px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-marigold-500 text-white">
            <BookImage className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1 sm:flex-none">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Slides Workspace</p>
            <p className="line-clamp-1 text-sm font-bold text-slate-900">
              {selectedDocumentCard?.title || "No document selected"}
            </p>
          </div>

          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            {[
              { label: "Docs", value: statsSummary.totalDocuments },
              { label: "Questions", value: statsSummary.totalQuestions },
              { label: "Templates", value: templateChoices.length },
            ].map((s) => (
              <span
                key={s.label}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600"
              >
                {s.value} {s.label}
              </span>
            ))}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:flex-nowrap">
            <label className="hidden items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 xl:flex">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Lang</span>
              <select
                value={outputLanguageMode}
                onChange={(event) => {
                  const nextMode = event.target.value as OutputLanguageMode;
                  setOutputLanguageMode(nextMode);
                  if (selectedDocument?.id) {
                    setDocumentLanguageOverrides((previous) => ({
                      ...previous,
                      [selectedDocument.id]: nextMode,
                    }));
                  }
                }}
                className="border-0 bg-transparent text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="both">Hi + En</option>
                <option value="hindi">Hindi</option>
                <option value="english">English</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => void runPreviewRequest("preview")}
              disabled={!canPreview || previewLoading}
              className="btn btn-secondary text-xs"
            >
              {previewLoading ? (
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCcw className="mr-1.5 h-4 w-4" />
              )}
              Preview
            </button>
            <button
              type="button"
              onClick={() => void runPreviewRequest("download")}
              disabled={!canPreview || previewLoading}
              className="btn btn-primary text-xs"
            >
              <Download className="mr-1.5 h-4 w-4" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={openManualEditor}
              disabled={!canPreview || previewLoading}
              className="btn btn-secondary text-xs"
            >
              Manual Edit
            </button>
            <Link
              href={
                selectedDocumentId
                  ? `/content-studio/slides/visualize?documentId=${selectedDocumentId}`
                  : "/content-studio/slides/visualize"
              }
              className="btn btn-ghost text-xs"
            >
              <ArrowUpRight className="mr-1.5 h-4 w-4" />
              Visualize
            </Link>
          </div>
        </div>

        {/* Pane switcher for screens too narrow for all three panes */}
        <div className="flex shrink-0 border-b border-slate-100 bg-white px-3 py-2 xl:hidden">
          <div className="inline-flex w-full rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:w-auto">
            {([
              { id: "documents", label: "Documents", className: "md:hidden" },
              { id: "preview", label: "Preview", className: "" },
              { id: "theme", label: "Theme", className: "" },
            ] as const).map((pane) => {
              const active = mobilePane === pane.id;
              // On tablets the document list is always visible, so "documents"
              // means the preview is what fills the right-hand side.
              const tabletActive = pane.id === "preview" && mobilePane === "documents";
              return (
                <button
                  key={pane.id}
                  type="button"
                  onClick={() => setMobilePane(pane.id)}
                  aria-pressed={active}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition md:flex-none ${pane.className} ${active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"} ${tabletActive ? "md:bg-white md:text-slate-900 md:shadow-sm" : ""}`}
                >
                  {pane.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-column body */}
        <div className="flex flex-1 overflow-hidden">

          {/* ── LEFT: Document Browser ── */}
          <div className={`${mobilePane === "documents" ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-hidden border-r border-slate-100 bg-[#f4f6f8] md:flex md:w-[240px] xl:w-[252px]`}>
            <div className="shrink-0 border-b border-slate-200/60 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">
                Documents · {pagination.total}
              </p>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      setPagination((previous) => ({ ...previous, page: 1 }));
                      setAppliedQuery(searchInput.trim());
                    }
                  }}
                  placeholder="Search decks..."
                  className="h-9 w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                />
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {documentsLoading ? (
                <div className="flex h-32 items-center justify-center text-slate-400">
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                  <span className="text-xs">Loading…</span>
                </div>
              ) : documents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white/50 p-4 text-xs text-slate-500">
                  No slide-ready documents. Use Extractor to save a deck first.
                </div>
              ) : (
                documents.map((document) => (
                  <button
                    key={document.id}
                    type="button"
                    onClick={() => {
                      setSelectedDocumentId(document.id);
                      setMobilePane("preview");
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      document.id === selectedDocumentId
                        ? "border-marigold-300 bg-white shadow-[0_8px_24px_-12px_rgba(59,130,246,0.3)]"
                        : "border-slate-200/60 bg-white/50 hover:border-marigold-200 hover:bg-white"
                    }`}
                  >
                    <p className="line-clamp-1 text-xs font-semibold text-slate-900">
                      {document.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">
                      {document.subject} · {document.date}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {document.workspaceStats?.questionCount || 0} Q ·{" "}
                        {document.workspaceStats?.pageCount || 0} pg
                      </span>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusTone(document.workspaceStats?.extractionState)}`}
                      >
                        {document.workspaceStats?.extractionState || "ready"}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="shrink-0 flex items-center justify-between border-t border-slate-200/60 bg-[#f4f6f8] px-3 py-2">
              <button
                type="button"
                onClick={() =>
                  setPagination((previous) => ({
                    ...previous,
                    page: Math.max(previous.page - 1, 1),
                  }))
                }
                disabled={pagination.page <= 1}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-[11px] font-semibold text-slate-500">
                {pagination.page} / {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPagination((previous) => ({
                    ...previous,
                    page: Math.min(previous.page + 1, pagination.totalPages),
                  }))
                }
                disabled={pagination.page >= pagination.totalPages}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* ── CENTER: Preview cinema ── */}
          <div className={`${mobilePane === "preview" ? "flex" : mobilePane === "documents" ? "hidden md:flex" : "hidden"} min-w-0 flex-1 flex-col overflow-hidden bg-slate-950 xl:flex`}>
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">
                  {selectedDocument
                    ? `${activeQuestionCount} slides · ${templateDraft.baseTemplateId}`
                    : "No deck loaded"}
                </span>
                {previewGeneratedAt && !previewStale && (
                  <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[10px] font-semibold text-emerald-400">
                    Ready · {formatDateTime(previewGeneratedAt)}
                  </span>
                )}
                {previewStale && (
                  <span className="rounded-full bg-amber-500/20 px-3 py-1 text-[10px] font-semibold text-amber-400">
                    Stale — regenerate
                  </span>
                )}
              </div>
              <span className="font-mono text-[10px] text-slate-600">{PREVIEW_RESOLUTION}</span>
            </div>

            <div className="flex-1 overflow-hidden">
              {documentLoading ? (
                <div className="flex h-full items-center justify-center text-slate-400">
                  <LoaderCircle className="mr-2 h-5 w-5 animate-spin" />
                  <span className="text-sm">Loading document…</span>
                </div>
              ) : previewLoading ? (
                <div className="flex h-full flex-col items-center justify-center gap-4">
                  <LoaderCircle className="h-10 w-10 animate-spin text-marigold-400" />
                  <p className="text-sm text-slate-300">Rendering slides…</p>
                </div>
              ) : previewUrl ? (
                <iframe
                  title="Slides Preview PDF"
                  src={previewUrl}
                  className="h-full w-full bg-white"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                    <BookImage className="h-10 w-10 text-marigold-400" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-white">
                      {selectedDocument ? "Preview your slide deck" : "Select a document"}
                    </h4>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-400">
                      {selectedDocument
                        ? `${activeQuestionCount} slides ready. Click Preview in the toolbar.`
                        : "Pick a saved deck from the left panel to start."}
                    </p>
                  </div>
                  {selectedDocument && (
                    <button
                      type="button"
                      onClick={() => void runPreviewRequest("preview")}
                      disabled={!canPreview || previewLoading}
                      className="rounded-2xl bg-marigold-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-marigold-400 disabled:opacity-50"
                    >
                      Generate Preview
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT: Template / Colors / AI Visual ── */}
          <div className={`${mobilePane === "theme" ? "flex flex-1" : "hidden"} w-full min-w-0 flex-col overflow-hidden border-l border-slate-100 bg-[#f9fafb] xl:flex xl:w-[320px] xl:flex-none xl:shrink-0`}>
            {/* Tab bar */}
            <div className="shrink-0 flex border-b border-slate-200/60 bg-white">
              {(["theme", "colors", "visual"] as const).map((tab) => {
                const labels: Record<string, string> = {
                  theme: "Theme",
                  colors: "Colors",
                  visual: "AI Visual",
                };
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setRightPanel(tab)}
                    className={`flex-1 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] transition ${
                      rightPanel === tab
                        ? "border-b-2 border-marigold-500 text-marigold-600"
                        : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {labels[tab]}
                  </button>
                );
              })}
            </div>

            {/* Theme tab */}
            {rightPanel === "theme" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="shrink-0 flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Template Studio</p>
                    <p className="mt-0.5 line-clamp-1 text-sm font-bold text-slate-900">{templateDraft.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTemplateId("builtin:professional");
                      setTemplateDraft(buildCustomTemplate("professional", "My Template"));
                      setTemplateNote("");
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-marigold-200 bg-marigold-50 px-3 py-1.5 text-xs font-semibold text-marigold-700 hover:bg-marigold-100"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    New
                  </button>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4">
                  {/* Name + base style */}
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-slate-600">Template name</span>
                      <input
                        value={templateDraft.name}
                        onChange={(event) =>
                          setTemplateDraft((previous) => ({ ...previous, name: event.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-slate-600">Base style</span>
                      <select
                        value={templateDraft.baseTemplateId}
                        onChange={(event) => {
                          if (isPdfTemplateIdValue(event.target.value)) applyTemplateBase(event.target.value);
                        }}
                        className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                      >
                        {getPdfTemplateEntries().map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Background image picker */}
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-semibold text-slate-600">Background Image</p>
                    <p className="text-[10px] leading-relaxed text-slate-400">
                      Left: institute name · Right: logo · Center: watermark
                    </p>
                    {templateDraft.backgroundImageUri ? (
                      <div className="relative overflow-hidden rounded-xl border border-slate-200">
                        <img
                          src={templateDraft.backgroundImageUri}
                          alt="Slide background"
                          className="h-24 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setTemplateDraft((prev) => ({ ...prev, backgroundImageUri: undefined }))}
                          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/60 text-white transition hover:bg-slate-900/80"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-5 text-xs text-slate-500 transition hover:border-marigold-300 hover:text-marigold-600">
                        <ImagePlus className="h-5 w-5" />
                        Choose background image
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = (evt) => {
                              const uri = evt.target?.result as string;
                              setTemplateDraft((prev) => ({ ...prev, backgroundImageUri: uri }));
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* Saved custom templates */}
                  {customTemplates.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Saved</p>
                      {customTemplates.map((t) => {
                        const choiceId = `custom:${t.id}`;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTemplateId(choiceId)}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              choiceId === selectedTemplateId
                                ? "border-marigold-300 bg-white shadow-[0_8px_24px_-12px_rgba(59,130,246,0.3)]"
                                : "border-slate-200 bg-white/60 hover:border-marigold-200 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {t.backgroundImageUri ? (
                                <img src={t.backgroundImageUri} alt="" className="h-8 w-12 shrink-0 rounded-lg object-cover" />
                              ) : (
                                <span className="h-8 w-12 shrink-0 rounded-lg border border-slate-200" style={{ background: t.palette.pageBg }} />
                              )}
                              <div className="min-w-0">
                                <p className="line-clamp-1 text-xs font-semibold text-slate-900">{t.name}</p>
                                <p className="text-[10px] text-slate-400">{getLayoutFamilyLabel(t.baseTemplateId)}</p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 3 built-in presets */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Presets</p>
                    {(["professional", "simple", "board"] as const).map((pid) => {
                      const choiceId = `builtin:${pid}`;
                      const t = PDF_TEMPLATES[pid];
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setSelectedTemplateId(choiceId)}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            choiceId === selectedTemplateId
                              ? "border-marigold-300 bg-white shadow-[0_8px_24px_-12px_rgba(59,130,246,0.3)]"
                              : "border-slate-200 bg-white/60 hover:border-marigold-200 hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-8 w-12 shrink-0 rounded-lg border border-slate-200" style={{ background: t.palette.pageBg }} />
                            <div className="min-w-0">
                              <p className="line-clamp-1 text-xs font-semibold text-slate-900">{t.name}</p>
                              <div className="mt-1 flex gap-1">
                                {[t.palette.pageBg, t.palette.accent, t.palette.hindi].map((c, i) => (
                                  <span key={i} className="h-3 w-6 rounded-full border border-white/60" style={{ background: c }} />
                                ))}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={saveCurrentTemplate} className="btn btn-primary flex-1 text-xs">
                      <Palette className="mr-1.5 h-3.5 w-3.5" />
                      Save Template
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateDraft(buildCustomTemplate(templateDraft.baseTemplateId, templateDraft.name));
                        setTemplateNote("");
                      }}
                      className="btn btn-ghost text-xs"
                    >
                      <RefreshCcw className="mr-1.5 h-3.5 w-3.5" />
                      Reset
                    </button>
                    {selectedTemplateId.startsWith("custom:") && (
                      <button type="button" onClick={deleteCurrentTemplate} className="btn btn-ghost text-xs text-red-600 hover:text-red-700">
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Colors tab */}
            {rightPanel === "colors" && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Palette Editor</p>
                {(
                  [
                    ["pageBg", "Page Background"],
                    ["panelBg", "Panel Background"],
                    ["accent", "Accent"],
                    ["title", "Title"],
                    ["hindi", "Hindi Text"],
                    ["english", "English Text"],
                    ["optionLabel", "Option Label"],
                    ["footer", "Footer"],
                  ] as Array<[keyof CustomPdfTemplateConfig["palette"], string]>
                ).map(([key, label]) => (
                  <label key={key} className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-slate-600">{label}</span>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <input
                        type="color"
                        value={
                          templateDraft.palette[key].startsWith("#")
                            ? templateDraft.palette[key]
                            : "#a66f16"
                        }
                        onChange={(event) => updatePaletteValue(key, event.target.value)}
                        className="h-7 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent"
                      />
                      <input
                        value={templateDraft.palette[key]}
                        onChange={(event) => updatePaletteValue(key, event.target.value)}
                        className="w-full border-0 bg-transparent text-xs text-slate-700 outline-none"
                      />
                    </div>
                  </label>
                ))}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={saveCurrentTemplate}
                    className="btn btn-primary w-full text-xs"
                  >
                    <Palette className="mr-1.5 h-3.5 w-3.5" />
                    Save Palette
                  </button>
                </div>
              </div>
            )}

            {/* AI Visual tab */}
            {rightPanel === "visual" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="shrink-0 px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">AI Visual Dock</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">Slide art direction</p>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4">
                  <textarea
                    value={visualPrompt}
                    onChange={(event) => setVisualPrompt(event.target.value)}
                    rows={4}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-700 outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                    placeholder="Describe the slide visual you want..."
                  />
                  <div className="flex items-center gap-2">
                    <label className="btn btn-ghost flex-1 cursor-pointer justify-center text-xs">
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      {visualReferenceFile ? visualReferenceFile.name : "Attach reference"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) =>
                          setVisualReferenceFile(event.target.files?.[0] || null)
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateVisual}
                      disabled={visualGenerating}
                      className="btn btn-secondary text-xs"
                    >
                      {visualGenerating ? (
                        <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Generate
                    </button>
                  </div>

                  {visualIdeas.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
                      Generated slide visuals will appear here.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {visualIdeas.slice(0, 6).map((idea) => (
                        <article
                          key={idea.id}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                            {idea.assetUrl ? (
                              <img
                                src={idea.assetUrl}
                                alt={idea.prompt}
                                className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                                No image
                              </div>
                            )}
                          </div>
                          <div className="p-2">
                            <p className="line-clamp-2 text-[10px] leading-relaxed text-slate-600">
                              {idea.prompt}
                            </p>
                            <a
                              href={idea.assetUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-marigold-600"
                            >
                              Open <ArrowUpRight className="h-3 w-3" />
                            </a>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <WorkflowBridge
        title="Continue your workflow"
        links={[
          {
            label: "Question Extractor",
            href: "/content-studio/extractor",
            icon: FileStack,
            description: "Extract more questions from PDFs",
          },
          {
            label: "Visualize Slides",
            href: "/content-studio/slides/visualize",
            icon: BookImage,
            description: "Preview the full slide deck",
          },
          {
            label: "Media Studio",
            href: "/content-studio/media",
            icon: Sparkles,
            description: "Generate visuals for your deck",
          },
          {
            label: "Library",
            href: "/books",
            icon: BookOpen,
            description: "Open source books and references",
          },
          {
            label: "Tool Hub",
            href: "/content-studio",
            icon: SwatchBook,
            description: "Back to all studio tools",
          },
        ]}
      />
    </div>
  );
}
