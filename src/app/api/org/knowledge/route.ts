import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    syncKnowledgeIndexForOrganization,
    invalidateKnowledgeIndexCachesForOrganization,
    retrieveKnowledgeForPrompt,
} from "@/lib/knowledge-index";
import { buildGroundedPrompt, GEMINI_TEXT_FALLBACK_MODEL, GEMINI_TEXT_MODEL } from "@/lib/gemini-policy";
import { recordGeminiUsage } from "@/lib/gemini-usage";

const VALID_SOURCE_TYPES = [
    "ORGANIZATION",
    "MEMBER",
    "STUDENT",
    "BOOK",
    "DOCUMENT",
    "GENERATED_MEDIA",
    "MEDIA_SCHEDULE",
    "WHITEBOARD",
    "ASSET",
] as const;

async function requireOrgAdmin() {
    const session = await getServerSession(authOptions);
    const user = session?.user as { role?: string; organizationId?: string } | undefined;
    if (!user || user.role !== "ORG_ADMIN" || !user.organizationId) return null;
    return { organizationId: user.organizationId };
}

// GET — full knowledge status: index state + per-source breakdown + sample items
export async function GET() {
    const auth = await requireOrgAdmin();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { organizationId } = auth;

    const [state, org, allTypeAndSourceRows, sampleItems, completedAssetCount] = await Promise.all([
        prisma.knowledgeIndexState.findUnique({
            where: { organizationId },
        }),
        prisma.organization.findUnique({
            where: { id: organizationId },
            select: {
                ragSourceExclusions: true,
                _count: {
                    select: {
                        users: true,
                        students: true,
                        books: true,
                        pdfDocuments: true,
                        generatedMedia: true,
                        mediaScheduleItems: true,
                        storedAssets: true,
                    },
                },
            },
        }),
        // Every indexed row's type/source/embedding presence, org-wide — used to
        // compute accurate per-type counts. Must NOT be capped: with many chunks
        // per source (e.g. one PDF split into dozens of chunks), a `take`-limited
        // sample skews toward whichever source type happens to sort first and
        // starves the others down to a reported 0, even though they're fully
        // indexed.
        (prisma as any).knowledgeIndexItem.findMany({
            where: { organizationId },
            select: { sourceType: true, sourceId: true, embedding: true },
        }) as Promise<Array<{ sourceType: string; sourceId: string; embedding: unknown }>>,
        // Small recent sample per type, for the UI preview list only.
        (prisma as any).knowledgeIndexItem.findMany({
            where: { organizationId },
            orderBy: { updatedAt: "desc" },
            take: 120,
            select: {
                sourceType: true,
                sourceId: true,
                title: true,
                chunkKey: true,
                updatedAt: true,
            },
        }) as Promise<Array<{ sourceType: string; sourceId: string; title: string; chunkKey: string; updatedAt: Date }>>,
        prisma.storedAsset.count({ where: { organizationId, status: "COMPLETE" } }),
    ]);

    // Build per-source-type unique source counts (distinct sourceIds) from the
    // full, uncapped row set.
    const uniqueByType: Record<string, Set<string>> = {};
    const withEmbeddingByType: Record<string, Set<string>> = {};

    for (const item of allTypeAndSourceRows) {
        const t = item.sourceType;
        if (!uniqueByType[t]) uniqueByType[t] = new Set();
        uniqueByType[t].add(item.sourceId);

        if (Array.isArray(item.embedding)) {
            if (!withEmbeddingByType[t]) withEmbeddingByType[t] = new Set();
            withEmbeddingByType[t].add(item.sourceId);
        }
    }

    // The preview sample can legitimately skip whole source types (it's only
    // the 120 most recently touched rows), so build it separately from counts.
    const samplesByType: Record<string, Array<{ sourceId: string; title: string; indexedAt: string }>> = {};
    for (const item of sampleItems) {
        const t = item.sourceType;
        if (!samplesByType[t]) samplesByType[t] = [];
        if (item.chunkKey === "base" || item.chunkKey.endsWith("_1")) {
            if (samplesByType[t].length < 8) {
                samplesByType[t].push({
                    sourceId: item.sourceId,
                    title: item.title,
                    indexedAt: item.updatedAt.toISOString(),
                });
            }
        }
    }

    const whiteboardCount = await (async () => {
        try {
            return await (prisma as any).whiteboardSnapshot.count({ where: { organizationId } });
        } catch { return 0; }
    })();

    const totalCounts: Record<string, number> = {
        ORGANIZATION: 1,
        MEMBER: org?._count.users ?? 0,
        STUDENT: org?._count.students ?? 0,
        BOOK: org?._count.books ?? 0,
        DOCUMENT: org?._count.pdfDocuments ?? 0,
        GENERATED_MEDIA: org?._count.generatedMedia ?? 0,
        MEDIA_SCHEDULE: org?._count.mediaScheduleItems ?? 0,
        WHITEBOARD: whiteboardCount,
        ASSET: completedAssetCount,
    };

    const sources = VALID_SOURCE_TYPES.map((type) => ({
        type,
        totalCount: totalCounts[type] ?? 0,
        indexedCount: uniqueByType[type]?.size ?? 0,
        withEmbedding: withEmbeddingByType[type]?.size ?? 0,
        excluded: (org?.ragSourceExclusions ?? []).includes(type),
        samples: samplesByType[type] ?? [],
    }));

    return NextResponse.json({
        state: state
            ? {
                  status: state.status,
                  itemCount: state.itemCount,
                  embeddingsEnabled: state.embeddingsEnabled,
                  lastFullSyncAt: state.lastFullSyncAt?.toISOString() ?? null,
                  lastSuccessfulSyncAt: state.lastSuccessfulSyncAt?.toISOString() ?? null,
                  lastSourceUpdateAt: state.lastSourceUpdateAt?.toISOString() ?? null,
                  lastError: state.lastError ?? null,
              }
            : null,
        sources,
        ragSourceExclusions: org?.ragSourceExclusions ?? [],
    });
}

// POST — actions: resync | set-exclusions
export async function POST(request: NextRequest) {
    const auth = await requireOrgAdmin();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { organizationId } = auth;

    let body: { action?: string; exclusions?: string[]; query?: string };
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    if (body.action === "resync") {
        invalidateKnowledgeIndexCachesForOrganization(organizationId);
        try {
            const summary = await syncKnowledgeIndexForOrganization(organizationId);
            return NextResponse.json({ ok: true, summary });
        } catch (error) {
            return NextResponse.json({ error: "Sync failed", detail: String(error) }, { status: 500 });
        }
    }

    if (body.action === "query") {
        const query = String(body.query || "").replace(/\s+/g, " ").trim();
        if (query.length < 2 || query.length > 600) {
            return NextResponse.json({ error: "Ask a question between 2 and 600 characters." }, { status: 400 });
        }

        const retrieval = await retrieveKnowledgeForPrompt({ organizationId, prompt: query, limit: 10 });
        const references = retrieval.references.map((reference) => ({
            citationId: reference.citationId,
            type: reference.type,
            title: reference.title,
            summary: reference.summary,
            sourceId: reference.sourceId,
            score: reference.score,
            href: typeof reference.metadata?.href === "string"
                ? reference.metadata.href
                : reference.type === "student"
                    ? "/content-studio/students"
                    : reference.type === "member"
                        ? "/content-studio/members"
                        : reference.type === "asset"
                            ? "/org/assets"
                            : null,
            photoUrl: typeof reference.metadata?.photoUrl === "string" ? reference.metadata.photoUrl : null,
            metadata: reference.metadata || null,
        }));

        if (!references.length) {
            return NextResponse.json({
                answer: "I could not find a matching record in the organization database. Try a name, student ID, phone number, filename, subject, class, or staff designation.",
                references: [],
                retrievalMode: "no_match",
            });
        }

        let answer = references
            .slice(0, 5)
            .map((reference) => `[${reference.citationId}] ${reference.title}: ${reference.summary}`)
            .join("\n");
        let retrievalMode = "retrieval";
        const apiKey = process.env.GEMINI_API_KEY?.trim();

        if (apiKey) {
            const prompt = buildGroundedPrompt({
                role: "You are Nexora's organization knowledge assistant.",
                context: retrieval.knowledgeContext,
                task: query,
                rules: [
                    "Answer in the user's language and keep it practical.",
                    "Every organization-specific statement must include its supporting [S#] citation.",
                    "Never expose or infer information that is absent from the retrieved sources.",
                    "If the sources only locate a file or photo but do not contain its contents, say that clearly and point to the source.",
                ],
                outputContract: "Return a concise plain-text answer. Do not use a markdown table.",
            });

            const genAI = new GoogleGenerativeAI(apiKey);
            for (const modelName of Array.from(new Set([GEMINI_TEXT_MODEL, GEMINI_TEXT_FALLBACK_MODEL]))) {
                try {
                    await recordGeminiUsage("assistant_chat");
                    const result = await genAI.getGenerativeModel({
                        model: modelName,
                        // Thinking tokens count towards this limit, so a tight cap cuts the answer off.
                        generationConfig: { maxOutputTokens: 4096 },
                    }).generateContent(prompt);
                    const generated = (await result.response).text().trim();
                    if (generated) {
                        answer = generated.slice(0, 6_000);
                        retrievalMode = "grounded_ai";
                        break;
                    }
                } catch (error) {
                    console.warn(`[org-knowledge] ${modelName} answer failed; using grounded fallback.`, error);
                }
            }
        }

        return NextResponse.json({ answer, references, retrievalMode });
    }

    if (body.action === "set-exclusions") {
        const exclusions = Array.isArray(body.exclusions)
            ? body.exclusions.filter((x): x is string => VALID_SOURCE_TYPES.includes(x as any))
            : [];

        await prisma.organization.update({
            where: { id: organizationId },
            data: { ragSourceExclusions: exclusions },
        });

        // Resync immediately so the index reflects the change
        invalidateKnowledgeIndexCachesForOrganization(organizationId);
        try {
            const summary = await syncKnowledgeIndexForOrganization(organizationId);
            return NextResponse.json({ ok: true, exclusions, summary });
        } catch {
            return NextResponse.json({ ok: true, exclusions, summary: null });
        }
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
