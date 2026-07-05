"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type ConfirmDialogProps = {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: "danger" | "warning" | "default";
    onConfirm: () => void;
    onCancel: () => void;
    loading?: boolean;
};

export function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    variant = "danger",
    onConfirm,
    onCancel,
    loading = false,
}: ConfirmDialogProps) {
    const cancelRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (open) cancelRef.current?.focus();
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCancel();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onCancel]);

    if (!open) return null;

    const confirmClass = cn(
        "btn text-sm",
        variant === "danger" && "btn-danger",
        variant === "warning" && "btn-warning",
        variant === "default" && "btn-primary",
        loading && "opacity-60 pointer-events-none"
    );

    return (
        <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
        >
            <div className="w-full max-w-sm overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-40px_rgba(15,23,42,0.4)]">
                {/* Coloured top strip */}
                <div className={cn(
                    "flex items-center gap-3 px-5 py-4",
                    variant === "danger" && "bg-gradient-to-r from-red-500 to-rose-400",
                    variant === "warning" && "bg-gradient-to-r from-amber-500 to-orange-400",
                    variant === "default" && "bg-gradient-to-r from-[#a66f16] to-[#c1861f]",
                )}>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                        <AlertTriangle className="h-5 w-5 text-white" />
                    </div>
                    <p className="flex-1 text-sm font-bold text-white leading-snug">{title}</p>
                </div>

                <div className="flex flex-col gap-5 p-5">
                    {description && (
                        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
                    )}
                    <div className="flex items-center justify-end gap-2">
                        <button
                            ref={cancelRef}
                            type="button"
                            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-slate-700 disabled:opacity-50"
                            onClick={onCancel}
                            disabled={loading}
                        >
                            {cancelLabel}
                        </button>
                        <button
                            type="button"
                            className={cn(confirmClass, "rounded-2xl px-4 py-2.5 text-sm")}
                            onClick={onConfirm}
                            disabled={loading}
                        >
                            {loading ? "Please wait…" : confirmLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
