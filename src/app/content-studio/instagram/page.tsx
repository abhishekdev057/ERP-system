"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function InstagramWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="Instagram"
                description="Publish posts, reels and stories, and see what went out recently."
                actions={[
                    { href: "/content-studio/media", label: "Media Studio" },
                    { href: "/content-studio/facebook", label: "Facebook" },
                    { href: "/content-studio/x", label: "X" },
                ]}
            >
                <SocialWorkspace platform="instagram" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
