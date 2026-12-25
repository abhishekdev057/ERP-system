"use client";

import { useEffect, type RefObject } from "react";

/**
 * Marks `[data-reveal]` and `.ld-demo` with `data-seen` the first time they
 * show up. Hidden start states only apply under `data-motion`, so the page is
 * complete without JavaScript and for people who prefer reduced motion.
 */
export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = rootRef.current;
        if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        root.dataset.motion = "on";

        const observer = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    (entry.target as HTMLElement).dataset.seen = "true";
                    observer.unobserve(entry.target);
                }),
            { rootMargin: "0px 0px -12% 0px" }
        );
        root.querySelectorAll("[data-reveal], .ld-demo").forEach((element) => observer.observe(element));
        return () => observer.disconnect();
    }, [rootRef]);
}
