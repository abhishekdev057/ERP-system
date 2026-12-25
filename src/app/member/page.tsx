import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppTile } from "@/components/home/AppTile";
import { HomeGreeting } from "@/components/home/HomeGreeting";
import { TodayStrip } from "@/components/home/TodayStrip";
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
    <PageShell width="wide" className="nx-home">
      <header className="page-header">
        <HomeGreeting name={user.name} place={user.organizationName || `${personaLabel} workspace`} />
      </header>

      <TodayStrip tools={grantedToolIds} />

      <section aria-labelledby="your-apps">
        <div className="nx-lane-heading">
          <h2 id="your-apps">Your apps</h2>
        </div>
        {grantedTools.length > 0 ? (
          <div className="nx-app-grid">
            {grantedTools.map((tool) => (
              <AppTile
                key={tool.id}
                id={tool.id}
                name={tool.shortLabel}
                description={tool.description}
                href={tool.route}
                note={!tool.route ? "Coming soon" : tool.status === "beta" ? "Beta" : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="nx-empty-state flex flex-col items-center px-6 py-14 text-center">
            <h3 className="text-lg font-semibold text-ink">No apps assigned yet</h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              Your organization admin chooses which apps you can open. Ask them to assign the ones you need.
            </p>
          </div>
        )}
      </section>

      {suggestedTools.length > 0 ? (
        <p className="text-sm leading-6 text-slate-500">
          Other {personaLabel.toLowerCase()}s often use {suggestedTools.map((tool) => tool.shortLabel).join(", ")}. Your admin can turn these on.
        </p>
      ) : null}
    </PageShell>
  );
}
