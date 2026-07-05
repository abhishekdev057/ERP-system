import Link from "next/link";
import { getServerSession } from "next-auth";
import { ArrowRight, ClipboardCheck, Clock3, Sparkles } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { authOptions } from "@/lib/auth";
import { APP_LANES, APP_REGISTRY, getAppsByLane } from "@/lib/app-registry";
import { normalizeToolIds } from "@/lib/tool-registry";

export default async function OrganizationWorkspacesPage() {
    const session = await getServerSession(authOptions);
    const allowed = new Set(normalizeToolIds(session?.user?.allowedTools || []));
    const availableCount = APP_REGISTRY.filter((app) => allowed.has(app.permission)).length;

    return (
        <div className="page-container page-container-wide nx-workspaces-page">
            <header className="page-header">
                <div>
                    <p className="section-kicker">App directory</p>
                    <h1>Your organization apps</h1>
                    <p>
                        See what is assigned, then open the dedicated app that owns the work.
                        Permissions stay app-specific.
                    </p>
                </div>
                <Link href="/content-studio" className="btn btn-primary">
                    Open Command Center
                </Link>
            </header>

            <div className="nx-workspace-hub">
                <section className="nx-workspace-lanes" aria-label="Organization apps">
                    {APP_LANES.map((lane) => {
                        const apps = getAppsByLane(lane.id);
                        return (
                            <div key={lane.id} className="nx-workspace-lane">
                                <header>
                                    <span><Sparkles aria-hidden="true" /></span>
                                    <div>
                                        <h2>{lane.label}</h2>
                                        <p>{lane.description}</p>
                                    </div>
                                </header>

                                <div className="nx-workspace-rows">
                                    {apps.map((app) => {
                                        const assigned = allowed.has(app.permission);
                                        if (assigned && app.route) {
                                            return (
                                                <Link key={app.id} href={app.route} className="nx-workspace-row">
                                                    <span className="nx-workspace-row-icon">
                                                        <AppIcon appId={app.id} />
                                                    </span>
                                                    <span className="nx-workspace-row-copy">
                                                        <strong>{app.name}</strong>
                                                        <small>{app.description}</small>
                                                    </span>
                                                    <span className="nx-workspace-state"><i /> Assigned</span>
                                                    <ArrowRight aria-hidden="true" />
                                                </Link>
                                            );
                                        }
                                        return (
                                            <div
                                                key={app.id}
                                                className="nx-workspace-row is-disabled"
                                                aria-disabled="true"
                                            >
                                                <span className="nx-workspace-row-icon">
                                                    <AppIcon appId={app.id} />
                                                </span>
                                                <span className="nx-workspace-row-copy">
                                                    <strong>{app.name}</strong>
                                                    <small>{app.description}</small>
                                                </span>
                                                <span className="nx-workspace-state">
                                                    {assigned ? <><Clock3 aria-hidden="true" /> Coming soon</> : "Not assigned"}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </section>

                <aside className="nx-workspace-context" aria-label="App access summary">
                    <div>
                        <span className="nx-context-icon"><Sparkles aria-hidden="true" /></span>
                        <h2>{availableCount} apps assigned</h2>
                        <p>Every assigned app has its own permission, data, and focused workflow.</p>
                    </div>
                    <div>
                        <span className="nx-context-icon"><ClipboardCheck aria-hidden="true" /></span>
                        <h2>One owner per action</h2>
                        <p>Create, edit, publish, and manage records inside the app responsible for them.</p>
                    </div>
                    <div className="nx-workspace-note">
                        <strong>Command Center rule</strong>
                        <p>
                            The Command Center helps you find and launch work. It does not duplicate
                            screens that already belong to an app.
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}
