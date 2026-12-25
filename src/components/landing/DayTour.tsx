"use client";

import { useEffect, useRef, useState } from "react";
import { DAY_STOPS, formatStopTime } from "@/components/landing/day-stops";
import { Photo } from "@/components/landing/Photo";
import { StopDemo } from "@/components/landing/StopDemo";
import { getToolLabel } from "@/lib/tool-registry";

function Clock({ hour, minute }: { hour: number; minute: number }) {
    return (
        <svg viewBox="0 0 48 48" className="h-12 w-12" aria-hidden="true">
            <circle cx="24" cy="24" r="22" fill="#FFFCF5" />
            {Array.from({ length: 12 }, (_, tick) => (
                <line key={tick} x1="24" y1="5" x2="24" y2={tick % 3 ? 7 : 9} stroke="#17233F" strokeWidth="1.4" transform={`rotate(${tick * 30} 24 24)`} />
            ))}
            <line className="ld-hand" x1="24" y1="24" x2="24" y2="14" stroke="#17233F" strokeWidth="3" strokeLinecap="round" style={{ transform: `rotate(${(hour + minute / 60) * 30}deg)` }} />
            <line className="ld-hand" x1="24" y1="24" x2="24" y2="9" stroke="#A6392C" strokeWidth="2" strokeLinecap="round" style={{ transform: `rotate(${hour * 360 + minute * 6}deg)` }} />
            <circle cx="24" cy="24" r="2.2" fill="#17233F" />
        </svg>
    );
}

export function DayTour() {
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLOListElement>(null);

    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const items = Array.from(list.children) as HTMLElement[];
        // Hides the animated parts only once this script is running, so the page
        // is complete without JavaScript.
        list.dataset.ready = "true";

        const seen = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        (entry.target as HTMLElement).dataset.seen = "true";
                        seen.unobserve(entry.target);
                    }
                }),
            { rootMargin: "0px 0px -15% 0px" }
        );
        // A one-line band at mid-screen: whichever stop crosses it owns the photo.
        const current = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (entry.isIntersecting) setActive(items.indexOf(entry.target as HTMLElement));
                }),
            { rootMargin: "-50% 0px -50% 0px" }
        );
        items.forEach((item) => {
            const demo = item.querySelector(".ld-demo");
            if (demo) seen.observe(demo);
            current.observe(item);
        });
        return () => {
            seen.disconnect();
            current.disconnect();
        };
    }, []);

    const stop = DAY_STOPS[active];

    return (
        <div className="mx-auto grid max-w-[1320px] gap-x-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="hidden lg:block">
                <div className="ld-stage" aria-hidden="true">
                    {DAY_STOPS.map((item, index) => (
                        <div key={item.id} className="ld-stage-photo" data-state={index === active ? "active" : index < active ? "past" : "next"}>
                            <Photo id={item.photo} sizes="(min-width: 1320px) 680px, 52vw" position={item.position} decorative />
                        </div>
                    ))}
                    <div className="ld-stage-clock">
                        <Clock hour={stop.hour} minute={stop.minute} />
                        <span>{formatStopTime(stop)}</span>
                    </div>
                </div>
            </div>

            <ol ref={listRef} className="ld-stops">
                {DAY_STOPS.map((item, index) => (
                    <li key={item.id} className="ld-stop" data-active={index === active}>
                        <div className="ld-stop-photo lg:hidden">
                            <Photo id={item.photo} sizes="100vw" position={item.position} />
                        </div>
                        <p className="text-[15px] font-semibold tabular-nums text-seal">{formatStopTime(item)}</p>
                        <h3 className="mt-2 text-balance font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.015em] text-ink sm:text-[38px]">{item.title}</h3>
                        <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.65] text-ink/75">{item.body}</p>
                        <StopDemo id={item.id} />
                        <p className="mt-4 text-[14px] text-ink/65">
                            Uses {item.tools.map((tool) => getToolLabel(tool)).join(", ")}
                        </p>
                    </li>
                ))}
            </ol>
        </div>
    );
}
