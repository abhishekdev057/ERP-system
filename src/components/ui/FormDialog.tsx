"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Form dialog: bottom sheet on phones, centred card from sm up.
 * Renders with aria-modal so the layout lifts it above the navigation.
 */
export function FormDialog({
    open,
    title,
    description,
    onClose,
    children,
    footer,
    busy = false,
    size = "md",
}: {
    open: boolean;
    title: string;
    description?: string;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode;
    busy?: boolean;
    size?: "md" | "lg";
}) {
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", onKey);
        // Focus the first field for keyboard users.
        const timer = window.setTimeout(() => {
            panelRef.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
        }, 30);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            window.clearTimeout(timer);
            document.body.style.overflow = previousOverflow;
        };
    }, [open, busy, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[150] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) onClose();
            }}
        >
            <div
                ref={panelRef}
                className={cn(
                    "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-parchment-line bg-parchment-card shadow-[0_32px_90px_-40px_rgba(23,35,63,0.55)] sm:rounded-2xl",
                    size === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg"
                )}
            >
                <div className="flex items-start justify-between gap-3 border-b border-parchment-line px-5 py-4">
                    <div className="min-w-0">
                        <h2 className="text-base font-bold text-ink">{title}</h2>
                        {description ? <p className="mt-1 text-xs leading-5 text-ink-soft">{description}</p> : null}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-parchment-deep hover:text-ink disabled:opacity-50"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
                {footer ? (
                    <div className="flex flex-col-reverse gap-2 border-t border-parchment-line bg-parchment/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
                        {footer}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
