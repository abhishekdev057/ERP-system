import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PageShellWidth =
    | "default"
    | "wide"
    | "studio"
    | "workspace"
    | "editor";

type PageShellProps = HTMLAttributes<HTMLElement> & {
    as?: "div" | "main" | "section";
    children: ReactNode;
    width?: PageShellWidth;
};

type PageStackProps = HTMLAttributes<HTMLDivElement> & {
    children: ReactNode;
    gap?: "sm" | "md" | "lg";
};

type PageSectionProps = HTMLAttributes<HTMLElement> & {
    as?: "section" | "article" | "div";
    children: ReactNode;
    padding?: "none" | "sm" | "md" | "lg";
    tone?: "default" | "premium" | "subtle";
};

const pageWidthClassMap: Record<PageShellWidth, string> = {
    default: "",
    wide: "page-container-wide",
    studio: "page-container-studio",
    workspace: "page-container-workspace",
    editor: "page-container-editor",
};

const stackGapClassMap: Record<NonNullable<PageStackProps["gap"]>, string> = {
    sm: "gap-3",
    md: "gap-4",
    lg: "gap-6",
};

const sectionPaddingClassMap: Record<NonNullable<PageSectionProps["padding"]>, string> = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-6",
};

const sectionToneClassMap: Record<NonNullable<PageSectionProps["tone"]>, string> = {
    default: "surface",
    premium: "surface surface-premium",
    subtle: "surface-subtle",
};

export function PageShell({
    as = "div",
    children,
    className,
    width = "default",
    ...props
}: PageShellProps) {
    const Component = as;

    return (
        <Component
            className={cn("page-container nx-page", pageWidthClassMap[width], className)}
            {...props}
        >
            {children}
        </Component>
    );
}

export function PageStack({
    children,
    className,
    gap = "md",
    ...props
}: PageStackProps) {
    return (
        <div
            className={cn("nx-page-stack flex flex-col", stackGapClassMap[gap], className)}
            {...props}
        >
            {children}
        </div>
    );
}

export function PageSection({
    as = "section",
    children,
    className,
    padding = "md",
    tone = "default",
    ...props
}: PageSectionProps) {
    const Component = as;

    return (
        <Component
            className={cn(
                "nx-page-section",
                sectionToneClassMap[tone],
                sectionPaddingClassMap[padding],
                className
            )}
            {...props}
        >
            {children}
        </Component>
    );
}
