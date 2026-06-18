import { isQuestionMeaningful } from "@/lib/question-utils";
import type { PdfData, Question } from "@/types/pdf";

export type ExportOutputLanguageMode = "english" | "hindi" | "both";

type BuildExamExportDataOptions = {
    outputLanguageMode?: ExportOutputLanguageMode;
    selectedIndices?: Iterable<number> | null;
    shuffleQuestions?: boolean;
    titleOverride?: string;
};

function normalizeDuplicateToken(value: string | undefined): string {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f]+/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function questionDuplicateSignature(question: Question): string {
    const questionHindi = normalizeDuplicateToken(question.questionHindi);
    const questionEnglish = normalizeDuplicateToken(question.questionEnglish);

    const optionSignature = Array.isArray(question.options)
        ? question.options
            .map((option) => `${normalizeDuplicateToken(option.hindi)}|${normalizeDuplicateToken(option.english)}`)
            .filter((entry) => entry !== "|")
            .sort()
            .join("||")
        : "";

    const leftMatchSignature = (question.matchColumns?.left || [])
        .map((entry) => `${normalizeDuplicateToken(entry.hindi)}|${normalizeDuplicateToken(entry.english)}`)
        .filter((entry) => entry !== "|")
        .join("||");

    const rightMatchSignature = (question.matchColumns?.right || [])
        .map((entry) => `${normalizeDuplicateToken(entry.hindi)}|${normalizeDuplicateToken(entry.english)}`)
        .filter((entry) => entry !== "|")
        .join("||");

    return [
        question.questionType || "UNKNOWN",
        questionHindi,
        questionEnglish,
        optionSignature,
        leftMatchSignature,
        rightMatchSignature,
    ].join("::");
}

function removeDuplicateQuestionsForOutput(questions: Question[]): Question[] {
    const seen = new Set<string>();
    const filtered: Question[] = [];

    questions.forEach((question) => {
        const signature = questionDuplicateSignature(question);
        if (!signature || signature.replace(/[:]/g, "").trim().length === 0) {
            filtered.push(question);
            return;
        }
        if (seen.has(signature)) return;
        seen.add(signature);
        filtered.push(question);
    });

    return filtered;
}

function renumberQuestions(questions: Question[]): Question[] {
    return questions.map((question, index) => ({
        ...question,
        number: String(index + 1),
    }));
}

function applyLanguageModeToQuestion(
    question: Question,
    outputLanguageMode: ExportOutputLanguageMode
): Question {
    if (outputLanguageMode === "both") {
        return question;
    }

    const preferEnglish = outputLanguageMode === "english";
    const localizedQuestionPrimary = preferEnglish
        ? String(question.questionEnglish || question.questionHindi || "").trim()
        : String(question.questionHindi || question.questionEnglish || "").trim();
    const localizedSolutionPrimary = preferEnglish
        ? String(question.solutionEnglish || question.solution || question.solutionHindi || "").trim()
        : String(question.solutionHindi || question.solution || question.solutionEnglish || "").trim();
    const localizedMatchColumns = question.matchColumns
        ? {
            left: question.matchColumns.left.map((entry) => ({
                english: preferEnglish
                    ? String(entry.english || entry.hindi || "").trim()
                    : "",
                hindi: preferEnglish
                    ? ""
                    : String(entry.hindi || entry.english || "").trim(),
            })),
            right: question.matchColumns.right.map((entry) => ({
                english: preferEnglish
                    ? String(entry.english || entry.hindi || "").trim()
                    : "",
                hindi: preferEnglish
                    ? ""
                    : String(entry.hindi || entry.english || "").trim(),
            })),
        }
        : undefined;

    return {
        ...question,
        questionEnglish: preferEnglish ? localizedQuestionPrimary : "",
        questionHindi: preferEnglish ? "" : localizedQuestionPrimary,
        solutionEnglish: preferEnglish ? localizedSolutionPrimary || undefined : undefined,
        solutionHindi: preferEnglish ? undefined : localizedSolutionPrimary || undefined,
        solution: localizedSolutionPrimary || question.solution,
        diagramCaptionEnglish: preferEnglish
            ? String(question.diagramCaptionEnglish || question.diagramCaptionHindi || "").trim() || undefined
            : undefined,
        diagramCaptionHindi: preferEnglish
            ? undefined
            : String(question.diagramCaptionHindi || question.diagramCaptionEnglish || "").trim() || undefined,
        options: (question.options || []).map((option) => ({
            english: preferEnglish
                ? String(option.english || option.hindi || "").trim()
                : "",
            hindi: preferEnglish
                ? ""
                : String(option.hindi || option.english || "").trim(),
        })),
        matchColumns: localizedMatchColumns,
    };
}

function normalizeSelectedIndices(selectedIndices?: Iterable<number> | null): Set<number> | null {
    if (!selectedIndices) return null;
    const next = new Set<number>();

    for (const index of Array.from(selectedIndices)) {
        const parsedIndex = Number.parseInt(String(index), 10);
        if (Number.isFinite(parsedIndex) && parsedIndex >= 0) {
            next.add(parsedIndex);
        }
    }

    return next.size > 0 ? next : null;
}

export function buildExamExportData(
    pdfData: PdfData,
    options?: BuildExamExportDataOptions
): PdfData {
    const normalizedSelection = normalizeSelectedIndices(options?.selectedIndices);
    const selectedQuestions = normalizedSelection
        ? pdfData.questions.filter((_, index) => normalizedSelection.has(index))
        : pdfData.questions;

    const filteredQuestions = removeDuplicateQuestionsForOutput(selectedQuestions).filter(isQuestionMeaningful);
    const questionsForExport = [...filteredQuestions];

    if (options?.shuffleQuestions) {
        for (let index = questionsForExport.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [questionsForExport[index], questionsForExport[swapIndex]] = [
                questionsForExport[swapIndex],
                questionsForExport[index],
            ];
        }
    }

    const outputLanguageMode = options?.outputLanguageMode || "both";

    return {
        ...pdfData,
        title: String(options?.titleOverride || pdfData.title || "").trim() || "Extracted Question Set",
        optionDisplayOrder:
            outputLanguageMode === "english"
                ? "english-first"
                : pdfData.optionDisplayOrder || "hindi-first",
        questions: renumberQuestions(
            questionsForExport.map((question) =>
                applyLanguageModeToQuestion(question, outputLanguageMode)
            )
        ),
    };
}
