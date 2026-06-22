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
        <div className={cn("flex items-start justify-between gap-4 flex-wrap", className)}>
            <div className="flex items-center gap-3 min-w-0">
                {Icon && (
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center flex-none">
                        <Icon className="h-5 w-5 text-slate-600" strokeWidth={1.75} />
                    </div>
                )}
                <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-lg font-bold text-slate-900 leading-tight">{title}</h1>
                        {badge && (
                            <span className="text-[10px] font-semibold uppercase tracking-widest bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                                {badge}
                            </span>
                        )}
                    </div>
                    {description && (
                        <p className="text-sm text-slate-500 leading-snug mt-0.5 truncate max-w-lg">
                            {description}
                        </p>
                    )}
                    {meta && (
                        <p className="text-xs text-slate-400 mt-0.5">{meta}</p>
                    )}
                </div>
            </div>

            {actions.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap flex-none">
                    {actions.map((action, i) => {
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
                                key={i}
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
        </div>
    );
}
