"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { YouTubeCommentsWorkspace } from "@/components/media/YouTubeCommentsWorkspace";
import { YouTubeSectionNav } from "@/components/media/youtube/YouTubeSectionNav";

export default function YouTubeCommentsPage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="YouTube comments"
                description="Read live chat and video comments, and reply with AI drafts you approve."
                actions={[
                ]}
                beforeContent={<YouTubeSectionNav />}
            >
                <YouTubeCommentsWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
