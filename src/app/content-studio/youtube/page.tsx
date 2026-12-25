"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { YouTubeSectionNav } from "@/components/media/youtube/YouTubeSectionNav";
import { YouTubeWorkspace } from "@/components/media/YouTubeWorkspace";

export default function YouTubeWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="YouTube"
                description="Upload videos, follow live streams and see how the channel is doing."
                actions={[
                    { href: "/content-studio/media", label: "Media Studio" },
                ]}
                beforeContent={<YouTubeSectionNav />}
            >
                <YouTubeWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
