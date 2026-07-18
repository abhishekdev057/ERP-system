import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { KnowledgeManagerClient } from "./client";
import { PageShell } from "@/components/ui/PageShell";

export default async function OrgKnowledgePage() {
    const session = await getServerSession(authOptions);
    const orgId = (session?.user as any)?.organizationId;

    if (!orgId) {
        return (
            <PageShell>
                <div className="flex h-64 items-center justify-center text-slate-500 text-sm">
                    Organization not found.
                </div>
            </PageShell>
        );
    }

    const [state, org] = await Promise.all([
        prisma.knowledgeIndexState.findUnique({ where: { organizationId: orgId } }),
        prisma.organization.findUnique({
            where: { id: orgId },
            select: {
                id: true,
                name: true,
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
    ]);

    const [whiteboardCount, completedAssetCount, indexItems, sourceRows] = await Promise.all([
        (async () => {
            try {
                return await (prisma as any).whiteboardSnapshot.count({ where: { organizationId: orgId } });
            } catch { return 0; }
        })(),
        prisma.storedAsset.count({ where: { organizationId: orgId, status: "COMPLETE" } }),
        (prisma as any).knowledgeIndexItem.findMany({
            where: { organizationId: orgId },
            orderBy: { updatedAt: "desc" },
            take: 200,
            select: {
                sourceType: true,
                sourceId: true,
                title: true,
                chunkKey: true,
                updatedAt: true,
                embedding: true,
            },
        }) as Promise<Array<{ sourceType: string; sourceId: string; title: string; chunkKey: string; updatedAt: Date; embedding: unknown }>>,
        (prisma as any).knowledgeIndexItem.findMany({
            where: { organizationId: orgId },
            select: { sourceType: true, sourceId: true, embedding: true },
        }) as Promise<Array<{ sourceType: string; sourceId: string; embedding: unknown }>>,
    ]);

    const indexedSources = new Map<string, Set<string>>();
    const embeddedSources = new Map<string, Set<string>>();
    for (const row of sourceRows) {
        const indexed = indexedSources.get(row.sourceType) || new Set<string>();
        indexed.add(row.sourceId);
        indexedSources.set(row.sourceType, indexed);
        if (Array.isArray(row.embedding)) {
            const embedded = embeddedSources.get(row.sourceType) || new Set<string>();
            embedded.add(row.sourceId);
            embeddedSources.set(row.sourceType, embedded);
        }
    }
    const sourceStats = Object.fromEntries(
        Array.from(new Set([...Array.from(indexedSources.keys()), ...Array.from(embeddedSources.keys())])).map((type) => [type, {
            indexedCount: indexedSources.get(type)?.size || 0,
            withEmbedding: embeddedSources.get(type)?.size || 0,
        }])
    );

    return (
        <KnowledgeManagerClient
            orgName={org?.name || ""}
            ragSourceExclusions={org?.ragSourceExclusions || []}
            state={state ? {
                status: String(state.status || "idle"),
                itemCount: Number(state.itemCount || 0),
                embeddingsEnabled: Boolean(state.embeddingsEnabled),
                lastSuccessfulSyncAt: state.lastSuccessfulSyncAt?.toISOString() ?? null,
                lastFullSyncAt: state.lastFullSyncAt?.toISOString() ?? null,
                lastSourceUpdateAt: state.lastSourceUpdateAt?.toISOString() ?? null,
                lastError: state.lastError ?? null,
            } : null}
            totalCounts={{
                ORGANIZATION: 1,
                MEMBER: org?._count.users ?? 0,
                STUDENT: org?._count.students ?? 0,
                BOOK: org?._count.books ?? 0,
                DOCUMENT: org?._count.pdfDocuments ?? 0,
                GENERATED_MEDIA: org?._count.generatedMedia ?? 0,
                MEDIA_SCHEDULE: org?._count.mediaScheduleItems ?? 0,
                WHITEBOARD: whiteboardCount,
                ASSET: completedAssetCount,
            }}
            sourceStats={sourceStats}
            indexItems={indexItems.map((item) => ({
                sourceType: item.sourceType,
                sourceId: item.sourceId,
                title: item.title,
                chunkKey: item.chunkKey,
                updatedAt: item.updatedAt.toISOString(),
                hasEmbedding: Array.isArray(item.embedding),
            }))}
        />
    );
}
