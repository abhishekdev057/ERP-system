"use client";

import { useEffect, useState } from "react";

function greetingFor(hour: number) {
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
}

/** Greets by the reader's own clock, so it is filled in after the page loads. */
export function HomeGreeting({ name, place }: { name?: string | null; place?: string | null }) {
    const [now, setNow] = useState<Date | null>(null);
    useEffect(() => setNow(new Date()), []);

    const firstName = name?.trim().split(/\s+/)[0];
    const greeting = now ? greetingFor(now.getHours()) : "Welcome";
    const day = now?.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

    return (
        <div>
            <h1>{greeting}{firstName ? `, ${firstName}` : ""}</h1>
            <p>{[day, place].filter(Boolean).join(" · ") || "\u00a0"}</p>
        </div>
    );
}
