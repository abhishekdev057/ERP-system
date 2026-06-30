"use client";

import { Suspense } from "react";
import { MediaGenerationWorkspace } from "@/components/media/MediaGenerationWorkspace";

function MediaStudioPageContent() {
    return <MediaGenerationWorkspace />;
}

export default function MediaStudioPage() {
    return (
        <Suspense fallback={<div className="grid min-h-[calc(100dvh-68px)] place-items-center bg-slate-50/40 text-slate-500 max-[960px]:min-h-[calc(100dvh-62px)]">Loading Media Studio...</div>}>
            <MediaStudioPageContent />
        </Suspense>
    );
}
