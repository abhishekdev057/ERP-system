"use client";

import { Suspense } from "react";
import {
    WorkspaceRouteFallback,
    WorkspaceRouteShell,
} from "@/components/content-studio/WorkspaceRouteShell";
import { StudentsWorkspace } from "@/components/students/StudentsWorkspace";

export default function StudentsWorkspacePage() {
    return (
        <Suspense fallback={<WorkspaceRouteFallback label="Loading…" />}>
            <WorkspaceRouteShell
                title="Students"
                description="Every student from first enquiry to alumni: profile, fees and conversations."
                actions={[
                    { href: "/operations/attendance", label: "Attendance" },
                    { href: "/content-studio/members", label: "Staff" },
                    { href: "/content-studio/whatsapp", label: "WhatsApp" },
                ]}
            >
                <StudentsWorkspace />
            </WorkspaceRouteShell>
        </Suspense>
    );
}
