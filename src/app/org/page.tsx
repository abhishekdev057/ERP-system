import { getServerSession } from "next-auth";
import {
    BookOpen,
    Brain,
    Building2,
    CheckCircle2,
    FileText,
    MapPin,
    ShieldCheck,
    Sparkles,
    Users,
    WifiOff,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    buildOrganizationAiContext,
    computeOrganizationProfileCompletion,
} from "@/lib/organization-profile";
import { TOOL_REGISTRY, normalizeToolIds } from "@/lib/tool-registry";
import { PageSection, PageShell } from "@/components/ui/PageShell";

function OrgOfflineState({ reason }: { reason: "network" | "not_found" }) {
    return (
        <PageShell>
            <PageSection padding="lg" tone="premium">
                <div className="flex max-w-md flex-col items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                        {reason === "network" ? <WifiOff className="h-6 w-6 text-slate-500" /> : <Building2 className="h-6 w-6 text-slate-500" />}
                    </div>
                    <div>
                        <h1 className="heading-xl">{reason === "network" ? "Unable to reach the database" : "Organization not found"}</h1>
                        <p className="mt-3 text-sm leading-relaxed text-muted">
                            {reason === "network"
                                ? "The organization record is temporarily unavailable. Refresh this page in a moment."
                                : "This account is not linked to an organization. Contact the system administrator if this continues."}
                        </p>
                    </div>
                </div>
            </PageSection>
        </PageShell>
    );
}

export default async function OrgOverviewPage() {
    const session = await getServerSession(authOptions);
    const orgId = session?.user?.organizationId;
    let org: any = null;

    try {
        org = await prisma.organization.findUnique({
            where: { id: orgId || undefined },
            include: {
                _count: { select: { users: true, pdfDocuments: true, books: true, generatedMedia: true } },
            },
        });
    } catch (error) {
        console.warn("[org/page] Database unreachable:", (error as Error).message);
        return <OrgOfflineState reason="network" />;
    }

    if (!org) return <OrgOfflineState reason="not_found" />;

    const profileCompletion = computeOrganizationProfileCompletion(org);
    const aiContextPreview = buildOrganizationAiContext({
        name: org.name,
        orgType: org.orgType,
        tagline: org.tagline,
        description: org.description,
        location: org.location || org.city,
        audienceSummary: org.audienceSummary,
        boards: org.boards,
        classLevels: org.classLevels,
        subjects: org.subjects,
        languages: org.languages,
        documentTypes: org.documentTypes,
        workflowNeeds: org.workflowNeeds,
        creativeNeeds: org.creativeNeeds,
        aiGoals: org.aiGoals,
        brandTone: org.brandTone,
        notesForAI: org.notesForAI,
    });
    const allowedTools = normalizeToolIds(org.allowedTools);
    const enabledTools = TOOL_REGISTRY.filter((tool) => allowedTools.includes(tool.id));

    return (
        <PageShell className="nx-org-overview">
            <header className="nx-org-identity">
                {org.logo ? (
                    <img src={org.logo} alt={org.name} />
                ) : (
                    <span className="nx-org-logo-placeholder"><Building2 aria-hidden="true" /></span>
                )}
                <div>
                    <h1>{org.name}</h1>
                    <p>{org.tagline || org.description || "Organization workspace and operating context."}</p>
                    <div className="nx-org-meta">
                        {org.orgType ? <span>{org.orgType}</span> : null}
                        {(org.location || org.city) ? <span><MapPin aria-hidden="true" /> {org.location || org.city}</span> : null}
                        <span><ShieldCheck aria-hidden="true" /> ID {org.id}</span>
                    </div>
                </div>
            </header>

            <section className="nx-org-facts" aria-label="Organization summary">
                <article>
                    <Users aria-hidden="true" />
                    <span>Members</span>
                    <strong>{org._count.users}</strong>
                    <p>People working inside this organization.</p>
                </article>
                <article>
                    <FileText aria-hidden="true" />
                    <span>Documents</span>
                    <strong>{org._count.pdfDocuments}</strong>
                    <p>Saved document and extraction records.</p>
                </article>
                <article>
                    <BookOpen aria-hidden="true" />
                    <span>Books</span>
                    <strong>{org._count.books}</strong>
                    <p>Curriculum and reference books.</p>
                </article>
                <article>
                    <Sparkles aria-hidden="true" />
                    <span>Generated media</span>
                    <strong>{org._count.generatedMedia}</strong>
                    <p>Creative outputs stored for reuse.</p>
                </article>
            </section>

            <div className="nx-org-overview-grid">
                <section className="surface nx-org-context">
                    <header>
                        <div>
                            <h2>Organization context</h2>
                            <p>The shared context applied across AI-assisted workspaces.</p>
                        </div>
                    </header>
                    <pre>{aiContextPreview || "Organization context is still being completed."}</pre>
                </section>

                <aside className="surface nx-org-readiness">
                    <header>
                        <div>
                            <h2>Profile readiness</h2>
                            <p>Coverage of the organization details used across the platform.</p>
                        </div>
                    </header>
                    <strong>{profileCompletion.percent}%</strong>
                    <div className="nx-progress-track"><span style={{ width: `${profileCompletion.percent}%` }} /></div>
                    <p>{profileCompletion.completed} of {profileCompletion.total} organization context blocks are complete.</p>
                </aside>
            </div>

            <section className="surface nx-org-coverage">
                <header>
                    <div>
                        <h2>Workspace coverage</h2>
                        <p>Product areas currently assigned by the system administrator.</p>
                    </div>
                    <span>{enabledTools.length} available</span>
                </header>
                <div>
                    {enabledTools.map((tool) => (
                        <article key={tool.id}>
                            <CheckCircle2 aria-hidden="true" />
                            <span>
                                <strong>{tool.id === "library" ? "Books" : tool.shortLabel}</strong>
                                <small>{tool.description}</small>
                            </span>
                        </article>
                    ))}
                </div>
            </section>

            <section className="surface" style={{ padding: "1.25rem 1.5rem" }}>
                <header style={{ marginBottom: "0.75rem" }}>
                    <div>
                        <h2 style={{ fontSize: "0.9rem", fontWeight: 700 }}>AI Knowledge Base</h2>
                        <p style={{ fontSize: "0.75rem", color: "#6b7280" }}>Manage what data the AI uses when generating content for your institute.</p>
                    </div>
                </header>
                <a
                    href="/org/knowledge"
                    className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-[12px] font-bold text-violet-700 transition hover:bg-violet-100"
                >
                    <Brain className="h-4 w-4" />
                    Open Knowledge Manager →
                </a>
            </section>
        </PageShell>
    );
}
