"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { StudentsWorkspace } from "@/components/students/StudentsWorkspace";

export default function StudentsWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading Students Hub..." />}>
            <WorkspaceRouteShell
                theme="students"
                eyebrow="Organization · CRM"
                title="Students Hub"
                description="Manage students from lead to enrollment — profiles, conversations, and address details."
                highlights={["Lead Pipelines", "Conversation History", "Address Intelligence"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/members", label: "Staff Members", tone: "ghost" },
                ]}
            >
                <StudentsWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
