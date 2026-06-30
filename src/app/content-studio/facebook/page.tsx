"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { SocialWorkspace } from "@/components/media/SocialWorkspace";

export default function FacebookWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading Facebook Workspace..." />}>
            <WorkspaceRouteShell
                theme="facebook"
                eyebrow="Institute Suite · Social Publishing"
                title="Facebook Workspace"
                description="Post to Facebook — page posts, media uploads, campaign assets."
                highlights={["Page publishing", "Photo + video upload", "Media Hub linked"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                    { href: "/content-studio/instagram", label: "Instagram Workspace", tone: "ghost" },
                    { href: "/content-studio/x", label: "X Workspace", tone: "ghost" },
                ]}
            >
                <SocialWorkspace platform="facebook" />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
