"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { MembersWorkspace } from "@/components/members/MembersWorkspace";

export default function MembersWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="Staff"
                description="Everyone who works here: their role, contact details and access."
                actions={[
                    { href: "/content-studio/students", label: "Students" },
                    { href: "/org/tools", label: "Access control" },
                ]}
            >
                <MembersWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
