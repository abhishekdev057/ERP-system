"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { TelegramWorkspace } from "@/components/media/TelegramWorkspace";

export default function TelegramWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading Telegram Workspace..." />}>
            <WorkspaceRouteShell
                theme="telegram"
                eyebrow="Institute Suite · Messaging"
                title="Telegram Workspace"
                description="Operate Telegram publishing from a dedicated bot-powered command center with target decks, recent activity sync, and direct sends for channels, groups, and direct chats."
                highlights={["Bot control", "Target decks", "Message + media sends"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/whatsapp", label: "WhatsApp Workspace", tone: "ghost" },
                    { href: "/content-studio/media", label: "Media Studio", tone: "ghost" },
                    { href: "/content-studio/youtube", label: "YouTube Workspace", tone: "ghost" },
                ]}
            >
                <TelegramWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
