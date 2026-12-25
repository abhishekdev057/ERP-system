"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { WhatsAppWorkspace } from "@/components/media/WhatsAppWorkspace";

export default function WhatsAppWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="WhatsApp"
                description="Answer parents and students, and send approved templates in bulk."
                actions={[
                    { href: "/content-studio/media", label: "Media Studio" },
                    { href: "/content-studio/telegram", label: "Telegram" },
                    { href: "/content-studio/youtube", label: "YouTube" },
                    { href: "/content-studio/extractor", label: "Question extractor" },
                ]}
            >
                <WhatsAppWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
