"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type QuickAction = {
    label: string;
    icon?: LucideIcon;
    onClick: () => void;
    variant?: "primary" | "secondary" | "ghost";
    disabled?: boolean;
};

type ModuleHeaderProps = {
    icon?: LucideIcon;
    title: string;
    description?: string;
    actions?: QuickAction[];
    badge?: string;
    className?: string;
    meta?: string;
};

export function ModuleHeader({
    icon: Icon,
    title,
    description,
    actions = [],
    badge,
    className,
    meta,
}: ModuleHeaderProps) {
    return (
        <header className={cn("nx-module-header flex items-start justify-between gap-4 flex-wrap", className)}>
            <div className="flex items-center gap-3 min-w-0">
                {Icon && (
                    <div className="nx-module-icon w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center flex-none">
                        <Icon className="h-5 w-5 text-slate-600" strokeWidth={1.75} />
                    </div>
                )}
                <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="nx-module-title text-lg font-bold text-slate-900 leading-tight">{title}</h1>
                        {badge && (
                            <span className="nx-badge text-[10px] font-semibold uppercase tracking-widest bg-marigold-100 text-marigold-700 px-2 py-0.5 rounded-full">
                                {badge}
                            </span>
                        )}
                    </div>
                    {description && (
                        <p className="nx-module-description text-sm text-slate-500 leading-snug mt-0.5 max-w-2xl">
                            {description}
                        </p>
                    )}
                    {meta && (
                        <p className="text-xs text-slate-400 mt-0.5">{meta}</p>
                    )}
                </div>
            </div>

            {actions.length > 0 && (
                <div className="nx-module-actions flex max-w-full flex-none flex-wrap items-center gap-2">
                    {actions.map((action) => {
                        const ActionIcon = action.icon;
                        const btnClass = cn(
                            "btn text-sm inline-flex items-center gap-1.5",
                            (!action.variant || action.variant === "primary") && "btn-primary",
                            action.variant === "secondary" && "btn-secondary",
                            action.variant === "ghost" && "btn-ghost",
                            action.disabled && "opacity-50 pointer-events-none"
                        );
                        return (
                            <button
                                key={action.label}
                                type="button"
                                className={btnClass}
                                onClick={action.onClick}
                                disabled={action.disabled}
                            >
                                {ActionIcon && <ActionIcon className="h-4 w-4" />}
                                {action.label}
                            </button>
                        );
                    })}
                </div>
            )}
        </header>
    );
}
