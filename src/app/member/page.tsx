import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Sparkles,
  UserRound,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import {
  getPersonaLabel,
  getRoleHome,
  normalizeMemberPersona,
  PERSONA_TOOL_PRIORITIES,
  sortToolsForPersona,
} from "@/lib/access-control";
import { getToolById, normalizeToolIds } from "@/lib/tool-registry";
import { PageShell } from "@/components/ui/PageShell";

export const dynamic = "force-dynamic";

export default async function MemberHomePage() {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (!user) redirect("/auth/signin");
  if (user.role !== "MEMBER") redirect(getRoleHome(user.role));

  const persona = normalizeMemberPersona(user.designation);
  const personaLabel = getPersonaLabel(persona);
  const grantedToolIds = sortToolsForPersona(normalizeToolIds(user.allowedTools), persona);
  const grantedTools = grantedToolIds
    .map(getToolById)
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  const suggestedTools = PERSONA_TOOL_PRIORITIES[persona]
    .filter((toolId) => !grantedToolIds.includes(toolId))
    .map(getToolById)
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
    .slice(0, 4);

  return (
    <PageShell width="wide" className="space-y-6">
      <section className="surface p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 text-xs font-bold text-marigold-600">
              <Sparkles className="h-4 w-4" />
              {personaLabel} workspace
            </div>
            <h1 className="heading-xl">
              Good morning{user.name ? `, ${user.name.split(" ")[0]}` : ""}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Your organization, member persona, and assigned applications shape this workspace.
              Everything here is scoped to your account.
            </p>
          </div>

          <div className="surface-subtle p-4">
            <div className="flex items-center gap-3">
              <span className="nx-module-icon grid h-10 w-10 place-items-center rounded-xl">
                <UserRound className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-500">Access profile</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{personaLabel}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {grantedTools.length} application{grantedTools.length === 1 ? "" : "s"} assigned
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-950">Your applications</h2>
            <p className="mt-1 text-sm text-slate-500">Continue from the tools assigned by your organization.</p>
          </div>
        </div>

        {grantedTools.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {grantedTools.map((tool) => {
              const content = (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <span className="nx-module-icon grid h-10 w-10 place-items-center rounded-xl">
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <span className="pill px-2.5 py-1 text-[10px] font-bold uppercase">{tool.status}</span>
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-slate-900">{tool.shortLabel}</h3>
                  <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">{tool.description}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-marigold-600">
                    {tool.route ? "Open application" : "Assigned — coming soon"}
                    {tool.route ? <ArrowRight className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />}
                  </span>
                </>
              );

              return tool.route ? (
                <Link key={tool.id} href={tool.route} className="surface block p-5 transition hover:-translate-y-0.5 hover:border-marigold-200 hover:shadow-md">
                  {content}
                </Link>
              ) : (
                <article key={tool.id} className="surface p-5 opacity-75">{content}</article>
              );
            })}
          </div>
        ) : (
          <div className="nx-empty-state mt-4 flex flex-col items-center justify-center p-8 text-center">
            <h3 className="font-extrabold text-slate-900">No applications assigned yet</h3>
            <p className="mt-2 max-w-xl text-sm text-slate-500">
              Your organization admin can grant applications from People or Tool Access.
            </p>
          </div>
        )}
      </section>

      {suggestedTools.length > 0 ? (
        <section className="surface p-5">
          <h2 className="text-sm font-extrabold text-slate-900">Useful for {personaLabel.toLowerCase()}s</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestedTools.map((tool) => (
              <span key={tool.id} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                {tool.shortLabel}
              </span>
            ))}
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}
