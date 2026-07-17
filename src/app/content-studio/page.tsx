"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
    ArrowRight,
    ArrowUpRight,
    Braces,
    Check,
    Clock3,
    Command,
    LayoutGrid,
    Search,
    ShieldCheck,
    Sparkles,
    Waypoints,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { PageShell } from "@/components/ui/PageShell";
import {
    APP_LANES,
    getAccessibleApps,
    type AppLaneId,
    type NexoraApp,
} from "@/lib/app-registry";

type LaneFilter = "all" | AppLaneId;

type CustomBuildApp = {
    id: string;
    name: string;
    description: string | null;
    projectType: string;
    updatedAt: string;
};

function AppCard({ app }: { app: NexoraApp }) {
    const isPlanned = app.status === "planned" || !app.route;

    const footer = app.route ? (
        <Link
            href={app.route}
            className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-extrabold text-slate-900 transition group-hover:text-marigold-600"
        >
            <span>Open app</span>
            <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
    ) : (
        <span className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-extrabold text-slate-400">
            <span>Coming soon</span>
            <Clock3 className="h-4 w-4" aria-hidden="true" />
        </span>
    );

    return (
        <article className={`group flex min-h-[300px] flex-col rounded-[26px] border border-slate-200/80 bg-white p-5 shadow-[0_18px_55px_-38px_rgba(15,23,42,0.5)] transition duration-300 ${
            isPlanned ? "" : "hover:-translate-y-1 hover:border-marigold-200 hover:shadow-[0_26px_70px_-38px_rgba(37,99,235,0.38)]"
        }`}>
            <div className="flex items-start justify-between gap-4">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl border text-marigold-600 ${
                    isPlanned
                        ? "border-slate-200 bg-slate-50 text-slate-400"
                        : "border-marigold-100 bg-gradient-to-br from-marigold-50 to-marigold-50"
                }`}>
                    <AppIcon appId={app.id} className="h-5 w-5" />
                </span>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] ${
                    isPlanned
                        ? "border-slate-200 bg-slate-100 text-slate-500"
                        : app.status === "beta"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}>
                    {isPlanned ? "Coming soon" : app.status === "beta" ? "Beta" : "Ready"}
                </span>
            </div>

            <div className="mt-5">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-marigold-600">
                    {app.tool.kind === "hardware" || app.tool.kind === "ai-physical" ? "Device" : "Dedicated app"}
                </p>
                <h3 className="mt-1 text-lg font-extrabold tracking-[-0.025em] text-slate-950">
                    {app.name}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">
                    {app.description}
                </p>
            </div>

            <div className="mt-5 space-y-2">
                {app.capabilities.slice(0, 3).map((capability) => (
                    <div key={capability} className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-marigold-600">
                            <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span>{capability}</span>
                    </div>
                ))}
            </div>

            {footer}
        </article>
    );
}

export default function CommandCenterPage() {
    const { data: session, status } = useSession();
    const [query, setQuery] = useState("");
    const [laneFilter, setLaneFilter] = useState<LaneFilter>("all");
    const [customApps, setCustomApps] = useState<CustomBuildApp[]>([]);
    const deferredQuery = useDeferredValue(query.trim().toLowerCase());
    const role = session?.user?.role;

    useEffect(() => {
        if (status !== "authenticated") return;
        fetch("/api/custom-apps")
            .then((response) => response.ok ? response.json() : { apps: [] })
            .then((payload) => setCustomApps(payload.apps || []))
            .catch(() => setCustomApps([]));
    }, [status]);

    const accessibleApps = useMemo(
        () => getAccessibleApps(session?.user?.allowedTools, {
            systemAdmin: role === "SYSTEM_ADMIN",
        }).filter((app) => app.tool.kind === "software"),
        [role, session?.user?.allowedTools]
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

    const visibleLanes = APP_LANES.map((lane) => ({
        ...lane,
        apps: filteredApps.filter((app) => app.lane === lane.id),
    })).filter((lane) => lane.apps.length > 0);

    if (status === "loading") {
        return (
            <PageShell width="wide" aria-busy="true">
                <div className="h-56 animate-pulse rounded-[30px] border border-slate-200 bg-white" />
                <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <div key={index} className="h-72 animate-pulse rounded-[26px] border border-slate-200 bg-white" />
                    ))}
                </div>
            </PageShell>
        );
    }

    return (
        <PageShell width="wide" className="space-y-5">
            <section className="relative overflow-hidden rounded-[30px] border border-slate-200/80 bg-slate-950 px-6 py-7 text-white shadow-[0_30px_90px_-50px_rgba(15,23,42,0.9)] md:px-8 md:py-9">
                <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-marigold-500/25 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />

                <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-marigold-100">
                            <Command className="h-3.5 w-3.5" aria-hidden="true" />
                            Orchestration layer
                        </span>
                        <h1 className="mt-5 max-w-3xl text-3xl font-black tracking-[-0.045em] text-white md:text-5xl">
                            Command Center
                        </h1>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 md:text-base">
                            Find the right app, understand what it owns, and hand the work off.
                            Creation, editing, publishing, and records stay inside their dedicated apps.
                        </p>
                        {role === "ORG_ADMIN" ? (
                            <Link
                                href="/org/build-studio"
                                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-marigold-300/35 bg-marigold-400/15 px-4 py-2.5 text-xs font-extrabold text-marigold-100 transition hover:bg-marigold-400/25"
                            >
                                <Braces className="h-4 w-4" aria-hidden="true" />
                                Build a custom app
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                        ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur">
                            <p className="text-2xl font-black">{accessibleApps.length}</p>
                            <p className="mt-1 text-xs font-semibold text-slate-300">Assigned apps</p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur">
                            <p className="text-2xl font-black">{APP_LANES.length}</p>
                            <p className="mt-1 text-xs font-semibold text-slate-300">Clear lanes</p>
                        </div>
                        <div className="col-span-2 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4">
                            <ShieldCheck className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                            <div>
                                <p className="text-xs font-extrabold text-white">App-wise access</p>
                                <p className="mt-0.5 text-[11px] text-emerald-100/75">
                                    You only see apps assigned to your account.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {customApps.length ? (
                <section className="rounded-[24px] border border-marigold-200 bg-gradient-to-br from-marigold-50 to-white p-5 shadow-[0_18px_55px_-42px_rgba(180,120,20,.35)]">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-marigold-700">Built by your institute</p>
                            <h2 className="mt-1 text-xl font-black text-slate-950">Custom organization apps</h2>
                        </div>
                        {role === "ORG_ADMIN" ? <Link href="/org/build-studio" className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700">Manage builds <ArrowRight className="h-3.5 w-3.5" /></Link> : null}
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {customApps.map((app) => (
                            <Link key={app.id} href={`/custom-apps/${app.id}`} className="group flex items-start gap-3 rounded-2xl border border-marigold-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-marigold-300 hover:shadow-md">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-marigold-300"><Braces className="h-4 w-4" /></span>
                                <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-950">{app.name}</strong><span className="mt-1 line-clamp-2 block text-[11px] leading-4 text-slate-500">{app.description || "Custom Nexora workspace"}</span></span>
                                <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-marigold-600" />
                            </Link>
                        ))}
                    </div>
                </section>
            ) : null}

            <section className="rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-[0_18px_55px_-40px_rgba(15,23,42,0.45)]">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <label className="flex min-h-12 flex-1 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-marigold-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-marigold-50">
                        <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        <span className="sr-only">Search apps</span>
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search an app or capability…"
                            className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
                        />
                    </label>

                    <div className="flex gap-2 overflow-x-auto pb-1 xl:pb-0" aria-label="Filter app lanes">
                        <button
                            type="button"
                            onClick={() => setLaneFilter("all")}
                            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-extrabold transition ${
                                laneFilter === "all"
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-marigold-200 hover:text-marigold-600"
                            }`}
                        >
                            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                            All apps
                        </button>
                        {APP_LANES.map((lane) => (
                            <button
                                key={lane.id}
                                type="button"
                                onClick={() => setLaneFilter(lane.id)}
                                className={`min-h-11 shrink-0 rounded-xl border px-4 text-xs font-extrabold transition ${
                                    laneFilter === lane.id
                                        ? "border-marigold-600 bg-marigold-600 text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:border-marigold-200 hover:text-marigold-600"
                                }`}
                            >
                                {lane.shortLabel}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {visibleLanes.length > 0 ? (
                <div className="space-y-7">
                    {visibleLanes.map((lane) => (
                        <section key={lane.id} aria-labelledby={`lane-${lane.id}`}>
                            <div className="mb-4 flex items-end justify-between gap-4">
                                <div>
                                    <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-marigold-600">
                                        <Waypoints className="h-4 w-4" aria-hidden="true" />
                                        App lane
                                    </p>
                                    <h2 id={`lane-${lane.id}`} className="mt-1 text-xl font-black tracking-[-0.03em] text-slate-950">
                                        {lane.label}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">{lane.description}</p>
                                </div>
                                <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-600 sm:inline">
                                    {lane.apps.length} {lane.apps.length === 1 ? "app" : "apps"}
                                </span>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {lane.apps.map((app) => <AppCard key={app.id} app={app} />)}
                            </div>
                        </section>
                    ))}
                </div>
            ) : (
                <section className="grid min-h-72 place-items-center rounded-[26px] border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                    <div className="max-w-md">
                        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-marigold-50 text-marigold-600">
                            <Sparkles className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <h2 className="mt-4 text-xl font-black text-slate-950">
                            {accessibleApps.length === 0 ? "No apps assigned yet" : "No matching app"}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                            {accessibleApps.length === 0
                                ? "Ask your organization admin to assign the apps required for your role."
                                : "Try another capability, or clear the active lane filter."}
                        </p>
                        {role === "ORG_ADMIN" && accessibleApps.length === 0 ? (
                            <Link href="/org/tools" className="btn btn-primary mt-5">
                                Open access control
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        ) : null}
                    </div>
                </section>
            )}
        </PageShell>
    );
}
