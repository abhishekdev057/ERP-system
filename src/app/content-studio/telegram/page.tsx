"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { TelegramWorkspace } from "@/components/media/TelegramWorkspace";

export default function TelegramWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="Telegram"
                description="Send messages, papers and media to your channels, groups and chats."
                actions={[
                    { href: "/content-studio/whatsapp", label: "WhatsApp" },
                    { href: "/content-studio/media", label: "Media Studio" },
                    { href: "/content-studio/youtube", label: "YouTube" },
                ]}
            >
                <TelegramWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
