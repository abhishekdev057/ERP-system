import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    syncKnowledgeIndexForOrganization,
    invalidateKnowledgeIndexCachesForOrganization,
} from "@/lib/knowledge-index";

const VALID_SOURCE_TYPES = [
    "ORGANIZATION",
    "MEMBER",
    "STUDENT",
    "BOOK",
    "DOCUMENT",
    "GENERATED_MEDIA",
    "MEDIA_SCHEDULE",
    "WHITEBOARD",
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

    const [state, org, allTypeAndSourceRows, sampleItems] = await Promise.all([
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

    let body: { action?: string; exclusions?: string[] };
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
