"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Check, Copy, Loader2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/utils";

/**
 * Submit button that reflects the enclosing server-action form's pending state.
 * Must be rendered inside a <form action={serverAction}>.
 */
export function SubmitButton({
    children,
    pendingLabel,
    className,
    disabled,
    title,
    "aria-label": ariaLabel,
}: {
    children: ReactNode;
    pendingLabel?: ReactNode;
    className?: string;
    disabled?: boolean;
    title?: string;
    "aria-label"?: string;
}) {
    const { pending } = useFormStatus();
    return (
        <button
            type="submit"
            disabled={disabled || pending}
            aria-busy={pending}
            title={title}
            aria-label={ariaLabel}
            className={cn("inline-flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-60", className)}
        >
            {pending ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" /> : null}
            {pending && pendingLabel ? pendingLabel : children}
        </button>
    );
}

/**
 * Opens an in-app confirmation dialog, then submits the enclosing form.
 * Replaces window.confirm(), which blocks the page and can't be styled.
 */
export function ConfirmSubmitButton({
    children,
    title,
    description,
    confirmLabel = "Delete",
    className,
    ariaLabel,
}: {
    children: ReactNode;
    title: string;
    description?: string;
    confirmLabel?: string;
    className?: string;
    ariaLabel?: string;
}) {
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const { pending } = useFormStatus();

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                disabled={pending}
                aria-label={ariaLabel}
                title={ariaLabel}
                onClick={() => setOpen(true)}
                className={cn("inline-flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-60", className)}
            >
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                {children}
            </button>
            <ConfirmDialog
                open={open}
                title={title}
                description={description}
                confirmLabel={confirmLabel}
                variant="danger"
                onCancel={() => setOpen(false)}
                onConfirm={() => {
                    setOpen(false);
                    buttonRef.current?.form?.requestSubmit();
                }}
            />
        </>
    );
}

export function CopyButton({
    text,
    label = "Copy",
    className,
    showLabel = false,
}: {
    text: string;
    label?: string;
    className?: string;
    showLabel?: boolean;
}) {
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
        } catch {
            // Clipboard can be blocked on insecure origins; fail quietly.
        }
    }

    return (
        <button
            type="button"
            onClick={handleCopy}
            title={copied ? "Copied" : label}
            aria-label={copied ? "Copied" : label}
            className={cn(
                "inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-bold text-ink-soft transition hover:bg-parchment-deep hover:text-ink",
                className
            )}
        >
            {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {showLabel ? <span>{copied ? "Copied" : label}</span> : null}
        </button>
    );
}
