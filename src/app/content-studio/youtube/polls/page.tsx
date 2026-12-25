"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { YouTubePollsWorkspace } from "@/components/media/YouTubePollsWorkspace";
import { YouTubeSectionNav } from "@/components/media/youtube/YouTubeSectionNav";

export default function YouTubePollsPage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="YouTube polls"
                description="Turn extracted questions into live polls: pick the stream, load a paper, post."
                actions={[
                    { href: "/content-studio/extractor", label: "Question extractor" },
                ]}
                beforeContent={<YouTubeSectionNav />}
            >
                <YouTubePollsWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
