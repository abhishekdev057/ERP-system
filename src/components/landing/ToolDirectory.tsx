"use client";

import { useState } from "react";
import { AppIcon } from "@/components/apps/AppIcon";
import { APP_LANES, getAppsByLane, getChildApps } from "@/lib/app-registry";

const LANE_TITLES = {
    academic: "Teaching and papers",
    operations: "Running the institute",
    "create-publish": "Media and messages",
} as const;

// Examples of how an admin might hand out access; null means every tool.
const PEOPLE: Array<{ id: string; label: string; tools: string[] | null }> = [
    { id: "admin", label: "Institute admin", tools: null },
    { id: "teacher", label: "Teacher", tools: ["pdf-to-pdf", "slides", "library", "whiteboard", "documents-media", "attendance", "timetable", "omr-evaluation", "task-followups"] },
    { id: "desk", label: "Front desk", tools: ["students", "members", "classes", "attendance", "transport", "task-followups", "documents-media", "whatsapp"] },
    { id: "media", label: "Media team", tools: ["media-studio", "watermark", "youtube", "whatsapp", "telegram", "instagram", "facebook", "x", "slides", "documents-media"] },
];

// "Upload books", "Read references" -> "Upload books, read references"
function describe(capabilities: string[]) {
    return capabilities.map((item, index) => (index ? item.charAt(0).toLowerCase() + item.slice(1) : item)).join(", ");
}

export function ToolDirectory() {
    const [personId, setPersonId] = useState(PEOPLE[0].id);
    const person = PEOPLE.find((item) => item.id === personId) || PEOPLE[0];
    const canUse = (appId: string) => !person.tools || person.tools.includes(appId);

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show the tools for">
                {PEOPLE.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        aria-pressed={item.id === personId}
                        onClick={() => setPersonId(item.id)}
                        className="min-h-[44px] rounded-full border border-ink/20 px-5 text-[15px] font-semibold text-ink transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="mt-12 grid gap-x-12 gap-y-14 lg:grid-cols-3">
                {APP_LANES.map((lane) => (
                    <div key={lane.id}>
                        <h3 className="border-b-2 border-ink pb-3 font-display text-[22px] font-semibold text-ink">{LANE_TITLES[lane.id]}</h3>
                        <ul>
                            {getAppsByLane(lane.id)
                                .filter((app) => app.status !== "planned" && !app.parentAppId)
                                .map((app) => {
                                    const children = getChildApps(app.id);
                                    const available = canUse(app.id);
                                    return (
                                        <li key={app.id} className="ld-tool" data-off={!available}>
                                            <AppIcon appId={app.id} className="mt-0.5 h-5 w-5 shrink-0 text-marigold-600" />
                                            <div className="min-w-0">
                                                <p className="text-[16px] font-semibold text-ink">
                                                    {app.name}
                                                    {!available && <span className="sr-only"> (not included)</span>}
                                                </p>
                                                <p className="mt-0.5 text-[14.5px] leading-[1.5] text-ink/70">
                                                    {describe(app.capabilities)}
                                                    {children.length > 0 && `. Includes ${children.map((child) => child.shortName.replace(/^YouTube /, "").toLowerCase()).join(" and ")}`}
                                                </p>
                                            </div>
                                        </li>
                                    );
                                })}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}
