"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { buildPreviewDocument } from "@/lib/build-studio";

type PublishedProject = {
    id: string; name: string; description: string | null; html: string; css: string;
    javascript: string; sourceFiles?: unknown; dataSources: string[]; updatedAt: string;
    nativeRoute: string | null;
};

export default function PublishedBuildApp({ projectId }: { projectId: string }) {
    const [project, setProject] = useState<PublishedProject | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        fetch(`/api/custom-apps/${projectId}`)
            .then(async (response) => {
                const json = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(json?.error || "Could not open app.");
                setProject(json.project);
            })
            .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not open app."));
    }, [projectId]);

    useEffect(() => {
        if (!project?.nativeRoute) return;
        window.location.replace(project.nativeRoute);
    }, [project?.nativeRoute]);

    useEffect(() => {
        const listener = async (event: MessageEvent) => {
            if (event.data?.type !== "nexora:data:request" || !event.source) return;
            const resource = String(event.data.resource || "");
            try {
                const response = await fetch(`/api/org/build-studio/runtime/${projectId}/data?resource=${encodeURIComponent(resource)}`);
                const json = await response.json().catch(() => ({}));
                (event.source as Window).postMessage({ type: "nexora:data:response", id: event.data.id, payload: response.ok ? json.data : { error: json.error } }, "*");
            } catch {
                (event.source as Window).postMessage({ type: "nexora:data:response", id: event.data.id, payload: { error: "Linked data unavailable" } }, "*");
            }
        };
        window.addEventListener("message", listener);
        return () => window.removeEventListener("message", listener);
    }, [projectId]);

    const document = useMemo(() => project ? buildPreviewDocument(project) : "", [project]);
    if (error) return <div className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6"><div className="max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center"><h1 className="text-xl font-black text-slate-950">App unavailable</h1><p className="mt-2 text-sm text-slate-500">{error}</p><Link href="/content-studio" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-extrabold text-white"><ArrowLeft className="h-4 w-4" />Command Center</Link></div></div>;
    if (!project) return <div className="grid min-h-screen place-items-center bg-[#f7f3eb]"><Loader2 className="h-6 w-6 animate-spin text-marigold-600" /></div>;
    if (project.nativeRoute) return <div className="grid min-h-screen place-items-center bg-[#f7f3eb] p-6"><div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-marigold-600" /><p className="mt-3 text-sm font-bold text-slate-700">Opening the native {project.name} workspace…</p><Link href={project.nativeRoute} className="mt-4 inline-flex rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-extrabold text-white">Open now</Link></div></div>;
    return <div className="flex min-h-screen flex-col bg-slate-950"><header className="flex min-h-14 items-center gap-3 border-b border-white/10 px-4 text-white"><Link href="/content-studio" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><ArrowLeft className="h-4 w-4" /></Link><div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold">{project.name}</p><p className="text-[9px] text-slate-500">Organization app</p></div><span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-300"><ShieldCheck className="h-3 w-3" />Sandboxed</span></header><iframe title={project.name} sandbox="allow-scripts" srcDoc={document} className="min-h-0 flex-1 bg-white" /></div>;
}
