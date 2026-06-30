"use client";

import { useEffect, useState } from "react";
import {
    AlertTriangle,
    CircleCheck,
    Info,
    Loader2,
    TriangleAlert,
} from "lucide-react";

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm?: () => void | Promise<void>;
    title: string;
    message: string;
    type?: "info" | "warning" | "danger" | "success";
    confirmText?: string;
    cancelText?: string;
    theme?: "light" | "dark";
}

const modalTypes = {
    info: { icon: Info, className: "is-info", button: "btn-primary" },
    warning: { icon: TriangleAlert, className: "is-warning", button: "btn-warning" },
    danger: { icon: AlertTriangle, className: "is-danger", button: "btn-danger" },
    success: { icon: CircleCheck, className: "is-success", button: "btn-primary" },
} as const;

export default function Modal({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    type = "info",
    confirmText = "Confirm",
    cancelText = "Cancel",
}: ModalProps) {
    const [isMounted, setIsMounted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const typeConfig = modalTypes[type];
    const Icon = typeConfig.icon;

    useEffect(() => setIsMounted(true), []);

    useEffect(() => {
        if (!isOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isMounted || !isOpen) return null;

    const confirm = async () => {
        if (!onConfirm) return;
        setIsSubmitting(true);
        try {
            await onConfirm();
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="nx-modal" role="dialog" aria-modal="true" aria-labelledby="nx-modal-title">
            <button className="nx-modal-backdrop" onClick={onClose} aria-label="Close modal" />
            <div className="nx-modal-panel">
                <div className="nx-modal-content">
                    <span className={`nx-modal-icon ${typeConfig.className}`}>
                        <Icon aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="nx-modal-title">{title}</h2>
                        <p>{message}</p>
                    </div>
                </div>
                <div className="nx-modal-actions">
                    <button type="button" onClick={onClose} className="btn btn-ghost" disabled={isSubmitting}>
                        {cancelText}
                    </button>
                    {onConfirm ? (
                        <button type="button" onClick={confirm} className={`btn ${typeConfig.button}`} disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                            {isSubmitting ? "Working…" : confirmText}
                        </button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
