"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowRight, Braces, Search } from "lucide-react";
import { AppTile } from "@/components/home/AppTile";
import { HomeGreeting } from "@/components/home/HomeGreeting";
import { TodayStrip } from "@/components/home/TodayStrip";
import { PageShell } from "@/components/ui/PageShell";
import { APP_LANES, getAccessibleApps, type AppLaneId } from "@/lib/app-registry";

type LaneFilter = "all" | AppLaneId;

type CustomBuildApp = {
    id: string;
    name: string;
    description: string | null;
    projectType: string;
    updatedAt: string;
};

const NO_TOOLS: string[] = [];

export default function CommandCenterPage() {
    const { data: session, status } = useSession();
    const [query, setQuery] = useState("");
    const [laneFilter, setLaneFilter] = useState<LaneFilter>("all");
    const [customApps, setCustomApps] = useState<CustomBuildApp[]>([]);
    const deferredQuery = useDeferredValue(query.trim().toLowerCase());
    const role = session?.user?.role;
    const allowedTools = session?.user?.allowedTools;

    useEffect(() => {
        if (status !== "authenticated") return;
        fetch("/api/custom-apps")
            .then((response) => response.ok ? response.json() : { apps: [] })
            .then((payload) => setCustomApps(payload.apps || []))
            .catch(() => setCustomApps([]));
    }, [status]);

    const accessibleApps = useMemo(
        () => getAccessibleApps(allowedTools, { systemAdmin: role === "SYSTEM_ADMIN" })
            .filter((app) => app.tool.kind === "software"),
        [role, allowedTools]
    );

    const filteredApps = useMemo(() => {
        return accessibleApps.filter((app) => {
            if (laneFilter !== "all" && app.lane !== laneFilter) return false;
            if (!deferredQuery) return true;
            const haystack = [
                app.name,
                app.shortName,
                app.description,
                ...app.capabilities,
                ...app.keywords,
            ].join(" ").toLowerCase();
            return haystack.includes(deferredQuery);
        });
    }, [accessibleApps, deferredQuery, laneFilter]);

    const lanes = APP_LANES.filter((lane) => accessibleApps.some((app) => app.lane === lane.id));
    const visibleLanes = lanes
        .map((lane) => ({ ...lane, apps: filteredApps.filter((app) => app.lane === lane.id) }))
        .filter((lane) => lane.apps.length > 0);
    const visibleCustomApps = laneFilter === "all"
        ? customApps.filter((app) => !deferredQuery || `${app.name} ${app.description || ""}`.toLowerCase().includes(deferredQuery))
        : [];

    if (status === "loading") {
        return (
            <PageShell width="wide" aria-busy="true">
                <div className="h-16 w-72 max-w-full animate-pulse rounded-xl bg-parchment-deep" />
                <div className="nx-app-grid mt-8">
                    {Array.from({ length: 8 }).map((_, index) => (
                        <div key={index} className="h-24 animate-pulse rounded-2xl bg-parchment-deep" />
                    ))}
                </div>
            </PageShell>
        );
    }

    return (
        <PageShell width="wide" className="nx-home">
            <header className="page-header">
                <HomeGreeting name={session?.user?.name} place={session?.user?.organizationName} />
                {role === "ORG_ADMIN" ? (
                    <Link href="/org/build-studio" className="btn btn-secondary">
                        <Braces className="h-4 w-4" aria-hidden="true" />
                        Build a custom app
                    </Link>
                ) : null}
            </header>

            {role !== "SYSTEM_ADMIN" ? <TodayStrip tools={allowedTools ?? NO_TOOLS} /> : null}

            {accessibleApps.length > 0 ? (
                <div className="nx-home-filter">
                    <label>
                        <Search aria-hidden="true" />
                        <span className="sr-only">Find an app</span>
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Find an app, like “fees” or “poll”"
                        />
                    </label>
                    {lanes.length > 1 ? (
                        <div className="nx-segments" role="group" aria-label="Show">
                            <button type="button" aria-pressed={laneFilter === "all"} onClick={() => setLaneFilter("all")}>All</button>
                            {lanes.map((lane) => (
                                <button key={lane.id} type="button" aria-pressed={laneFilter === lane.id} onClick={() => setLaneFilter(lane.id)}>
                                    {lane.shortLabel}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>
            ) : null}

            {visibleCustomApps.length ? (
                <section aria-labelledby="lane-custom">
                    <div className="nx-lane-heading">
                        <h2 id="lane-custom">Built by your institute</h2>
                        {role === "ORG_ADMIN" ? <Link href="/org/build-studio">Manage</Link> : null}
                    </div>
                    <div className="nx-app-grid">
                        {visibleCustomApps.map((app) => (
                            <AppTile key={app.id} id="custom" name={app.name} description={app.description || "Made in Build Studio"} href={`/custom-apps/${app.id}`} />
                        ))}
                    </div>
                </section>
            ) : null}

            {visibleLanes.map((lane) => (
                <section key={lane.id} aria-labelledby={`lane-${lane.id}`}>
                    <div className="nx-lane-heading">
                        <h2 id={`lane-${lane.id}`}>{lane.shortLabel}</h2>
                    </div>
                    <div className="nx-app-grid">
                        {lane.apps.map((app) => (
                            <AppTile
                                key={app.id}
                                id={app.id}
                                name={app.name}
                                description={app.description}
                                href={app.route}
                                note={app.status === "beta" ? "Beta" : undefined}
                            />
                        ))}
                    </div>
                </section>
            ))}

            {visibleLanes.length === 0 && visibleCustomApps.length === 0 ? (
                <section className="nx-empty-state flex flex-col items-center px-6 py-14 text-center">
                    <h2 className="text-xl font-semibold text-ink">
                        {accessibleApps.length === 0 ? "No apps assigned yet" : "No app matches that"}
                    </h2>
                    <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                        {accessibleApps.length === 0
                            ? "Your organization admin chooses which apps you can open. Ask them to assign the ones you need."
                            : "Try a different word, or show every app again."}
                    </p>
                    {accessibleApps.length > 0 ? (
                        <button type="button" className="btn btn-secondary mt-5" onClick={() => { setQuery(""); setLaneFilter("all"); }}>
                            Show all apps
                        </button>
                    ) : role === "ORG_ADMIN" ? (
                        <Link href="/org/tools" className="btn btn-primary mt-5">
                            Open access control
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    ) : null}
                </section>
            ) : null}
        </PageShell>
    );
}
