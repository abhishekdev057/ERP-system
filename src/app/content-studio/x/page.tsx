"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function XWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="X"
                description="Post short updates and media, and follow your timeline."
                actions={[
                    { href: "/content-studio/media", label: "Media Studio" },
                    { href: "/content-studio/instagram", label: "Instagram" },
                    { href: "/content-studio/facebook", label: "Facebook" },
                ]}
            >
                <SocialWorkspace platform="x" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
