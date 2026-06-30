"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function InstagramWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading Instagram Workspace..." />}>
            <WorkspaceRouteShell
                theme="instagram"
                eyebrow="Institute Suite · Social Publishing"
                title="Instagram Workspace"
                description="Publish to Instagram — Meta Graph API, recent feed sync, Media Hub assets."
                highlights={["Meta Graph API", "Recent feed sync", "Media Hub linked"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                    { href: "/content-studio/facebook", label: "Facebook Workspace", tone: "ghost" },
                    { href: "/content-studio/x", label: "X Workspace", tone: "ghost" },
                ]}
            >
                <SocialWorkspace platform="instagram" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
