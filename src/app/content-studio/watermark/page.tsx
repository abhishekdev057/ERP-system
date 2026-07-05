"use client";

import { Suspense } from "react";
import { WatermarkWorkspace } from "@/components/watermark/WatermarkWorkspace";

function WatermarkPageContent() {
    return (
        <div className="flex min-h-[calc(100dvh-68px)] w-full flex-col overflow-auto bg-slate-50/40 p-4 max-[960px]:min-h-[calc(100dvh-62px)]">
            <WatermarkWorkspace />
        </div>
    );
}

export default function WatermarkPage() {
    return (
        <Suspense
            fallback={
                <div className="grid min-h-[calc(100dvh-68px)] place-items-center text-slate-500 max-[960px]:min-h-[calc(100dvh-62px)]">
                    Loading Watermark Studio...
                </div>
            }
        >
            <WatermarkPageContent />
        </Suspense>
    );
}
