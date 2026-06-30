"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
    icon?: LucideIcon;
    title: string;
    description?: string;
    action?: {
        label: string;
        onClick: () => void;
    };
    secondaryAction?: {
        label: string;
        onClick: () => void;
    };
    className?: string;
    size?: "sm" | "md" | "lg";
};

const sizeMap = {
    sm: { wrap: "py-8 gap-2", icon: "h-8 w-8", iconWrap: "w-12 h-12", title: "text-sm", desc: "text-xs" },
    md: { wrap: "py-12 gap-3", icon: "h-9 w-9", iconWrap: "w-16 h-16", title: "text-base", desc: "text-sm" },
    lg: { wrap: "py-16 gap-4", icon: "h-10 w-10", iconWrap: "w-20 h-20", title: "text-lg", desc: "text-sm" },
};

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    secondaryAction,
    className,
    size = "md",
}: EmptyStateProps) {
    const s = sizeMap[size];

    return (
        <div className={cn("nx-empty-state flex flex-col items-center justify-center text-center w-full", s.wrap, className)}>
            {Icon && (
                <div className={cn("nx-empty-icon rounded-2xl bg-slate-100 flex items-center justify-center flex-none mb-1", s.iconWrap)}>
                    <Icon className={cn("text-slate-400", s.icon)} strokeWidth={1.5} />
                </div>
            )}
            <p className={cn("font-semibold text-slate-800 mt-1", s.title)}>{title}</p>
            {description && (
                <p className={cn("text-slate-500 max-w-xs leading-relaxed", s.desc)}>{description}</p>
            )}
            {(action || secondaryAction) && (
                <div className="flex items-center gap-2 mt-4 flex-wrap justify-center">
                    {action && (
                        <button
                            type="button"
                            onClick={action.onClick}
                            className="btn btn-primary text-sm"
                        >
                            {action.label}
                        </button>
                    )}
                    {secondaryAction && (
                        <button
                            type="button"
                            onClick={secondaryAction.onClick}
                            className="btn btn-ghost text-sm"
                        >
                            {secondaryAction.label}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
