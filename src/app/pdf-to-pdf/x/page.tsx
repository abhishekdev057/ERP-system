"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function XWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading X Workspace..." />}>
            <WorkspaceRouteShell
                theme="x"
                eyebrow="Institute Suite · Social Publishing"
                title="X Workspace"
                description="Work with a dedicated X publishing desk for quick posts, media-backed updates, and recent timeline monitoring using your own X app credentials."
                highlights={["X API v2", "Timeline sync", "Media Hub linked"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                    { href: "/content-studio/instagram", label: "Instagram Workspace", tone: "ghost" },
                    { href: "/content-studio/facebook", label: "Facebook Workspace", tone: "ghost" },
                ]}
            >
                <SocialWorkspace platform="x" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
