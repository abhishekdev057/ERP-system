"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type WorkflowLink = {
    label: string;
    href: string;
    icon?: LucideIcon;
    description?: string;
};

type WorkflowBridgeProps = {
    title?: string;
    links: WorkflowLink[];
    className?: string;
    direction?: "horizontal" | "vertical";
};

export function WorkflowBridge({
    title = "Continue to",
    links,
    className,
    direction = "horizontal",
}: WorkflowBridgeProps) {
    if (links.length === 0) return null;

    return (
        <div className={cn("flex flex-col gap-2", className)}>
            {title && (
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                    {title}
                </p>
            )}
            <div className={cn(
                "flex gap-2 flex-wrap",
                direction === "vertical" && "flex-col"
            )}>
                {links.map((link) => {
                    const LinkIcon = link.icon;
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200",
                                "bg-white hover:bg-slate-50 hover:border-slate-300",
                                "text-sm font-medium text-slate-700 transition-colors group",
                                direction === "vertical" && "w-full justify-between"
                            )}
                        >
                            <span className="flex items-center gap-2">
                                {LinkIcon && (
                                    <LinkIcon className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
                                )}
                                <span>{link.label}</span>
                                {link.description && (
                                    <span className="text-slate-400 text-xs hidden sm:inline">— {link.description}</span>
                                )}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500 transition-colors flex-none" />
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
