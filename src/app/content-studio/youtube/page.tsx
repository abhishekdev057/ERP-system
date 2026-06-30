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
        <Suspense fallback={<WorkspaceRouteFallback label="Loading YouTube Workspace..." />}>
            <WorkspaceRouteShell
                theme="youtube"
                eyebrow="Institute Suite · Publishing"
                title="YouTube Workspace"
                description="YouTube publishing — analytics, live tracking, poll lane, comment desk."
                highlights={["Realtime analytics", "Dedicated poll lane", "AI comment replies"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/youtube/polls", label: "Poll Command", tone: "ghost" },
                    { href: "/content-studio/youtube/comments", label: "Comment Desk", tone: "ghost" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                ]}
                beforeContent={<YouTubeSectionNav />}
            >
                <YouTubeWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
