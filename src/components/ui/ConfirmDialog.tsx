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
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
        >
            <div className="surface rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 flex flex-col gap-4">
                <div className="flex items-start gap-3">
                    <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center flex-none",
                        variant === "danger" && "bg-red-100",
                        variant === "warning" && "bg-amber-100",
                        variant === "default" && "bg-blue-100",
                    )}>
                        <AlertTriangle className={cn(
                            "h-5 w-5",
                            variant === "danger" && "text-red-600",
                            variant === "warning" && "text-amber-600",
                            variant === "default" && "text-blue-600",
                        )} />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                        <p className="font-semibold text-slate-900 text-sm leading-snug">{title}</p>
                        {description && (
                            <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                    <button
                        ref={cancelRef}
                        type="button"
                        className="btn btn-ghost text-sm"
                        onClick={onCancel}
                        disabled={loading}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className={confirmClass}
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? "Please wait…" : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
