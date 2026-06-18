import type { CustomPdfTemplateConfig, PdfTemplateId } from "@/lib/pdf-templates";

export interface QuestionOption {
    hindi: string;
    english: string;
}

export type OptionDisplayOrder = "hindi-first" | "english-first";
export type PreviewResolution = "default" | "1920x1080";
export type ExtractionProfile = "standard" | "topic_answer_key";
export type QuestionType =
    | "MCQ"
    | "FIB"
    | "MATCH_COLUMN"
    | "TRUE_FALSE"
    | "ASSERTION_REASON"
    | "NUMERICAL"
    | "SHORT_ANSWER"
    | "LONG_ANSWER"
    | "UNKNOWN";

export interface MatchColumnEntry {
    english: string;
    hindi: string;
}

export interface MatchColumns {
    left: MatchColumnEntry[];
    right: MatchColumnEntry[];
}

export interface ImageBounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Question {
    clientId?: string;
    number: string;
    subject?: string;
    questionHindi: string;
    questionEnglish: string;
    options: QuestionOption[];
    answer?: string;
    answerSource?: "visible_marker" | "topic_answer_key" | string;
    solution?: string;
    solutionHindi?: string;
    solutionEnglish?: string;
    correctAnswer?: string;
    correctOption?: string;
    answerKey?: string;
    sourceImagePath?: string;
    sourceImageName?: string;
    sourceQuestionNumber?: string;
    sourceSectionTitle?: string;
    extractionProfile?: ExtractionProfile;
    diagramImagePath?: string;
    autoDiagramImagePath?: string;
    diagramDetected?: boolean;
    diagramBounds?: ImageBounds;
    questionBounds?: ImageBounds;
    questionType?: QuestionType;
    matchColumns?: MatchColumns;
    blankCount?: number;
    diagramCaptionHindi?: string;
    diagramCaptionEnglish?: string;
    extractionConfidence?: number;
    slideOverrides?: {
        questionScale?: number;
        optionScale?: number;
        structureScale?: number;
        diagramScale?: number;
        diagramTransparentBg?: boolean;
        diagramTintToText?: boolean;
    };
}

export interface PdfData {
    title: string;
    date: string;
    subject?: string;
    instituteName: string;
    logoPath?: string;
    questions: Question[];
    templateId?: PdfTemplateId | string;
    customTemplate?: CustomPdfTemplateConfig;
    optionDisplayOrder?: OptionDisplayOrder;
    previewResolution?: PreviewResolution;
    includeAnswers?: boolean;
    includeSections?: boolean;
    sourceImages?: Array<{
        imagePath: string;
        imageName: string;
        originalImagePath?: string;
        subject?: string;
        questionCount: number;
        processed?: boolean;
        failed?: boolean;
        extractionError?: string;
        diagramCount?: number;
        extractionMode?: "original" | "enhanced";
        extractionProfile?: ExtractionProfile;
        sectionTitle?: string;
        answerKeyCount?: number;
        averageConfidence?: number;
        qualityIssues?: string[];
    }>;
}

export interface PdfInput {
    title: string;
    date: string;
    subject?: string;
    instituteName: string;
    logoPath?: string;
    questions: Question[];
    templateId?: PdfTemplateId | string;
    customTemplate?: CustomPdfTemplateConfig;
    optionDisplayOrder?: OptionDisplayOrder;
    previewResolution?: PreviewResolution;
    includeAnswers?: boolean;
    includeSections?: boolean;
    sourceImages?: Array<{
        imagePath: string;
        imageName: string;
        originalImagePath?: string;
        subject?: string;
        questionCount: number;
        processed?: boolean;
        failed?: boolean;
        extractionError?: string;
        diagramCount?: number;
        extractionMode?: "original" | "enhanced";
        extractionProfile?: ExtractionProfile;
        sectionTitle?: string;
        answerKeyCount?: number;
        averageConfidence?: number;
        qualityIssues?: string[];
    }>;
}
