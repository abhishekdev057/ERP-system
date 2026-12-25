"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { AdminEmpty, adminInputClass } from "@/components/admin/AdminUI";
import { cn } from "@/lib/utils";

export type InstituteGridItem = { id: string; type: string; search: string; card: ReactNode };

/** Filters cards that were already rendered on the server. */
export function InstituteGrid({ items }: { items: InstituteGridItem[] }) {
    const [query, setQuery] = useState("");
    const [type, setType] = useState("");
    const types = Array.from(new Set(items.map((item) => item.type).filter(Boolean))).sort();
    const needle = query.trim().toLowerCase();
    const matches = (item: InstituteGridItem) => (!type || item.type === type) && item.search.includes(needle);
    const shown = items.filter(matches).length;

    return (
        <section aria-labelledby="institute-list-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="institute-list-heading" className="text-2xl font-semibold text-ink">
                    {shown === items.length ? "All institutes" : `${shown} of ${items.length} institutes`}
                </h2>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                    <label className="relative block sm:w-72">
                        <span className="sr-only">Search institutes</span>
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, ID, area or contact" className={cn(adminInputClass, "h-11 pl-9")} />
                    </label>
                    {types.length > 1 ? (
                        <select aria-label="Institute type" value={type} onChange={(event) => setType(event.target.value)} className={cn(adminInputClass, "h-11 sm:w-44")}>
                            <option value="">All types</option>
                            {types.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                    ) : null}
                </div>
            </div>
            {shown === 0 ? <AdminEmpty icon={Search} title="No institute matches" description="Try another name, area or institute ID." /> : null}
            <div className="grid items-start gap-5 xl:grid-cols-2">
                {/* Hidden rather than removed, so a half-finished change inside a card is not lost. */}
                {items.map((item) => <div key={item.id} hidden={!matches(item)}>{item.card}</div>)}
            </div>
        </section>
    );
}
