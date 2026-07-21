import { createHash } from "crypto";
import { GoogleGenerativeAI, TaskType } from "@google/generative-ai";
import { prisma, PRISMA_SAFE_CONNECTION_LIMIT } from "@/lib/prisma";
import { getBookReaderExtractedPages } from "@/lib/book-reader-state";
import { computeStudentFeeSummary } from "@/lib/student-fees";
import { recordGeminiUsage } from "@/lib/gemini-usage";
import { GEMINI_EMBEDDING_MODEL, buildSourceId } from "@/lib/gemini-policy";
import { extractTopicSlidesFromDocument } from "@/lib/slide-topics";

export type MediaKnowledgeReferenceType =
  | "organization"
  | "member"
  | "student"
  | "academic"
  | "omr"
  | "book"
  | "document"
  | "media"
  | "schedule"
  | "whiteboard"
  | "asset";

export type MediaKnowledgeReference = {
  citationId?: string;
  type: MediaKnowledgeReferenceType;
  title: string;
  summary: string;
  sourceType?: string;
  sourceId?: string;
  score?: number;
  updatedAt?: string;
  metadata?: Record<string, unknown>;
};

export type KnowledgeIndexSummary = {
  totalIndexedItems: number;
  lastSyncedAt?: string;
  lastSourceUpdateAt?: string;
  embeddingsEnabled: boolean;
  sourceCounts: Record<string, number>;
};

export type MediaKnowledgeRetrievalResult = {
  references: MediaKnowledgeReference[];
  knowledgeContext: string;
  availableBookCount: number;
  availableDocumentCount: number;
  availableMemberCount: number;
  availableStudentCount: number;
  availableAcademicCount?: number;
  availableOmrCount?: number;
  availableGeneratedMediaCount: number;
  availableScheduleCount: number;
  availableWhiteboardCount: number;
  availableAssetCount?: number;
  totalIndexedItems: number;
  indexSummary: KnowledgeIndexSummary;
};

type KnowledgeSourceType =
  | "ORGANIZATION"
  | "MEMBER"
  | "STUDENT"
  | "ACADEMIC"
  | "OMR"
  | "BOOK"
  | "DOCUMENT"
  | "GENERATED_MEDIA"
  | "MEDIA_SCHEDULE"
  | "WHITEBOARD"
  | "ASSET";

type SourceChunk = {
  organizationId: string;
  userId?: string | null;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  chunkKey: string;
  title: string;
  summary: string;
  content: string;
  keywords: string[];
  metadata?: Record<string, unknown>;
  sourceUpdatedAt?: Date | null;
};

type IndexRow = {
  id: string;
  organizationId: string;
  userId?: string | null;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  chunkKey: string;
  title: string;
  summary?: string | null;
  content: string;
  keywords?: string[];
  metadata?: Record<string, unknown> | null;
  contentHash: string;
  embedding?: number[] | null;
  embeddingModel?: string | null;
  sourceUpdatedAt?: Date | null;
  updatedAt?: Date;
};

type RetrievalScoredRow = IndexRow & {
  score: number;
  lexicalScore: number;
  semanticScore: number;
};

type WhiteboardSnapshotUpsertInput = {
  organizationId?: string | null;
  userId: string;
  storageKey: string;
  documentId?: string | null;
  title?: string | null;
  documentTitle?: string | null;
  pageNumber?: number;
  numPages?: number | null;
  summary?: string | null;
  contentText?: string | null;
  snapshotMeta?: Record<string, unknown> | null;
};

type TimelineConversationEntry = {
  remark?: string | null;
  channel?: string | null;
  date?: Date | string | null;
  member?: {
    name?: string | null;
    designation?: string | null;
  } | null;
  student?: {
    name?: string | null;
    classLevel?: string | null;
    status?: string | null;
    location?: string | null;
  } | null;
};

const EMBEDDING_MODEL = GEMINI_EMBEDDING_MODEL;
// Bumped after switching the default embedding model (see gemini-policy.ts)
// so every existing row gets re-embedded under the working model instead of
// silently keeping stale null/incompatible vectors from the broken one.
const EMBEDDING_VERSION = 4;
const INDEX_SYNC_TTL_MS = 10 * 60 * 1000;
const INDEX_SOURCE_CHECK_INTERVAL_MS = 3 * 60 * 1000;
const LATEST_SOURCE_UPDATE_CACHE_TTL_MS = 2 * 60 * 1000;
const QUERY_CANDIDATE_LIMIT = 120;
const QUERY_REFERENCE_LIMIT = 8;
const SEMANTIC_SHORTLIST_LIMIT = 56;
const MAX_QUERY_KEYWORDS = 20;
const MAX_KEYWORDS_PER_CHUNK = 32;
const MAX_EMBED_BATCH_SIZE = 100;
const EMBEDDING_DISABLE_MS = 30 * 60 * 1000;
const BOOK_CHUNK_MAX = 1400;
const DOC_CHUNK_MAX = 1500;
const PROMPT_CONTEXT_LIMIT = 7_000;
const INDEX_SUMMARY_CACHE_TTL_MS = 60 * 1000;
const RETRIEVAL_CACHE_TTL_MS = 75 * 1000;
const QUERY_EMBED_CACHE_TTL_MS = 10 * 60 * 1000;
const KNOWLEDGE_INDEX_REFRESH_DEBOUNCE_MS = 20 * 1000;
const GENERIC_RETRIEVAL_TERMS = new Set([
  // English stopwords
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "show",
  "tell",
  "about",
  "what",
  "which",
  "where",
  "when",
  "why",
  "how",
  "find",
  "list",
  "give",
  "need",
  "please",
  "make",
  "create",
  "generate",
  "use",
  "get",
  "all",
  "our",
  "its",
  "are",
  "was",
  "has",
  "have",
  "had",
  "not",
  "can",
  "will",
  "just",
  "into",
  "than",
  "like",
  "also",
  "some",
  "each",
  "more",
  "any",
  "only",
  "new",
  "very",
  "good",
  "best",
  "top",
  "now",
  "here",
  "there",
  "they",
  "them",
  "then",
  "been",
  "both",
  "such",
  "over",
  "after",
  "back",
  "other",
  "time",
  "year",
  "day",
  "way",
  "look",
  // Generic entity words that aren't salient for retrieval
  "student",
  "students",
  "member",
  "members",
  "document",
  "documents",
  "book",
  "books",
  "pdf",
  "inside",
  "details",
  "image",
  "images",
  // Hinglish / Hindi stopwords & filler words
  "banao",
  "banaye",
  "banaiye",
  "banao",
  "kr",
  "karo",
  "dijiye",
  "de",
  "lo",
  "le",
  "chahiye",
  "wala",
  "waali",
  "wale",
  "aur",
  "mein",
  "mai",
  "hai",
  "hain",
  "tha",
  "thi",
  "the",
  "se",
  "ko",
  "ka",
  "ki",
  "ke",
  "jo",
  "toh",
  "yeh",
  "ye",
  "vo",
  "voh",
  "woh",
  "iska",
  "uska",
  "inke",
  "unke",
  "sab",
  "kuch",
  "bahut",
  "accha",
  "thoda",
  "upar",
  "neeche",
  "sath",
  "saath",
  "mil",
  "ya",
  "par",
  "pr",
  "bhi",
  "bas",
  "ab",
  "ek",
  "do",
  "hoga",
  "hogi",
  "kya",
  "kyun",
  "kyunki",
  "agar",
  "lekin",
  "phir",
  "aur",
  "matlab",
  "samajh",
  "dekh",
  "dekho",
  "jaise",
  "waisa",
  "itna",
  "jitna",
  "bohot",
  "bilkul",
  "zaroor",
  "jarur",
  "please",
  "kindly",
  "bata",
  "batao",
  "nikalo",
  "dena",
  "lena",
  "raho",
  "rahega",
]);

const prismaAny = prisma as any;
let embeddingDisabledUntil = 0;
let lastEmbeddingFailureReason = "";
const indexSummaryCache = new Map<
  string,
  { checkedAt: number; summary: KnowledgeIndexSummary }
>();
const retrievalCache = new Map<
  string,
  { expiresAt: number; value: MediaKnowledgeRetrievalResult }
>();
const queryEmbeddingCache = new Map<
  string,
  { expiresAt: number; embedding: number[] | null }
>();
const latestSourceUpdateCache = new Map<
  string,
  { checkedAt: number; value: Date | null }
>();
const pendingKnowledgeSyncs = new Map<string, Promise<KnowledgeIndexSummary>>();
const scheduledKnowledgeSyncs = new Map<
  string,
  {
    timer: ReturnType<typeof setTimeout>;
    promise: Promise<KnowledgeIndexSummary>;
    resolve: (summary: KnowledgeIndexSummary) => void;
    reject: (error: unknown) => void;
  }
>();

function sanitizeRagText(value: unknown, maxLength = 240): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function sanitizeLongText(value: unknown, maxLength = 8_000): string {
  return String(value || "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

async function runKnowledgeDbReads<T extends readonly unknown[]>(factories: {
  [K in keyof T]: () => Promise<T[K]>;
}): Promise<T> {
  if (PRISMA_SAFE_CONNECTION_LIMIT > 6) {
    const results = await Promise.all(factories.map((factory) => factory()));
    return results as unknown as T;
  }

  const results: unknown[] = [];
  for (const factory of factories as ReadonlyArray<() => Promise<unknown>>) {
    results.push(await factory());
  }
  return results as unknown as T;
}

function isEmbeddingRuntimeDisabled() {
  return embeddingDisabledUntil > Date.now();
}

function getEmbeddingRuntimeReason() {
  return isEmbeddingRuntimeDisabled() ? lastEmbeddingFailureReason : "";
}

function isEmbeddingSupportError(error: unknown) {
  const status =
    typeof error === "object" && error !== null
      ? Number((error as { status?: unknown }).status || 0)
      : 0;
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error || "").toLowerCase();
  return (
    status === 404 ||
    message.includes("not supported for embedcontent") ||
    (message.includes("model") && message.includes("not found")) ||
    message.includes("batchembedcontents")
  );
}

function disableEmbeddingsTemporarily(reason: string) {
  embeddingDisabledUntil = Date.now() + EMBEDDING_DISABLE_MS;
  lastEmbeddingFailureReason = reason;
}

function clearEmbeddingDisable() {
  embeddingDisabledUntil = 0;
  lastEmbeddingFailureReason = "";
}

function embeddingsConfiguredAndAvailable() {
  return Boolean(process.env.GEMINI_API_KEY) && !isEmbeddingRuntimeDisabled();
}

function splitIntoChunks(
  text: string,
  maxLength: number,
  overlap = 120,
): string[] {
  const normalized = sanitizeLongText(text, 30_000);
  if (!normalized) return [];
  if (normalized.length <= maxLength) return [normalized];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    if (!current.trim()) return;
    chunks.push(current.trim());
    current = "";
  };

  for (const paragraph of paragraphs) {
    if (!current) {
      current = paragraph;
      continue;
    }

    const candidate = `${current}\n\n${paragraph}`.trim();
    if (candidate.length <= maxLength) {
      current = candidate;
      continue;
    }

    flush();
    const carry = chunks[chunks.length - 1]?.slice(-overlap).trim();
    current = carry ? `${carry}\n\n${paragraph}`.trim() : paragraph;
    if (current.length > maxLength) {
      const inlineParts =
        paragraph.match(
          new RegExp(`.{1,${Math.max(320, maxLength - overlap)}}`, "g"),
        ) || [];
      current = "";
      for (const part of inlineParts) {
        if (!current) {
          current = part;
          continue;
        }
        const inlineCandidate = `${current} ${part}`.trim();
        if (inlineCandidate.length <= maxLength) {
          current = inlineCandidate;
          continue;
        }
        flush();
        current = part;
      }
    }
  }

  flush();
  return chunks.filter(Boolean);
}

function extractPromptKeywords(prompt: string): string[] {
  const raw = String(prompt || "")
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && token.length <= 32);

  return Array.from(new Set(raw)).slice(0, MAX_QUERY_KEYWORDS);
}

function extractPromptPhrases(prompt: string): string[] {
  const quotedMatches =
    String(prompt || "")
      .toLowerCase()
      .match(/["'`“”‘’]([^"'`“”‘’]{3,72})["'`“”‘’]/g) || [];
  const quotedPhrases = quotedMatches
    .map((value) =>
      value
        .replace(/["'`“”‘’]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  const salientTerms = extractPromptKeywords(prompt).filter(
    (token) => !GENERIC_RETRIEVAL_TERMS.has(token) && token.length >= 3,
  );
  const phraseCandidates = [
    ...quotedPhrases,
    salientTerms.slice(0, 2).join(" "),
    salientTerms.slice(0, 3).join(" "),
  ]
    .map((value) => value.trim())
    .filter((value) => value.length >= 4);

  return Array.from(new Set(phraseCandidates)).slice(0, 6);
}

function extractSalientPromptTerms(prompt: string, keywords: string[]) {
  const meaningful = keywords.filter(
    (token) => !GENERIC_RETRIEVAL_TERMS.has(token) && token.length >= 3,
  );
  if (meaningful.length) return meaningful.slice(0, 8);
  return extractPromptKeywords(prompt)
    .filter((token) => token.length >= 3)
    .slice(0, 8);
}

function buildMetadataSearchText(
  metadata: Record<string, unknown> | null | undefined,
) {
  if (!metadata || typeof metadata !== "object") return "";
  return JSON.stringify(metadata).toLowerCase();
}

function buildKeywordSet(...values: Array<string | undefined | null>) {
  const bag = values
    .flatMap((value) => extractPromptKeywords(String(value || "")))
    .filter(Boolean);
  return Array.from(new Set(bag)).slice(0, MAX_KEYWORDS_PER_CHUNK);
}

function hashContent(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function getRetrievalCacheKey(
  organizationId: string,
  prompt: string,
  limit: number,
) {
  return `${organizationId}::${limit}::${String(prompt || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()}`;
}

function invalidateRetrievalCacheForOrganization(organizationId: string) {
  for (const key of Array.from(retrievalCache.keys())) {
    if (key.startsWith(`${organizationId}::`)) {
      retrievalCache.delete(key);
    }
  }
}

export function invalidateKnowledgeIndexCachesForOrganization(
  organizationId: string,
) {
  if (!organizationId) return;
  indexSummaryCache.delete(organizationId);
  latestSourceUpdateCache.delete(organizationId);
  invalidateRetrievalCacheForOrganization(organizationId);
}

export function getKnowledgeIndexRuntimeMetrics() {
  return {
    caches: {
      indexSummaryOrgs: indexSummaryCache.size,
      retrievalEntries: retrievalCache.size,
      queryEmbeddings: queryEmbeddingCache.size,
      latestSourceUpdateOrgs: latestSourceUpdateCache.size,
    },
    pendingSyncs: pendingKnowledgeSyncs.size,
    embeddings: {
      configured: Boolean(process.env.GEMINI_API_KEY),
      enabled: embeddingsConfiguredAndAvailable(),
      disabledUntil: embeddingDisabledUntil
        ? new Date(embeddingDisabledUntil).toISOString()
        : null,
      disabledReason: getEmbeddingRuntimeReason() || null,
      model: EMBEDDING_MODEL,
      version: EMBEDDING_VERSION,
    },
    tuning: {
      indexSyncTtlMs: INDEX_SYNC_TTL_MS,
      sourceCheckIntervalMs: INDEX_SOURCE_CHECK_INTERVAL_MS,
      latestSourceUpdateCacheTtlMs: LATEST_SOURCE_UPDATE_CACHE_TTL_MS,
      retrievalCacheTtlMs: RETRIEVAL_CACHE_TTL_MS,
      queryEmbeddingCacheTtlMs: QUERY_EMBED_CACHE_TTL_MS,
      queryCandidateLimit: QUERY_CANDIDATE_LIMIT,
      queryReferenceLimit: QUERY_REFERENCE_LIMIT,
      semanticShortlistLimit: SEMANTIC_SHORTLIST_LIMIT,
    },
  };
}

function cosineSimilarity(left: number[], right: number[]) {
  if (!left.length || !right.length || left.length !== right.length) return 0;
  let dot = 0;
  let leftMag = 0;
  let rightMag = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftMag += left[index] * left[index];
    rightMag += right[index] * right[index];
  }
  if (!leftMag || !rightMag) return 0;
  return dot / (Math.sqrt(leftMag) * Math.sqrt(rightMag));
}

function isPromotionalCreativePrompt(prompt: string): boolean {
  const normalized = String(prompt || "").toLowerCase();
  return [
    "admission",
    "addmission",
    "poster",
    "posters",
    "campaign",
    "promo",
    "promotion",
    "promotions",
    "marketing",
    "instagram",
    "social media",
    "facebook",
    "whatsapp post",
    "banner",
    "banners",
    "flyer",
    "flyers",
    "brochure",
    "thumbnail",
    "thumbnails",
    "advert",
    "advertisement",
    "branding",
    "reel",
    "reels",
    "folder cover",
    "folder image",
    "cover image",
    "cover photo",
    "profile picture",
    "profile photo",
    "post banao",
    "post banana",
    "post design",
    "creative banao",
    "design banao",
    "image banao",
    "image generate",
    "generate image",
    "generate poster",
    "prachar",
    "abhiyan",
    "vishyapan",
    "announcement",
    "announce",
    "invite",
    "invitation",
    "event poster",
    "event banner",
  ].some((term) => normalized.includes(term));
}

function classifyIntent(prompt: string) {
  const normalized = String(prompt || "").toLowerCase();
  return {
    promotional: isPromotionalCreativePrompt(prompt),
    academic:
      /\b(class|chapter|biology|physics|chemistry|math|mathematics|ganit|algebra|geometry|agriculture|question|syllabus|notes|note|exam|folder|subject|document|pdf|book|library|content|inside|lesson|topic|topics|concept|revision|padhna|paath|vigyaan|vigyan|learn|learning|study|studies|ncert|cbse|icse|jee|neet|board|curriculum|course|lecture|video lecture|formula|theorem|definition)\b/.test(
        normalized,
      ),
    people:
      /\b(student|students|vidyarthi|chhatra|lead|parent|guardian|father|mother|teacher|shikshak|member|staff|team|audience|batch|batches|course|enquiry|inquiry|enrollment|enroll|admission|conversation|timeline|remark|followup|follow-up|faculty|counsellor|counselor|phone|mobile|email|aadhaar|id proof|fees|fee|pending|pending fees|photo|photos|portrait|profile|naam|name|roll|roster|list of|kitne|kaun)\b/.test(
        normalized,
      ),
    planning:
      /\b(schedule|calendar|planner|timeline|campaign plan|content plan|posting|aagami|upcoming|yojana|plan|planning|week|month|post kab|kab post|when to post)\b/.test(
        normalized,
      ),
    whiteboard:
      /\b(board|whiteboard|annotat|diagram|session board|slide board|canvas|drawing|sketch)\b/.test(
        normalized,
      ),
    assets:
      /\b(upload|uploaded|asset|assets|file|files|video|videos|photo|photos|image|images|audio|recording|media|document|documents|pdf|compressed|compression)\b/.test(
        normalized,
      ),
  };
}

function sourceTypeToReferenceType(
  sourceType: KnowledgeSourceType,
): MediaKnowledgeReferenceType {
  switch (sourceType) {
    case "ORGANIZATION":
      return "organization";
    case "MEMBER":
      return "member";
    case "STUDENT":
      return "student";
    case "ACADEMIC":
      return "academic";
    case "OMR":
      return "omr";
    case "BOOK":
      return "book";
    case "DOCUMENT":
      return "document";
    case "GENERATED_MEDIA":
      return "media";
    case "MEDIA_SCHEDULE":
      return "schedule";
    case "WHITEBOARD":
      return "whiteboard";
    case "ASSET":
      return "asset";
  }
}

function buildPromptContext(
  references: MediaKnowledgeReference[],
  prompt: string,
) {
  const promotional = isPromotionalCreativePrompt(prompt);
  // More references and longer summaries → richer context for the model
  const selected = references.slice(0, promotional ? 6 : 8);
  const labelMap: Record<MediaKnowledgeReferenceType, string> = {
    organization: "Institute",
    member: "Staff member",
    student: "Student",
    academic: "Academic record",
    omr: "OMR result",
    book: "Library book",
    document: "Document",
    media: "Prior creative",
    schedule: "Content schedule",
    whiteboard: "Whiteboard",
    asset: "Uploaded file",
  };
  return sanitizeLongText(
    selected
      .map((reference, index) => {
        const citationId = reference.citationId || buildSourceId(index);
        const summaryLimit = promotional ? 320 : 480;
        return `[${citationId}] ${labelMap[reference.type]} · ${reference.title}: ${sanitizeRagText(reference.summary, summaryLimit)}`;
      })
      .join("\n"),
    PROMPT_CONTEXT_LIMIT,
  );
}

function buildStudentReferenceSummary(
  metadata: Record<string, unknown> | null | undefined,
  fallbackSummary: string,
) {
  if (!metadata) {
    return sanitizeRagText(fallbackSummary, 220);
  }

  const galleryImageCount = Array.isArray(metadata.galleryImageUrls)
    ? metadata.galleryImageUrls.filter(
        (item) => typeof item === "string" && item.trim(),
      ).length
    : 0;

  return sanitizeRagText(
    [
      typeof metadata.studentCode === "string" && metadata.studentCode
        ? `ID ${metadata.studentCode}`
        : "",
      typeof metadata.guardianName === "string" && metadata.guardianName
        ? `Guardian ${metadata.guardianName}`
        : "",
      typeof metadata.phone === "string" && metadata.phone
        ? `Phone ${metadata.phone}`
        : "",
      typeof metadata.parentPhone === "string" && metadata.parentPhone
        ? `Parent ${metadata.parentPhone}`
        : "",
      typeof metadata.email === "string" && metadata.email
        ? `Email ${metadata.email}`
        : "",
      typeof metadata.classLevel === "string" && metadata.classLevel
        ? `Class ${metadata.classLevel}`
        : "",
      typeof metadata.courseEnrolled === "string" && metadata.courseEnrolled
        ? `Course ${metadata.courseEnrolled}`
        : "",
      typeof metadata.batchId === "string" && metadata.batchId
        ? `Batch ${metadata.batchId}`
        : "",
      typeof metadata.totalFees === "number"
        ? `Fees INR ${metadata.totalFees}`
        : "",
      typeof metadata.pendingFees === "number" && metadata.pendingFees > 0
        ? `Pending INR ${metadata.pendingFees}`
        : "",
      typeof metadata.status === "string" && metadata.status
        ? `Status ${metadata.status}`
        : "",
      typeof metadata.location === "string" && metadata.location
        ? metadata.location
        : "",
      typeof metadata.gender === "string" && metadata.gender
        ? metadata.gender
        : "",
      typeof metadata.admissionDate === "string" && metadata.admissionDate
        ? `Admitted ${metadata.admissionDate.slice(0, 10)}`
        : "",
      typeof metadata.photoUrl === "string" && metadata.photoUrl
        ? "Photo available"
        : "",
      galleryImageCount ? `${galleryImageCount} gallery image(s)` : "",
      fallbackSummary,
    ]
      .filter(Boolean)
      .join(" · "),
    400,
  );
}

function buildReferenceSummary(row: IndexRow, prompt: string) {
  if (row.sourceType === "STUDENT") {
    const metadata =
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : null;
    return buildStudentReferenceSummary(metadata, row.summary || row.content);
  }

  const maxLength = isPromotionalCreativePrompt(prompt) ? 360 : 700;
  const content = sanitizeLongText(row.content, 6_000);
  const summary = sanitizeRagText(row.summary, 240);
  if (!content) return summary;

  const terms = extractPromptKeywords(prompt)
    .filter((term) => term.length >= 3)
    .slice(0, 8);
  const normalizedContent = content.toLowerCase();
  const matchAt = terms.reduce((best, term) => {
    const index = normalizedContent.indexOf(term.toLowerCase());
    if (index < 0) return best;
    return best < 0 ? index : Math.min(best, index);
  }, -1);
  const excerptStart = matchAt >= 0 ? Math.max(0, matchAt - 180) : 0;
  const passage = sanitizeRagText(
    content.slice(excerptStart, excerptStart + maxLength),
    maxLength,
  );
  if (!summary || passage.toLowerCase().startsWith(summary.toLowerCase()))
    return passage;
  return sanitizeRagText(`${summary} — ${passage}`, maxLength);
}

function formatConversationChannel(value: unknown) {
  const normalized = sanitizeRagText(value, 32).toLowerCase();
  switch (normalized) {
    case "in_person":
      return "In person";
    case "phone":
      return "Phone";
    case "email":
      return "Email";
    case "whatsapp":
      return "WhatsApp";
    case "other":
      return "Other";
    default:
      return normalized ? normalized.replace(/_/g, " ") : "Conversation";
  }
}

function formatConversationDate(value: Date | string | null | undefined) {
  const parsed = value instanceof Date ? value : value ? new Date(value) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function buildTimelineSummary(
  entries: TimelineConversationEntry[],
  perspective: "student" | "member",
) {
  return entries
    .slice(0, 4)
    .map((entry) => {
      const date = formatConversationDate(entry.date);
      const channel = formatConversationChannel(entry.channel);
      const counterpart =
        perspective === "student"
          ? sanitizeRagText(entry.member?.name || entry.member?.designation, 48)
          : sanitizeRagText(entry.student?.name, 48);
      return sanitizeRagText(
        [date, channel, counterpart, sanitizeRagText(entry.remark, 100)]
          .filter(Boolean)
          .join(" · "),
        140,
      );
    })
    .filter(Boolean)
    .join(" | ");
}

function buildTimelineChunkContent(
  entries: TimelineConversationEntry[],
  perspective: "student" | "member",
) {
  return sanitizeLongText(
    entries
      .map((entry) => {
        const date = formatConversationDate(entry.date);
        const channel = formatConversationChannel(entry.channel);
        const counterpart =
          perspective === "student"
            ? sanitizeRagText(
                entry.member?.name ||
                  entry.member?.designation ||
                  "Staff follow-up",
                80,
              )
            : sanitizeRagText(
                [
                  entry.student?.name || "Student",
                  entry.student?.classLevel
                    ? `Class ${entry.student.classLevel}`
                    : "",
                  entry.student?.status || "",
                ]
                  .filter(Boolean)
                  .join(" · "),
                100,
              );
        return [date, channel, counterpart, sanitizeRagText(entry.remark, 280)]
          .filter(Boolean)
          .join(" · ");
      })
      .filter(Boolean)
      .join("\n"),
    2_400,
  );
}

function buildConversationTimelineChunks(options: {
  organizationId: string;
  sourceType: "STUDENT" | "MEMBER";
  sourceId: string;
  userId?: string | null;
  title: string;
  entries: TimelineConversationEntry[];
  sourceUpdatedAt?: Date | null;
  keywords: string[];
  perspective: "student" | "member";
}) {
  const groups: SourceChunk[] = [];
  for (let index = 0; index < options.entries.length; index += 4) {
    const slice = options.entries.slice(index, index + 4);
    if (!slice.length) continue;
    groups.push({
      organizationId: options.organizationId,
      userId: options.userId || null,
      sourceType: options.sourceType,
      sourceId: options.sourceId,
      chunkKey: `timeline_${Math.floor(index / 4) + 1}`,
      title: options.title,
      summary: sanitizeRagText(
        `${options.perspective === "student" ? "Conversation timeline" : "Student interaction timeline"} · ${buildTimelineSummary(slice, options.perspective)}`,
        220,
      ),
      content: buildTimelineChunkContent(slice, options.perspective),
      keywords: buildKeywordSet(
        options.keywords.join(" "),
        ...slice.map((entry) =>
          [
            entry.remark,
            entry.member?.name,
            entry.member?.designation,
            entry.student?.name,
            entry.student?.classLevel,
            entry.student?.status,
          ]
            .filter(Boolean)
            .join(" "),
        ),
      ),
      metadata: {
        timeline: true,
        perspective: options.perspective,
        entries: slice.length,
      },
      sourceUpdatedAt: options.sourceUpdatedAt || null,
    });
  }
  return groups;
}

function extractPdfQuestionLines(jsonData: unknown): string[] {
  if (!jsonData || typeof jsonData !== "object" || Array.isArray(jsonData))
    return [];
  const payload = jsonData as Record<string, unknown>;
  const questions = Array.isArray(payload.questions) ? payload.questions : [];

  return questions.flatMap((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const question = item as Record<string, unknown>;
    const questionNumber = sanitizeRagText(question.number ?? index + 1, 12);
    const questionText = sanitizeRagText(
      [question.questionHindi, question.questionEnglish]
        .filter(Boolean)
        .join(" / "),
      320,
    );
    const options = Array.isArray(question.options)
      ? question.options
          .map((option) => {
            if (!option || typeof option !== "object" || Array.isArray(option))
              return "";
            const payloadOption = option as Record<string, unknown>;
            return sanitizeRagText(
              [payloadOption.hindi, payloadOption.english]
                .filter(Boolean)
                .join(" / "),
              120,
            );
          })
          .filter(Boolean)
      : [];

    const correctAnswer = sanitizeRagText(
      question.answer ?? question.correctAnswer,
      80,
    );
    return [
      [
        `Q${questionNumber}`,
        questionText,
        options.length ? `Options: ${options.join(" | ")}` : "",
        correctAnswer ? `Answer: ${correctAnswer}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    ];
  });
}

function extractDocumentTopicLines(jsonData: unknown): string[] {
  return extractTopicSlidesFromDocument(jsonData).map(
    (
      slide: {
        number: string;
        title: string;
        summary: string;
        bulletPoints: string[];
        noteLines: string[];
        visualHint?: string;
        sourcePageLabel?: string;
      },
      index: number,
    ) =>
      [
        `Topic ${slide.number || index + 1}`,
        slide.title,
        slide.summary ? `Summary: ${slide.summary}` : "",
        slide.bulletPoints.length
          ? `Points: ${slide.bulletPoints.join(" | ")}`
          : "",
        slide.noteLines.length ? `Notes: ${slide.noteLines.join(" | ")}` : "",
        slide.visualHint ? `Visual: ${slide.visualHint}` : "",
        slide.sourcePageLabel ? `Pages: ${slide.sourcePageLabel}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
  );
}

function buildDocumentChunks(
  document: {
    id: string;
    title: string;
    subject?: string | null;
    date?: string | null;
    jsonData: unknown;
    updatedAt: Date;
    userId?: string | null;
  },
  organizationId: string,
): SourceChunk[] {
  const lines = [
    ...extractDocumentTopicLines(document.jsonData),
    ...extractPdfQuestionLines(document.jsonData),
  ];
  const grouped: string[] = [];

  for (let index = 0; index < lines.length; index += 6) {
    grouped.push(lines.slice(index, index + 6).join("\n"));
  }

  const baseChunks = grouped.length
    ? grouped
    : splitIntoChunks(
        sanitizeLongText(JSON.stringify(document.jsonData || {}), 6_000),
        DOC_CHUNK_MAX,
      );

  return baseChunks.map((content, index) => ({
    organizationId,
    userId: document.userId,
    sourceType: "DOCUMENT",
    sourceId: document.id,
    chunkKey: `chunk_${index + 1}`,
    title: document.title,
    summary: sanitizeRagText(
      [
        document.subject ? `Subject ${document.subject}` : "",
        document.date ? `Date ${document.date}` : "",
        sanitizeRagText(content, 220),
      ]
        .filter(Boolean)
        .join(" · "),
      260,
    ),
    content,
    keywords: buildKeywordSet(document.title, document.subject, content),
    metadata: {
      subject: document.subject || null,
      date: document.date || null,
      chunkIndex: index + 1,
    },
    sourceUpdatedAt: document.updatedAt,
  }));
}

function buildBookChunks(
  book: {
    id: string;
    title: string;
    description?: string | null;
    category?: string | null;
    classLevel?: string | null;
    extractedText?: string | null;
    readerState?: unknown;
    updatedAt: Date;
  },
  organizationId: string,
): SourceChunk[] {
  const extractedPages = getBookReaderExtractedPages(book.readerState).filter(
    (page) => String(page.text || "").trim(),
  );
  const pageChunks = extractedPages.flatMap((page) => {
    const pageText = sanitizeLongText(page.text, 14_000);
    if (!pageText) return [];

    return splitIntoChunks(pageText, BOOK_CHUNK_MAX, 90).map(
      (content, index) => ({
        organizationId,
        sourceType: "BOOK" as const,
        sourceId: book.id,
        chunkKey: `page_${page.pageNumber}_${index + 1}`,
        title: `${book.title} · Page ${page.pageNumber}`,
        summary: sanitizeRagText(
          [
            `Page ${page.pageNumber}`,
            page.questionCount ? `${page.questionCount} question(s)` : "",
            sanitizeRagText(content, 190),
          ]
            .filter(Boolean)
            .join(" · "),
          260,
        ),
        content,
        keywords: buildKeywordSet(
          book.title,
          book.description,
          book.category,
          book.classLevel,
          page.preview,
          content,
        ),
        metadata: {
          category: book.category || null,
          classLevel: book.classLevel || null,
          pageNumber: page.pageNumber,
          questionCount: page.questionCount,
          extractionStatus: page.status,
          chunkIndex: index + 1,
        },
        sourceUpdatedAt: book.updatedAt,
      }),
    );
  });

  const overviewText = sanitizeLongText(
    [book.description, pageChunks.length ? "" : book.extractedText]
      .filter(Boolean)
      .join("\n\n"),
    12_000,
  );
  const overviewChunks = splitIntoChunks(
    overviewText || `${book.title}. ${book.description || ""}`,
    BOOK_CHUNK_MAX,
  );

  const chunks = overviewChunks.map((content, index) => ({
    organizationId,
    sourceType: "BOOK" as const,
    sourceId: book.id,
    chunkKey: `overview_${index + 1}`,
    title: book.title,
    summary: sanitizeRagText(
      [
        book.classLevel ? `Class ${book.classLevel}` : "",
        book.category ? `Category ${book.category}` : "",
        sanitizeRagText(content, 210),
      ]
        .filter(Boolean)
        .join(" · "),
      260,
    ),
    content,
    keywords: buildKeywordSet(
      book.title,
      book.description,
      book.category,
      book.classLevel,
      content,
    ),
    metadata: {
      category: book.category || null,
      classLevel: book.classLevel || null,
      chunkIndex: index + 1,
      section: "overview",
    },
    sourceUpdatedAt: book.updatedAt,
  }));

  return [...pageChunks, ...chunks];
}

function normalizeStoryboard(storyboard: unknown) {
  if (!Array.isArray(storyboard)) return "";
  return storyboard
    .map((item) => sanitizeRagText(item, 120))
    .filter(Boolean)
    .join(" | ");
}

function summarizeKnowledgeReferences(value: unknown) {
  if (!Array.isArray(value)) return "";
  return value
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return "";
      const reference = item as Record<string, unknown>;
      return sanitizeRagText(
        [reference.type, reference.title, reference.summary]
          .filter(Boolean)
          .join(" · "),
        160,
      );
    })
    .filter(Boolean)
    .slice(0, 5)
    .join(" | ");
}

function buildOrganizationChunk(organization: {
  id: string;
  name: string;
  logo?: string | null;
  orgType?: string | null;
  tagline?: string | null;
  description?: string | null;
  location?: string | null;
  city?: string | null;
  website?: string | null;
  websiteDomain?: string | null;
  websiteDomainStatus?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  primaryContactName?: string | null;
  audienceSummary?: string | null;
  boards: string[];
  classLevels: string[];
  subjects: string[];
  languages: string[];
  documentTypes: string[];
  workflowNeeds?: string | null;
  creativeNeeds?: string | null;
  aiGoals?: string | null;
  brandTone?: string | null;
  notesForAI?: string | null;
  allowedTools: string[];
  onboardingDone: boolean;
  createdAt: Date;
  updatedAt: Date;
}): SourceChunk {
  const content = sanitizeLongText(
    [
      organization.name,
      organization.orgType ? `Type: ${organization.orgType}` : "",
      organization.tagline ? `Tagline: ${organization.tagline}` : "",
      organization.description
        ? `Description: ${organization.description}`
        : "",
      organization.location ? `Location: ${organization.location}` : "",
      organization.city && organization.city !== organization.location
        ? `City: ${organization.city}`
        : "",
      organization.website ? `Website: ${organization.website}` : "",
      organization.websiteDomain
        ? `Requested website domain: ${organization.websiteDomain}`
        : "",
      organization.websiteDomainStatus
        ? `Website domain status: ${organization.websiteDomainStatus}`
        : "",
      organization.contactEmail
        ? `Contact email: ${organization.contactEmail}`
        : "",
      organization.contactPhone
        ? `Contact phone: ${organization.contactPhone}`
        : "",
      organization.primaryContactName
        ? `Primary contact: ${organization.primaryContactName}`
        : "",
      organization.logo ? `Official logo: ${organization.logo}` : "",
      organization.audienceSummary
        ? `Audience: ${organization.audienceSummary}`
        : "",
      organization.boards.length
        ? `Boards: ${organization.boards.join(", ")}`
        : "",
      organization.classLevels.length
        ? `Classes: ${organization.classLevels.join(", ")}`
        : "",
      organization.subjects.length
        ? `Subjects: ${organization.subjects.join(", ")}`
        : "",
      organization.languages.length
        ? `Languages: ${organization.languages.join(", ")}`
        : "",
      organization.documentTypes.length
        ? `Document types: ${organization.documentTypes.join(", ")}`
        : "",
      organization.workflowNeeds
        ? `Workflow needs: ${organization.workflowNeeds}`
        : "",
      organization.creativeNeeds
        ? `Creative needs: ${organization.creativeNeeds}`
        : "",
      organization.aiGoals ? `AI goals: ${organization.aiGoals}` : "",
      organization.brandTone ? `Brand tone: ${organization.brandTone}` : "",
      organization.notesForAI ? `Notes for AI: ${organization.notesForAI}` : "",
      organization.allowedTools.length
        ? `Enabled institute tools: ${organization.allowedTools.join(", ")}`
        : "",
      `Onboarding completed: ${organization.onboardingDone ? "yes" : "no"}`,
      `Workspace created: ${organization.createdAt.toISOString()}`,
    ]
      .filter(Boolean)
      .join("\n"),
    6_000,
  );

  return {
    organizationId: organization.id,
    sourceType: "ORGANIZATION",
    sourceId: organization.id,
    chunkKey: "base",
    title: organization.name,
    summary: sanitizeRagText(
      [
        organization.orgType || "",
        organization.location || "",
        organization.audienceSummary || "",
        organization.tagline || "",
        organization.brandTone ? `Tone: ${organization.brandTone}` : "",
        organization.classLevels.length
          ? `Classes: ${organization.classLevels.join(", ")}`
          : "",
        organization.subjects.length
          ? `Subjects: ${organization.subjects.slice(0, 6).join(", ")}`
          : "",
        organization.website || "",
        organization.contactPhone ? `Contact ${organization.contactPhone}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      480,
    ),
    content,
    keywords: buildKeywordSet(
      organization.name,
      organization.orgType,
      organization.location,
      organization.audienceSummary,
      organization.subjects.join(" "),
      organization.classLevels.join(" "),
      organization.website,
      organization.contactEmail,
      organization.contactPhone,
      organization.primaryContactName,
    ),
    metadata: {
      boards: organization.boards,
      classLevels: organization.classLevels,
      subjects: organization.subjects,
      languages: organization.languages,
      logoUrl: organization.logo || null,
      website: organization.website || null,
      websiteDomain: organization.websiteDomain || null,
      websiteDomainStatus: organization.websiteDomainStatus || null,
      contactEmail: organization.contactEmail || null,
      contactPhone: organization.contactPhone || null,
      primaryContactName: organization.primaryContactName || null,
      orgType: organization.orgType || null,
      tagline: organization.tagline || null,
      description: organization.description || null,
      location: organization.location || organization.city || null,
      audienceSummary: organization.audienceSummary || null,
      workflowNeeds: organization.workflowNeeds || null,
      creativeNeeds: organization.creativeNeeds || null,
      aiGoals: organization.aiGoals || null,
      brandTone: organization.brandTone || null,
      notesForAI: organization.notesForAI || null,
      documentTypes: organization.documentTypes,
      allowedTools: organization.allowedTools,
    },
    sourceUpdatedAt: organization.updatedAt,
  };
}

export async function loadSourceChunksForOrganization(
  organizationId: string,
  excludedSources?: string[],
): Promise<SourceChunk[]> {
  const excluded = new Set<string>(excludedSources || []);
  const [
    organization,
    members,
    students,
    books,
    documents,
    generatedMedia,
    scheduleItems,
    whiteboardSnapshots,
    storedAssets,
    operationsRecords,
    academicClasses,
    academicBatches,
    omrTests,
  ] = await runKnowledgeDbReads([
    () =>
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          logo: true,
          orgType: true,
          tagline: true,
          description: true,
          location: true,
          city: true,
          website: true,
          websiteDomain: true,
          websiteDomainStatus: true,
          contactEmail: true,
          contactPhone: true,
          primaryContactName: true,
          audienceSummary: true,
          boards: true,
          classLevels: true,
          subjects: true,
          languages: true,
          documentTypes: true,
          workflowNeeds: true,
          creativeNeeds: true,
          aiGoals: true,
          brandTone: true,
          notesForAI: true,
          allowedTools: true,
          onboardingDone: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    () =>
      prisma.user.findMany({
        where: { organizationId },
        select: {
          id: true,
          name: true,
          email: true,
          designation: true,
          image: true,
          staffRole: true,
          bio: true,
          location: true,
          role: true,
          allowedTools: true,
          salaryMonthly: true,
          dateOfJoining: true,
          onboardingDone: true,
          createdAt: true,
          updatedAt: true,
          studentConversations: {
            take: 12,
            orderBy: { date: "desc" },
            select: {
              remark: true,
              channel: true,
              date: true,
              student: {
                select: {
                  name: true,
                  classLevel: true,
                  status: true,
                  location: true,
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.student.findMany({
        where: { organizationId },
        select: {
          id: true,
          studentCode: true,
          name: true,
          guardianName: true,
          dateOfBirth: true,
          gender: true,
          phone: true,
          parentPhone: true,
          email: true,
          addressLine: true,
          pinCode: true,
          aadhaarOrIdNumber: true,
          idProofUrl: true,
          photoUrl: true,
          galleryImageUrls: true,
          admissionDate: true,
          courseEnrolled: true,
          batchId: true,
          academicClassId: true,
          academicBatchId: true,
          academicClass: { select: { name: true, code: true, status: true } },
          academicBatch: { select: { name: true, code: true, status: true } },
          totalFees: true,
          status: true,
          leadConfidence: true,
          tags: true,
          location: true,
          classLevel: true,
          assignedToId: true,
          assignedUser: { select: { name: true, designation: true } },
          createdAt: true,
          updatedAt: true,
          conversations: {
            take: 12,
            orderBy: { date: "desc" },
            select: {
              remark: true,
              channel: true,
              date: true,
              member: {
                select: {
                  name: true,
                  designation: true,
                },
              },
            },
          },
          feeAudits: {
            take: 12,
            orderBy: { effectiveDate: "desc" },
            select: {
              type: true,
              amount: true,
              note: true,
              effectiveDate: true,
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.book.findMany({
        where: { organizationId },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          classLevel: true,
          extractedText: true,
          readerState: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.pdfDocument.findMany({
        where: { organizationId },
        select: {
          id: true,
          title: true,
          subject: true,
          date: true,
          jsonData: true,
          updatedAt: true,
          userId: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.generatedMedia.findMany({
        where: { organizationId },
        select: {
          id: true,
          prompt: true,
          effectivePrompt: true,
          mode: true,
          type: true,
          assetUrl: true,
          note: true,
          organizationName: true,
          organizationSummary: true,
          knowledgeReferences: true,
          storyboard: true,
          updatedAt: true,
          userId: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 120,
      }),
    () =>
      prisma.mediaScheduleItem.findMany({
        where: { organizationId },
        select: {
          id: true,
          title: true,
          description: true,
          platform: true,
          status: true,
          scheduledFor: true,
          timezone: true,
          updatedAt: true,
          userId: true,
          generatedMedia: {
            select: {
              prompt: true,
              type: true,
              mode: true,
            },
          },
        },
        orderBy: { scheduledFor: "asc" },
        take: 160,
      }),
    () =>
      prismaAny.whiteboardSnapshot?.findMany
        ? prismaAny.whiteboardSnapshot.findMany({
            where: { organizationId },
            orderBy: { updatedAt: "desc" },
            take: 160,
          })
        : Promise.resolve([]),
    () =>
      prisma.storedAsset.findMany({
        where: { organizationId, status: "COMPLETE" },
        select: {
          id: true,
          userId: true,
          fileName: true,
          mimeType: true,
          extension: true,
          classLevel: true,
          subject: true,
          sizeBytes: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
    () =>
      prisma.operationsRecord.findMany({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
    () =>
      prisma.academicClass.findMany({
        where: { organizationId },
        include: {
          _count: { select: { students: true, batches: true, omrTests: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.academicBatch.findMany({
        where: { organizationId },
        include: {
          academicClass: { select: { name: true, code: true } },
          _count: { select: { students: true, omrTests: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
    () =>
      prisma.omrTest.findMany({
        where: { organizationId },
        include: {
          academicClass: { select: { name: true, code: true } },
          academicBatch: { select: { name: true, code: true } },
          submissions: {
            orderBy: { createdAt: "desc" },
            take: 4,
            select: {
              sourceFileName: true,
              status: true,
              pageCount: true,
              createdAt: true,
            },
          },
          results: {
            orderBy: { score: "desc" },
            take: 200,
            include: { student: { select: { name: true, studentCode: true } } },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 120,
      }),
  ]);

  if (!organization) return [];

  const chunks: SourceChunk[] = excluded.has("ORGANIZATION")
    ? []
    : [buildOrganizationChunk(organization)];

  for (const member of members) {
    if (excluded.has("MEMBER")) break;
    const memberConversationSummary = buildTimelineSummary(
      member.studentConversations,
      "member",
    );
    const memberKeywords = buildKeywordSet(
      member.name,
      member.email,
      member.designation,
      member.staffRole,
      member.location,
      member.bio,
      member.allowedTools.join(" "),
      memberConversationSummary,
    );
    chunks.push({
      organizationId,
      userId: member.id,
      sourceType: "MEMBER",
      sourceId: member.id,
      chunkKey: "base",
      title: member.name || member.email || "Workspace member",
      summary: sanitizeRagText(
        [
          member.designation || "",
          member.staffRole || "",
          member.role || "",
          member.location || "",
        ]
          .filter(Boolean)
          .join(" · "),
        220,
      ),
      content: sanitizeLongText(
        [
          member.name ? `Name: ${member.name}` : "",
          member.email ? `Email: ${member.email}` : "",
          member.designation ? `Designation: ${member.designation}` : "",
          member.staffRole ? `Staff role: ${member.staffRole}` : "",
          member.role ? `Workspace role: ${member.role}` : "",
          member.location ? `Location: ${member.location}` : "",
          member.image ? `Profile photo: ${member.image}` : "",
          member.bio ? `Bio: ${member.bio}` : "",
          member.allowedTools.length
            ? `Allowed tools: ${member.allowedTools.join(", ")}`
            : "",
          typeof member.salaryMonthly === "number"
            ? `Monthly salary: INR ${member.salaryMonthly}`
            : "",
          member.dateOfJoining
            ? `Date of joining: ${member.dateOfJoining.toISOString()}`
            : "",
          `Member onboarding completed: ${member.onboardingDone ? "yes" : "no"}`,
          `Member created: ${member.createdAt.toISOString()}`,
          memberConversationSummary
            ? `Recent student interactions: ${memberConversationSummary}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        2_400,
      ),
      keywords: memberKeywords,
      metadata: {
        designation: member.designation || null,
        staffRole: member.staffRole || null,
        role: member.role || null,
        photoUrl: member.image || null,
        email: member.email || null,
        location: member.location || null,
        bio: member.bio || null,
        salaryMonthly: member.salaryMonthly,
        dateOfJoining: member.dateOfJoining?.toISOString() || null,
        allowedTools: member.allowedTools,
        href: "/content-studio/members",
      },
      sourceUpdatedAt: member.updatedAt,
    });

    if (member.studentConversations.length) {
      chunks.push(
        ...buildConversationTimelineChunks({
          organizationId,
          sourceType: "MEMBER",
          sourceId: member.id,
          userId: member.id,
          title: `${member.name || member.email || "Member"} interaction timeline`,
          entries: member.studentConversations,
          sourceUpdatedAt: member.updatedAt,
          keywords: memberKeywords,
          perspective: "member",
        }),
      );
    }
  }

  for (const student of excluded.has("STUDENT") ? [] : students) {
    const conversationSummary = buildTimelineSummary(
      student.conversations,
      "student",
    );
    const feeSummary = computeStudentFeeSummary(
      student.totalFees,
      student.feeAudits,
    );
    const feeAuditSummary = student.feeAudits
      .slice(0, 4)
      .map((entry) =>
        [
          entry.type,
          typeof entry.amount === "number" ? `INR ${entry.amount}` : "",
          entry.note || "",
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .filter(Boolean)
      .join(" | ");
    const studentKeywords = buildKeywordSet(
      student.name,
      student.studentCode || "",
      student.guardianName || "",
      student.classLevel,
      student.courseEnrolled || "",
      student.batchId || "",
      student.academicClass?.name || "",
      student.academicBatch?.name || "",
      student.assignedUser?.name || "",
      student.location,
      student.status,
      student.tags.join(" "),
      conversationSummary,
      student.totalFees ? `fees ${student.totalFees}` : "",
      feeAuditSummary,
    );

    chunks.push({
      organizationId,
      sourceType: "STUDENT",
      sourceId: student.id,
      chunkKey: "base",
      title: student.name,
      summary: sanitizeRagText(
        [
          student.studentCode ? `ID ${student.studentCode}` : "",
          student.status,
          student.leadConfidence || "",
          student.classLevel || "",
          student.courseEnrolled || "",
          student.batchId ? `Batch ${student.batchId}` : "",
          student.academicClass?.name
            ? `Class ${student.academicClass.name}`
            : "",
          student.academicBatch?.name
            ? `Batch ${student.academicBatch.name}`
            : "",
          student.location || "",
        ]
          .filter(Boolean)
          .join(" · "),
        220,
      ),
      content: sanitizeLongText(
        [
          `Student: ${student.name}`,
          student.studentCode ? `Student ID: ${student.studentCode}` : "",
          student.guardianName
            ? `Father / Mother Name: ${student.guardianName}`
            : "",
          student.dateOfBirth
            ? `Date of birth: ${student.dateOfBirth.toISOString()}`
            : "",
          student.gender ? `Gender: ${student.gender}` : "",
          student.phone ? `Phone: ${student.phone}` : "",
          student.parentPhone ? `Parent phone: ${student.parentPhone}` : "",
          student.email ? `Email: ${student.email}` : "",
          student.addressLine ? `Address: ${student.addressLine}` : "",
          student.pinCode ? `PIN: ${student.pinCode}` : "",
          student.aadhaarOrIdNumber
            ? `Aadhaar / ID proof: ${student.aadhaarOrIdNumber}`
            : "",
          student.idProofUrl ? `ID proof file: ${student.idProofUrl}` : "",
          student.photoUrl ? `Primary photo: ${student.photoUrl}` : "",
          student.galleryImageUrls.length
            ? `Reference photos: ${student.galleryImageUrls.join(", ")}`
            : "",
          student.admissionDate
            ? `Admission date: ${student.admissionDate.toISOString()}`
            : "",
          student.courseEnrolled
            ? `Course enrolled: ${student.courseEnrolled}`
            : "",
          student.batchId ? `Batch ID: ${student.batchId}` : "",
          student.academicClass?.name
            ? `Saved class: ${student.academicClass.name}${student.academicClass.code ? ` (${student.academicClass.code})` : ""}`
            : "",
          student.academicBatch?.name
            ? `Saved batch: ${student.academicBatch.name}${student.academicBatch.code ? ` (${student.academicBatch.code})` : ""}`
            : "",
          student.assignedUser?.name
            ? `Assigned staff: ${student.assignedUser.name}${student.assignedUser.designation ? ` · ${student.assignedUser.designation}` : ""}`
            : "",
          typeof student.totalFees === "number"
            ? `Total fees: INR ${student.totalFees}`
            : "",
          feeSummary.payments ? `Fees paid: INR ${feeSummary.payments}` : "",
          feeSummary.pending ? `Pending fees: INR ${feeSummary.pending}` : "",
          feeSummary.credit
            ? `Unallocated fee credit: INR ${feeSummary.credit}`
            : "",
          feeAuditSummary ? `Fee audit: ${feeAuditSummary}` : "",
          `Status: ${student.status}`,
          student.leadConfidence
            ? `Lead confidence: ${student.leadConfidence}`
            : "",
          student.classLevel ? `Class level: ${student.classLevel}` : "",
          student.location ? `Location: ${student.location}` : "",
          student.tags.length ? `Tags: ${student.tags.join(", ")}` : "",
          `Created: ${student.createdAt.toISOString()}`,
          conversationSummary
            ? `Recent conversations: ${conversationSummary}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        2_400,
      ),
      keywords: studentKeywords,
      metadata: {
        studentCode: student.studentCode || null,
        guardianName: student.guardianName || null,
        dateOfBirth: student.dateOfBirth?.toISOString() || null,
        gender: student.gender || null,
        phone: student.phone || null,
        parentPhone: student.parentPhone || null,
        email: student.email || null,
        addressLine: student.addressLine || null,
        pinCode: student.pinCode || null,
        aadhaarOrIdNumber: student.aadhaarOrIdNumber || null,
        idProofUrl: student.idProofUrl || null,
        photoUrl: student.photoUrl || null,
        galleryImageUrls: student.galleryImageUrls || [],
        admissionDate: student.admissionDate?.toISOString() || null,
        courseEnrolled: student.courseEnrolled || null,
        batchId: student.batchId || null,
        academicClassId: student.academicClassId || null,
        academicBatchId: student.academicBatchId || null,
        academicClassName: student.academicClass?.name || null,
        academicBatchName: student.academicBatch?.name || null,
        assignedToId: student.assignedToId || null,
        assignedToName: student.assignedUser?.name || null,
        totalFees: student.totalFees ?? null,
        feesPaid: feeSummary.payments,
        pendingFees: feeSummary.pending,
        status: student.status,
        leadConfidence: student.leadConfidence || null,
        classLevel: student.classLevel || null,
        href: "/content-studio/students",
      },
      sourceUpdatedAt: student.updatedAt,
    });

    if (student.conversations.length) {
      chunks.push(
        ...buildConversationTimelineChunks({
          organizationId,
          sourceType: "STUDENT",
          sourceId: student.id,
          title: `${student.name} conversation timeline`,
          entries: student.conversations,
          sourceUpdatedAt: student.updatedAt,
          keywords: studentKeywords,
          perspective: "student",
        }),
      );
    }
  }

  for (const academicClass of excluded.has("ACADEMIC") ? [] : academicClasses) {
    const content = [
      `Class: ${academicClass.name}`,
      academicClass.code ? `Class code: ${academicClass.code}` : "",
      academicClass.description
        ? `Description: ${academicClass.description}`
        : "",
      academicClass.schedule ? `Schedule: ${academicClass.schedule}` : "",
      academicClass.room ? `Room: ${academicClass.room}` : "",
      academicClass.teacherName ? `Teacher: ${academicClass.teacherName}` : "",
      academicClass.capacity ? `Capacity: ${academicClass.capacity}` : "",
      `Status: ${academicClass.status}`,
      `Students: ${academicClass._count.students}`,
      `Batches: ${academicClass._count.batches}`,
      `OMR tests: ${academicClass._count.omrTests}`,
    ]
      .filter(Boolean)
      .join("\n");
    chunks.push({
      organizationId,
      sourceType: "ACADEMIC",
      sourceId: academicClass.id,
      chunkKey: "class",
      title: academicClass.name,
      summary: sanitizeRagText(content, 420),
      content: sanitizeLongText(content, 2_400),
      keywords: buildKeywordSet(
        academicClass.name,
        academicClass.code,
        academicClass.teacherName,
        academicClass.schedule,
        "class students batches",
      ),
      metadata: {
        recordType: "class",
        code: academicClass.code,
        status: academicClass.status,
        capacity: academicClass.capacity,
        studentCount: academicClass._count.students,
        batchCount: academicClass._count.batches,
        href: "/operations/classes",
      },
      sourceUpdatedAt: academicClass.updatedAt,
    });
  }

  for (const batch of excluded.has("ACADEMIC") ? [] : academicBatches) {
    const content = [
      `Batch: ${batch.name}`,
      batch.code ? `Batch code: ${batch.code}` : "",
      `Class: ${batch.academicClass.name}`,
      batch.description ? `Description: ${batch.description}` : "",
      batch.schedule ? `Schedule: ${batch.schedule}` : "",
      batch.room ? `Room: ${batch.room}` : "",
      batch.teacherName ? `Teacher: ${batch.teacherName}` : "",
      batch.capacity ? `Capacity: ${batch.capacity}` : "",
      `Status: ${batch.status}`,
      `Students: ${batch._count.students}`,
      `OMR tests: ${batch._count.omrTests}`,
    ]
      .filter(Boolean)
      .join("\n");
    chunks.push({
      organizationId,
      sourceType: "ACADEMIC",
      sourceId: batch.id,
      chunkKey: "batch",
      title: batch.name,
      summary: sanitizeRagText(content, 420),
      content: sanitizeLongText(content, 2_400),
      keywords: buildKeywordSet(
        batch.name,
        batch.code,
        batch.academicClass.name,
        batch.teacherName,
        "batch class students",
      ),
      metadata: {
        recordType: "batch",
        classId: batch.classId,
        className: batch.academicClass.name,
        code: batch.code,
        status: batch.status,
        capacity: batch.capacity,
        studentCount: batch._count.students,
        href: "/operations/batches",
      },
      sourceUpdatedAt: batch.updatedAt,
    });
  }

  for (const record of excluded.has("ACADEMIC") ? [] : operationsRecords) {
    const content = [
      `Operations module: ${record.moduleId}`,
      `Record: ${record.title}`,
      record.secondary ? `Details: ${record.secondary}` : "",
      record.owner ? `Owner: ${record.owner}` : "",
      `Status: ${record.status}`,
      record.meta ? `Metrics: ${record.meta}` : "",
      record.metadata
        ? `Structured metadata: ${JSON.stringify(record.metadata)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    chunks.push({
      organizationId,
      sourceType: "ACADEMIC",
      sourceId: record.id,
      chunkKey: `operations:${record.moduleId}`,
      title: record.title,
      summary: sanitizeRagText(content, 360),
      content: sanitizeLongText(content, 2_000),
      keywords: buildKeywordSet(
        record.moduleId,
        record.title,
        record.secondary,
        record.owner,
        record.status,
        record.meta,
      ),
      metadata: {
        recordType: "operations",
        moduleId: record.moduleId,
        status: record.status,
      },
      sourceUpdatedAt: record.updatedAt,
    });
  }

  for (const test of excluded.has("OMR") ? [] : omrTests) {
    const answerKey = Array.isArray(test.answerKey)
      ? test.answerKey.join(", ")
      : "";
    const testContent = [
      `OMR test: ${test.name}`,
      test.subject ? `Subject: ${test.subject}` : "",
      test.academicClass?.name ? `Class: ${test.academicClass.name}` : "",
      test.academicBatch?.name ? `Batch: ${test.academicBatch.name}` : "",
      test.testDate ? `Test date: ${test.testDate.toISOString()}` : "",
      `Questions: ${test.totalQuestions}`,
      `Marks per correct: ${test.marksPerCorrect}`,
      `Negative marks: ${test.negativeMarks}`,
      answerKey ? `Answer key: ${answerKey}` : "",
      `Status: ${test.status}`,
      `Submissions: ${test.submissions.length}`,
      `Results: ${test.results.length}`,
    ]
      .filter(Boolean)
      .join("\n");
    chunks.push({
      organizationId,
      sourceType: "OMR",
      sourceId: test.id,
      chunkKey: "test",
      title: test.name,
      summary: sanitizeRagText(testContent, 460),
      content: sanitizeLongText(testContent, 4_000),
      keywords: buildKeywordSet(
        test.name,
        test.subject,
        test.academicClass?.name,
        test.academicBatch?.name,
        test.status,
        "omr test marks results",
      ),
      metadata: {
        recordType: "omr-test",
        academicClassId: test.academicClassId,
        academicBatchId: test.academicBatchId,
        status: test.status,
        totalQuestions: test.totalQuestions,
        href: "/operations/omr",
      },
      sourceUpdatedAt: test.updatedAt,
    });

    for (const result of test.results) {
      const resultContent = [
        `OMR result for test: ${test.name}`,
        result.student?.name
          ? `Student: ${result.student.name}`
          : `Extracted student: ${result.extractedStudentName || "Unmatched"}`,
        result.student?.studentCode
          ? `Student ID: ${result.student.studentCode}`
          : result.extractedStudentCode
            ? `Extracted student ID: ${result.extractedStudentCode}`
            : "",
        `Score: ${result.score} / ${result.maxScore}`,
        `Correct: ${result.correctCount}`,
        `Incorrect: ${result.incorrectCount}`,
        `Blank: ${result.blankCount}`,
        `Status: ${result.status}`,
        typeof result.confidence === "number"
          ? `Reading confidence: ${Math.round(result.confidence * 100)}%`
          : "",
        result.reviewReason ? `Review note: ${result.reviewReason}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      chunks.push({
        organizationId,
        sourceType: "OMR",
        sourceId: test.id,
        chunkKey: `result:${result.id}`,
        title: `${result.student?.name || result.extractedStudentName || "Unmatched student"} · ${test.name}`,
        summary: sanitizeRagText(resultContent, 420),
        content: sanitizeLongText(resultContent, 2_400),
        keywords: buildKeywordSet(
          test.name,
          result.student?.name,
          result.student?.studentCode,
          result.extractedStudentName,
          result.extractedStudentCode,
          "omr score result",
        ),
        metadata: {
          recordType: "omr-result",
          testId: test.id,
          studentId: result.studentId,
          score: result.score,
          maxScore: result.maxScore,
          status: result.status,
          href: "/operations/omr",
        },
        sourceUpdatedAt: result.updatedAt,
      });
    }
  }

  for (const book of excluded.has("BOOK") ? [] : books) {
    chunks.push(...buildBookChunks(book, organizationId));
  }

  for (const document of excluded.has("DOCUMENT") ? [] : documents) {
    chunks.push(...buildDocumentChunks(document, organizationId));
  }

  for (const asset of excluded.has("GENERATED_MEDIA") ? [] : generatedMedia) {
    chunks.push({
      organizationId,
      userId: asset.userId,
      sourceType: "GENERATED_MEDIA",
      sourceId: asset.id,
      chunkKey: "base",
      title: sanitizeRagText(asset.prompt, 90) || `Generated ${asset.type}`,
      summary: sanitizeRagText(
        [
          asset.mode,
          asset.type,
          asset.note || "",
          summarizeKnowledgeReferences(asset.knowledgeReferences),
        ]
          .filter(Boolean)
          .join(" · "),
        240,
      ),
      content: sanitizeLongText(
        [
          `Original prompt: ${asset.prompt}`,
          asset.effectivePrompt
            ? `Effective prompt: ${asset.effectivePrompt}`
            : "",
          asset.note ? `Generation note: ${asset.note}` : "",
          asset.organizationSummary
            ? `Institute summary: ${asset.organizationSummary}`
            : "",
          asset.storyboard
            ? `Storyboard: ${normalizeStoryboard(asset.storyboard)}`
            : "",
          asset.knowledgeReferences
            ? `Supporting references: ${summarizeKnowledgeReferences(asset.knowledgeReferences)}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        3_000,
      ),
      keywords: buildKeywordSet(
        asset.prompt,
        asset.effectivePrompt,
        asset.note,
        asset.organizationName,
        normalizeStoryboard(asset.storyboard),
      ),
      metadata: {
        mode: asset.mode,
        type: asset.type,
        assetUrl: asset.assetUrl || null,
        href: asset.assetUrl || "/content-studio/media-generation",
      },
      sourceUpdatedAt: asset.updatedAt,
    });
  }

  for (const item of excluded.has("MEDIA_SCHEDULE") ? [] : scheduleItems) {
    chunks.push({
      organizationId,
      userId: item.userId,
      sourceType: "MEDIA_SCHEDULE",
      sourceId: item.id,
      chunkKey: "base",
      title: item.title,
      summary: sanitizeRagText(
        [item.platform, item.status, item.scheduledFor.toISOString()]
          .filter(Boolean)
          .join(" · "),
        220,
      ),
      content: sanitizeLongText(
        [
          `Scheduled item: ${item.title}`,
          item.description ? `Description: ${item.description}` : "",
          `Platform: ${item.platform}`,
          `Status: ${item.status}`,
          `Scheduled for: ${item.scheduledFor.toISOString()} ${item.timezone}`,
          item.generatedMedia?.prompt
            ? `Linked creative prompt: ${item.generatedMedia.prompt}`
            : "",
          item.generatedMedia?.mode
            ? `Linked creative mode: ${item.generatedMedia.mode}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        2_200,
      ),
      keywords: buildKeywordSet(
        item.title,
        item.description,
        item.platform,
        item.status,
        item.generatedMedia?.prompt || "",
      ),
      metadata: {
        platform: item.platform,
        status: item.status,
      },
      sourceUpdatedAt: item.updatedAt,
    });
  }

  for (const asset of excluded.has("ASSET") ? [] : storedAssets) {
    const sizeBytes = Number(asset.sizeBytes);
    const sizeLabel = Number.isFinite(sizeBytes)
      ? `${(sizeBytes / (1024 * 1024)).toFixed(sizeBytes >= 1024 * 1024 ? 1 : 2)} MB`
      : "";
    const href = `/api/assets/uploads/${asset.id}/download`;
    chunks.push({
      organizationId,
      userId: asset.userId,
      sourceType: "ASSET",
      sourceId: asset.id,
      chunkKey: "base",
      title: asset.fileName,
      summary: sanitizeRagText(
        [
          asset.mimeType,
          asset.classLevel ? `Class ${asset.classLevel}` : "",
          asset.subject || "",
          sizeLabel,
        ]
          .filter(Boolean)
          .join(" · "),
        260,
      ),
      content: sanitizeLongText(
        [
          `Uploaded file: ${asset.fileName}`,
          `Format: ${asset.mimeType || asset.extension}`,
          asset.extension ? `Extension: ${asset.extension}` : "",
          asset.classLevel ? `Class: ${asset.classLevel}` : "",
          asset.subject ? `Subject: ${asset.subject}` : "",
          sizeLabel ? `Size: ${sizeLabel}` : "",
          `Uploaded: ${asset.createdAt.toISOString()}`,
          `Download: ${href}`,
        ]
          .filter(Boolean)
          .join("\n"),
        1_600,
      ),
      keywords: buildKeywordSet(
        asset.fileName,
        asset.mimeType,
        asset.extension,
        asset.classLevel,
        asset.subject,
      ),
      metadata: {
        mimeType: asset.mimeType,
        extension: asset.extension,
        classLevel: asset.classLevel || null,
        subject: asset.subject || null,
        sizeBytes,
        href,
      },
      sourceUpdatedAt: asset.updatedAt,
    });
  }

  for (const snapshot of (excluded.has("WHITEBOARD")
    ? []
    : whiteboardSnapshots) as Array<Record<string, unknown>>) {
    chunks.push({
      organizationId,
      userId: String(snapshot.userId || "").trim() || null,
      sourceType: "WHITEBOARD",
      sourceId: String(snapshot.id || "").trim(),
      chunkKey: "base",
      title: sanitizeRagText(
        snapshot.title || snapshot.documentTitle || "Whiteboard snapshot",
        90,
      ),
      summary: sanitizeRagText(
        [
          snapshot.documentTitle ? `Document ${snapshot.documentTitle}` : "",
          snapshot.pageNumber ? `Page ${snapshot.pageNumber}` : "",
          snapshot.summary ? String(snapshot.summary) : "",
        ]
          .filter(Boolean)
          .join(" · "),
        240,
      ),
      content: sanitizeLongText(
        [
          snapshot.title ? `Board title: ${snapshot.title}` : "",
          snapshot.documentTitle ? `Document: ${snapshot.documentTitle}` : "",
          snapshot.summary ? `Summary: ${snapshot.summary}` : "",
          snapshot.contentText ? `Board content: ${snapshot.contentText}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        3_200,
      ),
      keywords: buildKeywordSet(
        String(snapshot.title || ""),
        String(snapshot.documentTitle || ""),
        String(snapshot.summary || ""),
        String(snapshot.contentText || ""),
      ),
      metadata: {
        pageNumber: Number(snapshot.pageNumber || 1),
        numPages: Number(snapshot.numPages || 0) || null,
        documentId: String(snapshot.documentId || "").trim() || null,
      },
      sourceUpdatedAt:
        snapshot.updatedAt instanceof Date
          ? snapshot.updatedAt
          : new Date(String(snapshot.updatedAt || new Date().toISOString())),
    });
  }

  return chunks.filter(
    (chunk) => chunk.sourceId && chunk.title && chunk.content,
  );
}

async function embedTexts(texts: string[]) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !texts.length || isEmbeddingRuntimeDisabled()) {
    return texts.map(() => null);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    const embeddings: Array<number[] | null> = [];

    for (let start = 0; start < texts.length; start += MAX_EMBED_BATCH_SIZE) {
      const batch = texts.slice(start, start + MAX_EMBED_BATCH_SIZE);
      await recordGeminiUsage("knowledge_index_embedding");
      const response = await model.batchEmbedContents({
        requests: batch.map((text) => ({
          taskType: TaskType.RETRIEVAL_DOCUMENT,
          content: {
            role: "user",
            parts: [{ text }],
          },
        })),
      });
      embeddings.push(
        ...(response.embeddings || []).map((item) =>
          Array.isArray(item.values) ? item.values : null,
        ),
      );
    }

    while (embeddings.length < texts.length) {
      embeddings.push(null);
    }

    clearEmbeddingDisable();
    return embeddings;
  } catch (error) {
    console.error("Failed to embed knowledge index batch:", error);
    if (isEmbeddingSupportError(error)) {
      disableEmbeddingsTemporarily(
        "Gemini embedding model is unavailable for this API key/version. Falling back to keyword retrieval.",
      );
    }
    return texts.map(() => null);
  }
}

async function embedQuery(prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !prompt.trim() || isEmbeddingRuntimeDisabled()) return null;

  const normalizedPrompt = sanitizeLongText(prompt, 900);
  const cacheKey = normalizedPrompt.toLowerCase().replace(/\s+/g, " ").trim();
  const cached = queryEmbeddingCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.embedding;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    await recordGeminiUsage("knowledge_query_embedding");
    const response = await model.embedContent({
      taskType: TaskType.RETRIEVAL_QUERY,
      content: {
        role: "user",
        parts: [{ text: normalizedPrompt }],
      },
    });
    clearEmbeddingDisable();
    const embedding = Array.isArray(response.embedding.values)
      ? response.embedding.values
      : null;
    queryEmbeddingCache.set(cacheKey, {
      expiresAt: Date.now() + QUERY_EMBED_CACHE_TTL_MS,
      embedding,
    });
    return embedding;
  } catch (error) {
    console.error("Failed to embed knowledge query:", error);
    if (isEmbeddingSupportError(error)) {
      disableEmbeddingsTemporarily(
        "Gemini embedding model is unavailable for this API key/version. Falling back to keyword retrieval.",
      );
    }
    queryEmbeddingCache.set(cacheKey, {
      expiresAt: Date.now() + 30 * 1000,
      embedding: null,
    });
    return null;
  }
}

async function computeLatestOrganizationSourceUpdatedAt(
  organizationId: string,
) {
  const cached = latestSourceUpdateCache.get(organizationId);
  if (
    cached &&
    Date.now() - cached.checkedAt < LATEST_SOURCE_UPDATE_CACHE_TTL_MS
  ) {
    return cached.value || undefined;
  }

  const [
    organization,
    user,
    student,
    book,
    document,
    media,
    schedule,
    whiteboard,
    asset,
    operations,
    academicClass,
    academicBatch,
    omrTest,
    omrResult,
  ] = await runKnowledgeDbReads([
    () =>
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: { updatedAt: true },
      }),
    () =>
      prisma.user.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.student.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.book.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.pdfDocument.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.generatedMedia.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.mediaScheduleItem.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prismaAny.whiteboardSnapshot?.findFirst
        ? prismaAny.whiteboardSnapshot.findFirst({
            where: { organizationId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true },
          })
        : Promise.resolve(null),
    () =>
      prisma.storedAsset.findFirst({
        where: { organizationId, status: "COMPLETE" },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.operationsRecord.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.academicClass.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.academicBatch.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.omrTest.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
    () =>
      prisma.omrResult.findFirst({
        where: { organizationId },
        orderBy: { updatedAt: "desc" },
        select: { updatedAt: true },
      }),
  ]);

  const candidates = [
    organization?.updatedAt,
    user?.updatedAt,
    student?.updatedAt,
    book?.updatedAt,
    document?.updatedAt,
    media?.updatedAt,
    schedule?.updatedAt,
    (whiteboard as { updatedAt?: Date | null } | null)?.updatedAt,
    asset?.updatedAt,
    operations?.updatedAt,
    academicClass?.updatedAt,
    academicBatch?.updatedAt,
    omrTest?.updatedAt,
    omrResult?.updatedAt,
  ].filter(Boolean) as Date[];

  const latest = candidates.length
    ? candidates.reduce(
        (winner, current) => (current > winner ? current : winner),
        candidates[0],
      )
    : null;

  latestSourceUpdateCache.set(organizationId, {
    checkedAt: Date.now(),
    value: latest,
  });

  return latest || undefined;
}

function buildStateSummary(
  state: Record<string, unknown> | null | undefined,
): KnowledgeIndexSummary {
  const sourceCounts =
    state?.sourceCounts && typeof state.sourceCounts === "object"
      ? (state.sourceCounts as Record<string, number>)
      : {};

  return {
    totalIndexedItems: Number(state?.itemCount || 0),
    lastSyncedAt: state?.lastSuccessfulSyncAt
      ? new Date(String(state.lastSuccessfulSyncAt)).toISOString()
      : undefined,
    lastSourceUpdateAt: state?.lastSourceUpdateAt
      ? new Date(String(state.lastSourceUpdateAt)).toISOString()
      : undefined,
    embeddingsEnabled: Boolean(state?.embeddingsEnabled),
    sourceCounts,
  };
}

export async function syncKnowledgeIndexForOrganization(
  organizationId: string,
): Promise<KnowledgeIndexSummary> {
  const orgSettings = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { ragSourceExclusions: true },
  });
  const allChunks = await loadSourceChunksForOrganization(
    organizationId,
    orgSettings?.ragSourceExclusions || [],
  );
  const existingRows = prismaAny.knowledgeIndexItem?.findMany
    ? await prismaAny.knowledgeIndexItem.findMany({
        where: { organizationId },
        select: {
          id: true,
          sourceType: true,
          sourceId: true,
          chunkKey: true,
          contentHash: true,
          embedding: true,
          embeddingModel: true,
          embeddingVersion: true,
        },
      })
    : [];

  const existingByKey = new Map<
    string,
    {
      id: string;
      contentHash: string;
      embedding: unknown;
      embeddingModel: string | null;
      embeddingVersion: number | null;
    }
  >();
  for (const row of existingRows as Array<Record<string, unknown>>) {
    existingByKey.set(`${row.sourceType}:${row.sourceId}:${row.chunkKey}`, {
      id: String(row.id),
      contentHash: String(row.contentHash || ""),
      embedding: row.embedding,
      embeddingModel: row.embeddingModel ? String(row.embeddingModel) : null,
      embeddingVersion:
        typeof row.embeddingVersion === "number"
          ? row.embeddingVersion
          : Number(row.embeddingVersion || 0) || null,
    });
  }

  const nextKeys = new Set<string>();
  const creates: SourceChunk[] = [];
  const updates: Array<SourceChunk & { id: string }> = [];
  const sourceCountSet = new Map<KnowledgeSourceType, Set<string>>();

  for (const chunk of allChunks) {
    const compositeKey = `${chunk.sourceType}:${chunk.sourceId}:${chunk.chunkKey}`;
    nextKeys.add(compositeKey);
    const contentHash = hashContent(
      `${chunk.title}\n${chunk.summary}\n${chunk.content}`,
    );
    const existing = existingByKey.get(compositeKey);
    sourceCountSet.set(
      chunk.sourceType,
      new Set([
        ...Array.from(sourceCountSet.get(chunk.sourceType) || []),
        chunk.sourceId,
      ]),
    );

    if (!existing) {
      creates.push({
        ...chunk,
        metadata: { ...(chunk.metadata || {}), contentHash },
      });
      continue;
    }

    const needsEmbeddingRefresh =
      embeddingsConfiguredAndAvailable() &&
      (!Array.isArray(existing.embedding) ||
        existing.embeddingModel !== EMBEDDING_MODEL ||
        existing.embeddingVersion !== EMBEDDING_VERSION);

    if (existing.contentHash !== contentHash || needsEmbeddingRefresh) {
      updates.push({
        ...chunk,
        id: existing.id,
        metadata: { ...(chunk.metadata || {}), contentHash },
      });
    }
  }

  const staleIds = (existingRows as Array<Record<string, string>>)
    .filter(
      (row) =>
        !nextKeys.has(`${row.sourceType}:${row.sourceId}:${row.chunkKey}`),
    )
    .map((row) => row.id);

  const changedChunks = [...creates, ...updates];
  const embeddings = await embedTexts(
    changedChunks.map((chunk) => chunk.content),
  );

  for (let index = 0; index < creates.length; index += 1) {
    const chunk = creates[index];
    const embedding = embeddings[index];
    const contentHash = String(
      (chunk.metadata as Record<string, unknown>)?.contentHash || "",
    );
    await prismaAny.knowledgeIndexItem.upsert({
      where: {
        organizationId_sourceType_sourceId_chunkKey: {
          organizationId: chunk.organizationId,
          sourceType: chunk.sourceType,
          sourceId: chunk.sourceId,
          chunkKey: chunk.chunkKey,
        },
      },
      create: {
        organizationId: chunk.organizationId,
        userId: chunk.userId || null,
        sourceType: chunk.sourceType,
        sourceId: chunk.sourceId,
        chunkKey: chunk.chunkKey,
        title: chunk.title,
        summary: chunk.summary,
        content: chunk.content,
        keywords: chunk.keywords,
        metadata: chunk.metadata || null,
        contentHash,
        embedding: embedding || undefined,
        embeddingModel: embedding ? EMBEDDING_MODEL : null,
        embeddingVersion: EMBEDDING_VERSION,
        sourceUpdatedAt: chunk.sourceUpdatedAt || null,
        indexedAt: new Date(),
      },
      update: {
        userId: chunk.userId || null,
        title: chunk.title,
        summary: chunk.summary,
        content: chunk.content,
        keywords: chunk.keywords,
        metadata: chunk.metadata || null,
        contentHash,
        embedding: embedding || undefined,
        embeddingModel: embedding ? EMBEDDING_MODEL : null,
        embeddingVersion: EMBEDDING_VERSION,
        sourceUpdatedAt: chunk.sourceUpdatedAt || null,
        indexedAt: new Date(),
      },
    });
  }

  for (let index = 0; index < updates.length; index += 1) {
    const chunk = updates[index];
    const embedding = embeddings[creates.length + index];
    const contentHash = String(
      (chunk.metadata as Record<string, unknown>)?.contentHash || "",
    );
    await prismaAny.knowledgeIndexItem.update({
      where: { id: chunk.id },
      data: {
        userId: chunk.userId || null,
        title: chunk.title,
        summary: chunk.summary,
        content: chunk.content,
        keywords: chunk.keywords,
        metadata: chunk.metadata || null,
        contentHash,
        embedding: embedding || undefined,
        embeddingModel: embedding ? EMBEDDING_MODEL : null,
        embeddingVersion: EMBEDDING_VERSION,
        sourceUpdatedAt: chunk.sourceUpdatedAt || null,
        indexedAt: new Date(),
      },
    });
  }

  if (staleIds.length) {
    await prismaAny.knowledgeIndexItem.deleteMany({
      where: {
        id: { in: staleIds },
      },
    });
  }

  const lastSourceUpdateAt =
    await computeLatestOrganizationSourceUpdatedAt(organizationId);
  const sourceCounts = Object.fromEntries(
    Array.from(sourceCountSet.entries()).map(([type, ids]) => [type, ids.size]),
  );
  const now = new Date();

  latestSourceUpdateCache.set(organizationId, {
    checkedAt: Date.now(),
    value: lastSourceUpdateAt || null,
  });

  const state = await prismaAny.knowledgeIndexState.upsert({
    where: { organizationId },
    update: {
      status: "ready",
      itemCount: allChunks.length,
      sourceCounts,
      embeddingsEnabled: embeddingsConfiguredAndAvailable(),
      lastFullSyncAt: now,
      lastSuccessfulSyncAt: now,
      lastSourceUpdateAt: lastSourceUpdateAt || null,
      lastError: getEmbeddingRuntimeReason() || null,
    },
    create: {
      organizationId,
      status: "ready",
      itemCount: allChunks.length,
      sourceCounts,
      embeddingsEnabled: embeddingsConfiguredAndAvailable(),
      lastFullSyncAt: now,
      lastSuccessfulSyncAt: now,
      lastSourceUpdateAt: lastSourceUpdateAt || null,
      lastError: getEmbeddingRuntimeReason() || null,
    },
  });

  const summary = buildStateSummary(state);
  indexSummaryCache.set(organizationId, {
    checkedAt: Date.now(),
    summary,
  });
  invalidateRetrievalCacheForOrganization(organizationId);
  return summary;
}

function startKnowledgeIndexSync(
  normalized: string,
): Promise<KnowledgeIndexSummary> {
  const task = syncKnowledgeIndexForOrganization(normalized).finally(() => {
    if (pendingKnowledgeSyncs.get(normalized) === task) {
      pendingKnowledgeSyncs.delete(normalized);
    }
  });
  pendingKnowledgeSyncs.set(normalized, task);
  return task;
}

export function scheduleKnowledgeIndexRefresh(
  organizationId: string,
  options?: { delayMs?: number },
): Promise<KnowledgeIndexSummary> {
  const normalized = String(organizationId || "").trim();
  if (!normalized) {
    return Promise.resolve({
      totalIndexedItems: 0,
      embeddingsEnabled: false,
      sourceCounts: {},
    });
  }

  invalidateKnowledgeIndexCachesForOrganization(normalized);
  const pending = pendingKnowledgeSyncs.get(normalized);
  if (pending) return pending;

  const delayMs = Math.max(
    0,
    options?.delayMs ?? KNOWLEDGE_INDEX_REFRESH_DEBOUNCE_MS,
  );
  const scheduled = scheduledKnowledgeSyncs.get(normalized);

  if (delayMs === 0) {
    if (scheduled) {
      clearTimeout(scheduled.timer);
      scheduledKnowledgeSyncs.delete(normalized);
    }
    const task = startKnowledgeIndexSync(normalized);
    if (scheduled) {
      task.then(scheduled.resolve, scheduled.reject);
      return scheduled.promise;
    }
    return task;
  }

  if (scheduled) {
    clearTimeout(scheduled.timer);
    scheduled.timer = setTimeout(() => {
      scheduledKnowledgeSyncs.delete(normalized);
      startKnowledgeIndexSync(normalized).then(
        scheduled.resolve,
        scheduled.reject,
      );
    }, delayMs);
    return scheduled.promise;
  }

  let resolveScheduled: (summary: KnowledgeIndexSummary) => void = () =>
    undefined;
  let rejectScheduled: (error: unknown) => void = () => undefined;
  const promise = new Promise<KnowledgeIndexSummary>((resolve, reject) => {
    resolveScheduled = resolve;
    rejectScheduled = reject;
  });
  const timer = setTimeout(() => {
    scheduledKnowledgeSyncs.delete(normalized);
    startKnowledgeIndexSync(normalized).then(resolveScheduled, rejectScheduled);
  }, delayMs);

  scheduledKnowledgeSyncs.set(normalized, {
    timer,
    promise,
    resolve: resolveScheduled,
    reject: rejectScheduled,
  });
  return promise;
}

export async function ensureKnowledgeIndexFresh(
  organizationId: string,
): Promise<KnowledgeIndexSummary> {
  const cached = indexSummaryCache.get(organizationId);
  if (cached && Date.now() - cached.checkedAt < INDEX_SUMMARY_CACHE_TTL_MS) {
    return cached.summary;
  }

  const state = prismaAny.knowledgeIndexState?.findUnique
    ? await prismaAny.knowledgeIndexState.findUnique({
        where: { organizationId },
      })
    : null;

  const summary = buildStateSummary(state);
  const lastSuccessfulSyncAt = state?.lastSuccessfulSyncAt
    ? new Date(String(state.lastSuccessfulSyncAt))
    : null;
  const syncAgeMs = lastSuccessfulSyncAt
    ? Date.now() - lastSuccessfulSyncAt.getTime()
    : Number.POSITIVE_INFINITY;
  const lastSourceUpdateAt = state?.lastSourceUpdateAt
    ? new Date(String(state.lastSourceUpdateAt))
    : null;
  const sourceCheckAgeMs = lastSourceUpdateAt
    ? Date.now() - lastSourceUpdateAt.getTime()
    : Number.POSITIVE_INFINITY;
  let sourceChanged = false;

  if (
    !state ||
    syncAgeMs > INDEX_SYNC_TTL_MS ||
    sourceCheckAgeMs > INDEX_SOURCE_CHECK_INTERVAL_MS
  ) {
    const latestSourceUpdate =
      await computeLatestOrganizationSourceUpdatedAt(organizationId);
    sourceChanged =
      Boolean(latestSourceUpdate) &&
      (!lastSuccessfulSyncAt ||
        latestSourceUpdate!.getTime() > lastSuccessfulSyncAt.getTime());
  }

  const needsEmbeddingBackfill =
    embeddingsConfiguredAndAvailable() &&
    (Boolean(state?.embeddingsEnabled) === false ||
      Boolean(
        await prismaAny.knowledgeIndexItem?.findFirst?.({
          where: {
            organizationId,
            OR: [
              { embeddingModel: null },
              { embeddingModel: { not: EMBEDDING_MODEL } },
              { embeddingVersion: { not: EMBEDDING_VERSION } },
            ],
          },
          select: { id: true },
        }),
      ));

  if (
    !state ||
    syncAgeMs > INDEX_SYNC_TTL_MS ||
    sourceChanged ||
    Number(state.itemCount || 0) === 0 ||
    needsEmbeddingBackfill
  ) {
    const refreshed = await scheduleKnowledgeIndexRefresh(organizationId, {
      delayMs: 0,
    });
    indexSummaryCache.set(organizationId, {
      checkedAt: Date.now(),
      summary: refreshed,
    });
    invalidateRetrievalCacheForOrganization(organizationId);
    return refreshed;
  }

  indexSummaryCache.set(organizationId, {
    checkedAt: Date.now(),
    summary,
  });
  return summary;
}

function getSourceBoost(sourceType: KnowledgeSourceType, prompt: string) {
  const intent = classifyIntent(prompt);
  const hasPrompt = Boolean(String(prompt || "").trim());

  if (intent.promotional) {
    if (sourceType === "ORGANIZATION") return 6;
    if (sourceType === "GENERATED_MEDIA") return 4;
    if (sourceType === "MEDIA_SCHEDULE") return 3;
    if (sourceType === "BOOK" || sourceType === "DOCUMENT") return 1;
    if (sourceType === "WHITEBOARD") return 1;
  }

  if (intent.academic) {
    if (sourceType === "ACADEMIC") return 11;
    if (sourceType === "OMR") return 10;
    if (sourceType === "BOOK") return 10;
    if (sourceType === "DOCUMENT") return 9;
    if (sourceType === "ASSET") return 8;
    if (sourceType === "WHITEBOARD") return 6;
    if (sourceType === "ORGANIZATION") return 2;
    if (sourceType === "GENERATED_MEDIA") return -6;
    if (sourceType === "MEDIA_SCHEDULE") return -4;
  }

  if (intent.people) {
    if (sourceType === "ACADEMIC" || sourceType === "OMR") return 7;
    if (sourceType === "STUDENT") return 8;
    if (sourceType === "MEMBER") return 7;
    if (sourceType === "ORGANIZATION") return 4;
    if (sourceType === "DOCUMENT") return 2;
    if (sourceType === "ASSET") return 4;
    if (sourceType === "GENERATED_MEDIA") return -3;
  }

  if (intent.planning) {
    if (sourceType === "MEDIA_SCHEDULE") return 5;
    if (sourceType === "GENERATED_MEDIA") return 3;
  }

  if (intent.whiteboard && sourceType === "WHITEBOARD") {
    return 5;
  }

  if (intent.assets && sourceType === "ASSET") return 10;

  if (!hasPrompt) {
    if (sourceType === "ORGANIZATION") return 6;
    if (sourceType === "BOOK") return 5;
    if (sourceType === "DOCUMENT") return 5;
    if (sourceType === "WHITEBOARD") return 4;
    if (sourceType === "GENERATED_MEDIA") return 1;
    if (sourceType === "MEDIA_SCHEDULE") return 1;
  }

  if (sourceType === "ORGANIZATION") return 2;
  if (sourceType === "ACADEMIC" || sourceType === "OMR") return 2;
  if (
    sourceType === "BOOK" ||
    sourceType === "DOCUMENT" ||
    sourceType === "ASSET"
  )
    return 1;
  return 0;
}

function getSourcePriority(sourceType: KnowledgeSourceType, prompt: string) {
  const intent = classifyIntent(prompt);
  const hasPrompt = Boolean(String(prompt || "").trim());

  if (intent.academic) {
    switch (sourceType) {
      case "ACADEMIC":
        return 0;
      case "OMR":
        return 1;
      case "BOOK":
        return 2;
      case "DOCUMENT":
        return 3;
      case "ASSET":
        return 4;
      case "WHITEBOARD":
        return 3;
      case "ORGANIZATION":
        return 4;
      case "GENERATED_MEDIA":
        return 5;
      case "MEDIA_SCHEDULE":
        return 6;
      default:
        return 6;
    }
  }

  if (intent.people) {
    switch (sourceType) {
      case "STUDENT":
        return 0;
      case "MEMBER":
        return 1;
      case "ACADEMIC":
        return 2;
      case "OMR":
        return 3;
      case "ORGANIZATION":
        return 2;
      case "DOCUMENT":
        return 3;
      case "ASSET":
        return 4;
      case "WHITEBOARD":
        return 5;
      case "GENERATED_MEDIA":
        return 6;
      default:
        return 6;
    }
  }

  if (intent.planning) {
    switch (sourceType) {
      case "MEDIA_SCHEDULE":
        return 0;
      case "GENERATED_MEDIA":
        return 1;
      case "ORGANIZATION":
        return 2;
      case "DOCUMENT":
        return 3;
      default:
        return 4;
    }
  }

  if (intent.promotional) {
    switch (sourceType) {
      case "ORGANIZATION":
        return 0;
      case "GENERATED_MEDIA":
        return 1;
      case "MEDIA_SCHEDULE":
        return 2;
      case "BOOK":
      case "DOCUMENT":
        return 3;
      default:
        return 4;
    }
  }

  if (!hasPrompt) {
    switch (sourceType) {
      case "ORGANIZATION":
        return 0;
      case "BOOK":
        return 1;
      case "DOCUMENT":
        return 2;
      case "WHITEBOARD":
        return 3;
      case "GENERATED_MEDIA":
        return 4;
      case "MEDIA_SCHEDULE":
        return 5;
      default:
        return 6;
    }
  }

  return 10;
}

function computeLexicalScore(
  row: IndexRow,
  prompt: string,
  keywords: string[],
) {
  if (!keywords.length) return 0;
  const intent = classifyIntent(prompt);
  const normalizedPrompt = String(prompt || "")
    .toLowerCase()
    .trim();
  const titleText = row.title.toLowerCase();
  const summaryText = String(row.summary || "").toLowerCase();
  const metadataText = buildMetadataSearchText(row.metadata);
  const keywordText = Array.isArray(row.keywords)
    ? row.keywords.join(" ").toLowerCase()
    : "";
  // Include a generous content snippet in the haystack — previously content was never searched lexically
  const contentSnippet = row.content.toLowerCase().slice(0, 1_200);
  const haystack = `${titleText} ${summaryText} ${keywordText} ${metadataText} ${contentSnippet}`;
  const promptPhrases = extractPromptPhrases(prompt);
  const salientTerms = extractSalientPromptTerms(prompt, keywords);

  const baseScore = keywords.reduce((score, keyword) => {
    if (!keyword) return score;
    if (titleText.includes(keyword)) return score + 5;
    if (summaryText.includes(keyword) || keywordText.includes(keyword))
      return score + 2.5;
    if (contentSnippet.includes(keyword)) return score + 1.5;
    return score;
  }, 0);

  const phraseBoost = promptPhrases.reduce((score, phrase) => {
    if (!phrase) return score;
    if (titleText.includes(phrase)) return score + 12;
    if (summaryText.includes(phrase)) return score + 7;
    if (contentSnippet.includes(phrase)) return score + 5;
    if (haystack.includes(phrase)) return score + 3;
    return score;
  }, 0);

  const exactPromptBoost =
    normalizedPrompt.length >= 6 &&
    (titleText.includes(normalizedPrompt) ||
      summaryText.includes(normalizedPrompt))
      ? 12
      : normalizedPrompt.length >= 6 && haystack.includes(normalizedPrompt)
        ? 6
        : 0;

  const metadataBoost = salientTerms.reduce((score, term) => {
    if (!term) return score;
    return metadataText.includes(term) ? score + 2 : score;
  }, 0);

  const contentBodyBoost = salientTerms.reduce((score, term) => {
    if (!term || term.length < 3) return score;
    return contentSnippet.includes(term) ? score + 2 : score;
  }, 0);

  const exactEntityBoost =
    salientTerms.length >= 2 &&
    (salientTerms.every((term) => titleText.includes(term)) ||
      salientTerms.every((term) => metadataText.includes(term)) ||
      salientTerms.every((term) => contentSnippet.includes(term)))
      ? 16
      : 0;

  let boostedScore =
    baseScore +
    phraseBoost +
    exactPromptBoost +
    metadataBoost +
    contentBodyBoost +
    exactEntityBoost;

  if (intent.academic) {
    if (
      row.sourceType === "BOOK" ||
      row.sourceType === "DOCUMENT" ||
      row.sourceType === "ASSET"
    )
      boostedScore *= 1.28;
    if (row.sourceType === "WHITEBOARD") boostedScore *= 1.14;
    if (row.sourceType === "GENERATED_MEDIA") boostedScore *= 0.2;
    if (row.sourceType === "MEDIA_SCHEDULE") boostedScore *= 0.3;
  }

  if (intent.promotional) {
    if (row.sourceType === "ORGANIZATION") boostedScore *= 1.3;
    if (row.sourceType === "GENERATED_MEDIA") boostedScore *= 1.2;
    if (row.sourceType === "BOOK" || row.sourceType === "DOCUMENT")
      boostedScore *= 0.6;
  }

  if (intent.people) {
    if (row.sourceType === "STUDENT" || row.sourceType === "MEMBER")
      boostedScore *= 1.35;
  }

  if (intent.assets && row.sourceType === "ASSET") boostedScore *= 1.45;

  return boostedScore;
}

function getSourceTypeCap(sourceType: KnowledgeSourceType, prompt: string) {
  const intent = classifyIntent(prompt);
  const hasPrompt = Boolean(String(prompt || "").trim());

  if (intent.academic) {
    if (sourceType === "GENERATED_MEDIA") return 1;
    if (
      sourceType === "BOOK" ||
      sourceType === "DOCUMENT" ||
      sourceType === "ASSET"
    )
      return 3;
    if (sourceType === "WHITEBOARD") return 2;
    if (sourceType === "ACADEMIC" || sourceType === "OMR") return 4;
  }

  if (intent.people) {
    if (sourceType === "STUDENT" || sourceType === "MEMBER") return 4;
    if (sourceType === "ORGANIZATION") return 2;
    if (sourceType === "ACADEMIC" || sourceType === "OMR") return 3;
    if (
      sourceType === "DOCUMENT" ||
      sourceType === "BOOK" ||
      sourceType === "ASSET"
    )
      return 2;
  }

  if (!hasPrompt) {
    if (sourceType === "GENERATED_MEDIA") return 1;
    if (sourceType === "ORGANIZATION") return 1;
    if (
      sourceType === "BOOK" ||
      sourceType === "DOCUMENT" ||
      sourceType === "ASSET"
    )
      return 2;
  }

  return 3;
}

async function fetchCandidateRows(
  organizationId: string,
  prompt: string,
  keywords: string[],
) {
  const keywordSlice = keywords.slice(0, 10);
  const titleSearchTerms = Array.from(
    new Set([
      ...extractPromptPhrases(prompt),
      ...extractSalientPromptTerms(prompt, keywords).filter(
        (term) => term.length >= 4,
      ),
    ]),
  ).slice(0, 8);
  const keywordTake = Math.max(
    28,
    Math.min(QUERY_CANDIDATE_LIMIT, keywordSlice.length * 10 || 32),
  );
  const titleTake = Math.max(
    20,
    Math.min(88, titleSearchTerms.length * 10 || 28),
  );
  const recentTake = prompt ? 48 : 24;
  const rowSelect = {
    id: true,
    organizationId: true,
    userId: true,
    sourceType: true,
    sourceId: true,
    chunkKey: true,
    title: true,
    summary: true,
    content: true,
    keywords: true,
    metadata: true,
    contentHash: true,
    sourceUpdatedAt: true,
    updatedAt: true,
  } as const;

  const [keywordRows, titleRows, recentRows] = await Promise.all([
    keywordSlice.length
      ? prismaAny.knowledgeIndexItem.findMany({
          where: {
            organizationId,
            keywords: {
              hasSome: keywordSlice,
            },
          },
          orderBy: { updatedAt: "desc" },
          take: keywordTake,
          select: rowSelect,
        })
      : Promise.resolve([]),
    titleSearchTerms.length
      ? prismaAny.knowledgeIndexItem.findMany({
          where: {
            organizationId,
            OR: titleSearchTerms.map((term) => ({
              title: {
                contains: term,
                mode: "insensitive",
              },
            })),
          },
          orderBy: { updatedAt: "desc" },
          take: titleTake,
          select: rowSelect,
        })
      : Promise.resolve([]),
    prismaAny.knowledgeIndexItem.findMany({
      where: { organizationId },
      orderBy: { updatedAt: "desc" },
      take: recentTake,
      select: rowSelect,
    }),
  ]);

  const map = new Map<string, IndexRow>();
  for (const row of [...titleRows, ...keywordRows, ...recentRows] as Array<
    Record<string, unknown>
  >) {
    const key = `${row.sourceType}:${row.sourceId}:${row.chunkKey}`;
    map.set(key, {
      id: String(row.id),
      organizationId: String(row.organizationId),
      userId: row.userId ? String(row.userId) : null,
      sourceType: String(row.sourceType) as KnowledgeSourceType,
      sourceId: String(row.sourceId),
      chunkKey: String(row.chunkKey),
      title: String(row.title),
      summary: row.summary ? String(row.summary) : null,
      content: String(row.content || ""),
      keywords: Array.isArray(row.keywords) ? (row.keywords as string[]) : [],
      metadata:
        row.metadata && typeof row.metadata === "object"
          ? (row.metadata as Record<string, unknown>)
          : null,
      contentHash: String(row.contentHash || ""),
      embedding: null,
      embeddingModel: null,
      sourceUpdatedAt: row.sourceUpdatedAt
        ? new Date(String(row.sourceUpdatedAt))
        : null,
      updatedAt: row.updatedAt ? new Date(String(row.updatedAt)) : undefined,
    });
  }

  return Array.from(map.values());
}

async function hydrateSemanticEmbeddings(
  rows: IndexRow[],
): Promise<Map<string, number[] | null>> {
  const targetIds = Array.from(
    new Set(rows.map((row) => row.id).filter(Boolean)),
  ).slice(0, SEMANTIC_SHORTLIST_LIMIT);
  if (!targetIds.length) {
    return new Map();
  }

  const records = await prismaAny.knowledgeIndexItem.findMany({
    where: {
      id: {
        in: targetIds,
      },
    },
    select: {
      id: true,
      embedding: true,
      embeddingModel: true,
      embeddingVersion: true,
    },
  });

  const byId = new Map<string, number[] | null>();
  for (const record of records as Array<Record<string, unknown>>) {
    const sameModel = String(record.embeddingModel || "") === EMBEDDING_MODEL;
    const sameVersion =
      Number(record.embeddingVersion || 0) === EMBEDDING_VERSION;
    byId.set(
      String(record.id),
      sameModel && sameVersion && Array.isArray(record.embedding)
        ? (record.embedding as number[])
        : null,
    );
  }

  return byId;
}

export async function retrieveKnowledgeForPrompt(options: {
  organizationId: string | null;
  prompt: string;
  limit?: number;
}): Promise<MediaKnowledgeRetrievalResult> {
  const organizationId = String(options.organizationId || "").trim();
  if (!organizationId) {
    return {
      references: [],
      knowledgeContext: "",
      availableBookCount: 0,
      availableDocumentCount: 0,
      availableMemberCount: 0,
      availableStudentCount: 0,
      availableGeneratedMediaCount: 0,
      availableScheduleCount: 0,
      availableWhiteboardCount: 0,
      availableAssetCount: 0,
      totalIndexedItems: 0,
      indexSummary: {
        totalIndexedItems: 0,
        embeddingsEnabled: false,
        sourceCounts: {},
      },
    };
  }

  const prompt = String(options.prompt || "").trim();
  const limit = Math.max(
    1,
    Math.min(12, Number(options.limit || QUERY_REFERENCE_LIMIT)),
  );
  const retrievalCacheKey = getRetrievalCacheKey(organizationId, prompt, limit);
  const cachedRetrieval = retrievalCache.get(retrievalCacheKey);
  if (cachedRetrieval && cachedRetrieval.expiresAt > Date.now()) {
    return cachedRetrieval.value;
  }

  const indexSummary = await ensureKnowledgeIndexFresh(organizationId);
  const keywords = extractPromptKeywords(prompt);
  const candidates = await fetchCandidateRows(organizationId, prompt, keywords);
  const intent = classifyIntent(prompt);
  const preliminaryLexical = candidates.map((row) => ({
    row,
    lexicalScore: computeLexicalScore(row, prompt, keywords),
  }));
  const usefulLexicalHits = preliminaryLexical.filter(
    (entry) => entry.lexicalScore > 0,
  ).length;
  const strongestLexicalHit = preliminaryLexical.reduce(
    (strongest, entry) => Math.max(strongest, entry.lexicalScore),
    0,
  );
  const shouldUseSemantic =
    Boolean(prompt) &&
    embeddingsConfiguredAndAvailable() &&
    (keywords.length >= 2 || prompt.length >= 18) &&
    // For people queries with strong lexical signal, skip semantic to save latency;
    // otherwise always try — semantic catches concept matches keywords miss
    (!intent.people ||
      usefulLexicalHits < Math.min(4, limit) ||
      strongestLexicalHit < 10) &&
    (usefulLexicalHits < Math.min(5, limit) || strongestLexicalHit < 10);
  const queryEmbedding = shouldUseSemantic ? await embedQuery(prompt) : null;
  const semanticEmbeddings =
    queryEmbedding && shouldUseSemantic
      ? await hydrateSemanticEmbeddings(
          preliminaryLexical
            .sort((left, right) => right.lexicalScore - left.lexicalScore)
            .slice(0, SEMANTIC_SHORTLIST_LIMIT)
            .map((entry) => entry.row),
        )
      : new Map<string, number[] | null>();

  const scored = preliminaryLexical
    .map(({ row, lexicalScore }) => {
      const semanticScore =
        queryEmbedding && Array.isArray(semanticEmbeddings.get(row.id))
          ? Math.max(
              0,
              cosineSimilarity(
                queryEmbedding,
                semanticEmbeddings.get(row.id) as number[],
              ),
            )
          : 0;
      const freshnessBoost = row.updatedAt
        ? Math.max(
            0,
            2 -
              (Date.now() - row.updatedAt.getTime()) /
                (1000 * 60 * 60 * 24 * 7),
          )
        : 0;
      // Semantic weight raised: cosine similarity on Gemini embeddings is highly reliable
      // for concept-level matching; lexical alone misses paraphrased or Hindi prompts
      const score =
        lexicalScore +
        semanticScore * 30 +
        getSourceBoost(row.sourceType, prompt) +
        freshnessBoost;

      return {
        ...row,
        score,
        lexicalScore,
        semanticScore,
      } satisfies RetrievalScoredRow;
    })
    .sort((left, right) => {
      const scoreDelta = right.score - left.score;
      if (Math.abs(scoreDelta) > 4) return scoreDelta;
      const priorityDelta =
        getSourcePriority(left.sourceType, prompt) -
        getSourcePriority(right.sourceType, prompt);
      if (priorityDelta !== 0) return priorityDelta;
      if (right.score !== left.score) return right.score - left.score;
      return (
        (right.updatedAt?.getTime() || 0) - (left.updatedAt?.getTime() || 0)
      );
    });

  const perSourceCount = new Map<string, number>();
  const perSourceTypeCount = new Map<KnowledgeSourceType, number>();
  const references: MediaKnowledgeReference[] = [];

  for (const row of scored) {
    const hasRetrievalSignal =
      !prompt || row.lexicalScore > 0 || row.semanticScore >= 0.28;
    if (!hasRetrievalSignal) continue;

    const sourceKey = `${row.sourceType}:${row.sourceId}`;
    const usedCount = perSourceCount.get(sourceKey) || 0;
    if (usedCount >= 2) continue;
    const typeCount = perSourceTypeCount.get(row.sourceType) || 0;
    if (typeCount >= getSourceTypeCap(row.sourceType, prompt)) continue;

    if (prompt && row.score <= 0.4 && references.length >= 2) {
      continue;
    }

    perSourceCount.set(sourceKey, usedCount + 1);
    perSourceTypeCount.set(row.sourceType, typeCount + 1);
    references.push({
      citationId: buildSourceId(references.length),
      type: sourceTypeToReferenceType(row.sourceType),
      title: row.title,
      summary: buildReferenceSummary(row, prompt),
      sourceType: row.sourceType,
      sourceId: row.sourceId,
      score: Number(row.score.toFixed(2)),
      updatedAt: row.updatedAt?.toISOString(),
      metadata: row.metadata || undefined,
    });

    if (references.length >= limit) break;
  }

  const sourceCounts = indexSummary.sourceCounts || {};
  const result = {
    references,
    knowledgeContext: buildPromptContext(references, prompt),
    availableBookCount: Number(sourceCounts.BOOK || 0),
    availableDocumentCount: Number(sourceCounts.DOCUMENT || 0),
    availableMemberCount: Number(sourceCounts.MEMBER || 0),
    availableStudentCount: Number(sourceCounts.STUDENT || 0),
    availableAcademicCount: Number(sourceCounts.ACADEMIC || 0),
    availableOmrCount: Number(sourceCounts.OMR || 0),
    availableGeneratedMediaCount: Number(sourceCounts.GENERATED_MEDIA || 0),
    availableScheduleCount: Number(sourceCounts.MEDIA_SCHEDULE || 0),
    availableWhiteboardCount: Number(sourceCounts.WHITEBOARD || 0),
    availableAssetCount: Number(sourceCounts.ASSET || 0),
    totalIndexedItems: indexSummary.totalIndexedItems,
    indexSummary,
  };
  retrievalCache.set(retrievalCacheKey, {
    expiresAt: Date.now() + RETRIEVAL_CACHE_TTL_MS,
    value: result,
  });
  return result;
}

export async function upsertWhiteboardSnapshot(
  input: WhiteboardSnapshotUpsertInput,
) {
  if (!prismaAny.whiteboardSnapshot?.upsert) return null;

  const snapshot = await prismaAny.whiteboardSnapshot.upsert({
    where: {
      userId_storageKey: {
        userId: input.userId,
        storageKey: input.storageKey,
      },
    },
    update: {
      organizationId: input.organizationId || null,
      documentId: input.documentId || null,
      title: input.title || null,
      documentTitle: input.documentTitle || null,
      pageNumber: Math.max(1, Number(input.pageNumber || 1)),
      numPages: input.numPages ? Math.max(1, Number(input.numPages)) : null,
      summary: input.summary || null,
      contentText: input.contentText || null,
      snapshotMeta: input.snapshotMeta || null,
    },
    create: {
      organizationId: input.organizationId || null,
      userId: input.userId,
      documentId: input.documentId || null,
      storageKey: input.storageKey,
      title: input.title || null,
      documentTitle: input.documentTitle || null,
      pageNumber: Math.max(1, Number(input.pageNumber || 1)),
      numPages: input.numPages ? Math.max(1, Number(input.numPages)) : null,
      summary: input.summary || null,
      contentText: input.contentText || null,
      snapshotMeta: input.snapshotMeta || null,
    },
  });

  return snapshot;
}

export {
  buildPromptContext as buildKnowledgePromptContext,
  isPromotionalCreativePrompt,
};
