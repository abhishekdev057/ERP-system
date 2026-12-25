"use client";

import { useEffect, type RefObject } from "react";

/**
 * Wires the page's scroll and pointer motion to one root element:
 * - `[data-reveal]` and `.ld-demo` get `data-seen` the first time they show up
 * - `[data-count]` counts up from zero
 * - `--mx` / `--my` (-1..1) follow the pointer for the parallax layers
 * Hidden start states only apply under `data-motion`, so the page is complete
 * without JavaScript and for people who prefer reduced motion.
 */
export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = rootRef.current;
        if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        root.dataset.motion = "on";
        const frames = new Set<number>();

        const countUp = (element: HTMLElement) => {
            const target = Number(element.dataset.count);
            const start = performance.now();
            const tick = (now: number) => {
                const progress = Math.min(1, (now - start) / 1300);
                element.textContent = String(Math.round(target * (1 - Math.pow(1 - progress, 3))));
                if (progress < 1) frames.add(requestAnimationFrame(tick));
            };
            frames.add(requestAnimationFrame(tick));
        };

        const observer = new IntersectionObserver(
            (entries) =>
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const element = entry.target as HTMLElement;
                    element.dataset.seen = "true";
                    if (element.dataset.count) countUp(element);
                    observer.unobserve(element);
                }),
            { rootMargin: "0px 0px -12% 0px" }
        );
        root.querySelectorAll("[data-reveal], [data-count], .ld-demo").forEach((element) => observer.observe(element));

        const onPointer = (event: PointerEvent) => {
            if (event.pointerType !== "mouse") return;
            root.style.setProperty("--mx", ((event.clientX / window.innerWidth) * 2 - 1).toFixed(3));
            root.style.setProperty("--my", ((event.clientY / window.innerHeight) * 2 - 1).toFixed(3));
        };
        window.addEventListener("pointermove", onPointer, { passive: true });

        return () => {
            observer.disconnect();
            frames.forEach(cancelAnimationFrame);
            window.removeEventListener("pointermove", onPointer);
        };
    }, [rootRef]);
}
