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
        <Suspense fallback={<WorkspaceRouteFallback label="Loading YouTube Comment Desk..." />}>
            <WorkspaceRouteShell
                theme="youtube"
                eyebrow="Institute Suite · Comment Desk"
                title="YouTube Comment Desk"
                description="Handle live chat and public video comments in realtime, then generate institution-aware replies with your organization data before posting."
                highlights={["Live chat feed", "Video comments", "AI replies"]}
                actions={[
                    { href: "/content-studio/youtube", label: "Overview", tone: "secondary" },
                    { href: "/content-studio/youtube/polls", label: "Poll Command", tone: "ghost" },
                    { href: "/org", label: "My Org", tone: "ghost" },
                ]}
                beforeContent={<YouTubeSectionNav />}
            >
                <YouTubeCommentsWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
