"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function FacebookWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="Facebook"
                description="Post updates, photos and videos to your institute's page."
                actions={[
                    { href: "/content-studio/media", label: "Media Studio" },
                    { href: "/content-studio/instagram", label: "Instagram" },
                    { href: "/content-studio/x", label: "X" },
                ]}
            >
                <SocialWorkspace platform="facebook" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
