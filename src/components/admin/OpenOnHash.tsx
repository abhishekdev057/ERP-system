"use client";

import { useEffect, useRef } from "react";

/** Runs `onOpen` when the page is opened at `#hash`, or when a link to it is clicked. */
export function useOpenOnHash(hash: string, onOpen: () => void) {
    const callback = useRef(onOpen);
    callback.current = onOpen;

    useEffect(() => {
        const target = `#${hash}`;
        if (window.location.hash === target) callback.current();
        const onClick = (event: MouseEvent) => {
            const link = event.target instanceof Element ? event.target.closest("a") : null;
            if (link?.getAttribute("href") === target) callback.current();
        };
        document.addEventListener("click", onClick);
        return () => document.removeEventListener("click", onClick);
    }, [hash]);
}

/** Opens the `<details>` with this id. Lets a server-rendered page link to a closed form. */
export function OpenDetailsOnHash({ id }: { id: string }) {
    useOpenOnHash(id, () => {
        const details = document.getElementById(id);
        if (!(details instanceof HTMLDetailsElement)) return;
        details.open = true;
        details.scrollIntoView({ block: "start" });
    });
    return null;
}
