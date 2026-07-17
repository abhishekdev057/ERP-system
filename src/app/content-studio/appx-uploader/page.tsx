"use client";

import { WorkspaceRouteShell } from "@/components/content-studio/WorkspaceRouteShell";
import { AppxUploaderWorkspace } from "@/components/appx-uploader/AppxUploaderWorkspace";

export default function AppxUploaderPage() {
    return (
        <WorkspaceRouteShell
            theme="media"
            eyebrow="Institute Suite · Publishing"
            title="APPX Video Uploader"
            description="Classify real Nexora videos by subject, map them to APPX courses, and run verified uploads without exposing session credentials."
            highlights={["Organization-scoped assets", "Subject review lane", "Encrypted cookie vault"]}
            actions={[
                { href: "/org/assets", label: "Upload videos", tone: "secondary" },
                { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                { href: "/org/build-studio?project=cmrngdg4v0001ijcumeafn0rl&panel=code", label: "Project code", tone: "ghost" },
                { href: "/content-studio", label: "Tool Hub", tone: "ghost" },
            ]}
        >
            <AppxUploaderWorkspace />
        </WorkspaceRouteShell>
    );
}
