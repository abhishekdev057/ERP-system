"use client";

import { Suspense } from "react";
import { MediaSchedulerWorkspace } from "@/components/media/MediaSchedulerWorkspace";

function MediaSchedulerPageContent() {
    return (
        <div className="flex min-h-[calc(100dvh-68px)] w-full flex-col overflow-auto bg-slate-50/40 max-[960px]:min-h-[calc(100dvh-62px)]">
            <MediaSchedulerWorkspace />
        </div>
    );
}

export default function MediaSchedulerPage() {
    return (
        <Suspense
            fallback={
                <div className="grid min-h-[calc(100dvh-68px)] place-items-center text-slate-500 max-[960px]:min-h-[calc(100dvh-62px)]">
                    Loading Media Scheduler...
                </div>
            }
        >
            <MediaSchedulerPageContent />
        </Suspense>
    );
}
