"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { MembersWorkspace } from "@/components/members/MembersWorkspace";

export default function MembersWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading Members Hub..." />}>
            <WorkspaceRouteShell
                theme="members"
                eyebrow="Organization · People"
                title="Staff Management"
                description="Review and manage every staff profile with polished role editing, onboarding visibility, salary references, tool access context, and open-map location intelligence."
                highlights={["Role Assignments", "Access Visibility", "Address Intelligence"]}
                actions={[
                    { href: "/content-studio", label: "Tool Hub", tone: "secondary" },
                    { href: "/content-studio/students", label: "Students Hub", tone: "ghost" },
                ]}
            >
                <MembersWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
