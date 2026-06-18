"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { WhatsAppWorkspace } from "@/components/media/WhatsAppWorkspace";

export default function WhatsAppWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading WhatsApp Workspace..." />}>
            <WorkspaceRouteShell
                theme="whatsapp"
                eyebrow="Institute Suite · Messaging"
                title="WhatsApp Workspace"
                description="Run WhatsApp Cloud messaging from a dedicated Meta-powered workspace with the same premium shell language as Tool Hub, including inbox threads, approved templates, and campaign controls."
                highlights={["Inbox threads", "Embedded signup", "Template campaigns"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                    { href: "/content-studio/telegram", label: "Telegram Workspace", tone: "ghost" },
                    { href: "/content-studio/youtube", label: "YouTube Workspace", tone: "ghost" },
                    { href: "/content-studio/extractor", label: "Question Extractor", tone: "ghost" },
                ]}
            >
                <WhatsAppWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
