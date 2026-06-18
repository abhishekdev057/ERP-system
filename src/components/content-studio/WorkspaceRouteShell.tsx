"use client";

import type { ComponentProps, ReactNode } from "react";
import { StudioWorkspaceHero } from "@/components/content-studio/StudioWorkspaceHero";
import { PageShell, PageStack, type PageShellWidth } from "@/components/ui/PageShell";

type WorkspaceRouteShellProps = ComponentProps<typeof StudioWorkspaceHero> & {
    beforeContent?: ReactNode;
    children: ReactNode;
    width?: PageShellWidth;
};

type WorkspaceRouteFallbackProps = {
    label: string;
    width?: PageShellWidth;
};

export function WorkspaceRouteShell({
    beforeContent,
    children,
    width = "wide",
    ...heroProps
}: WorkspaceRouteShellProps) {
    return (
        <PageShell width={width}>
            <PageStack gap="md">
                <StudioWorkspaceHero {...heroProps} />
                {beforeContent}
                {children}
            </PageStack>
        </PageShell>
    );
}

export function WorkspaceRouteFallback({
    label,
    width = "wide",
}: WorkspaceRouteFallbackProps) {
    return (
        <PageShell width={width}>
            <p className="text-sm text-slate-500">{label}</p>
        </PageShell>
    );
}
