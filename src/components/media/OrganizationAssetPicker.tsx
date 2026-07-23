"use client";

import { useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Check,
    FileText,
    ImageIcon,
    Loader2,
    Search,
    Sparkles,
    Building2,
    GraduationCap,
    Users,
    Video,
} from "lucide-react";
import type {
    OrganizationAsset,
    OrganizationAssetKind,
    OrganizationAssetSource,
} from "@/lib/organization-assets";

type AssetSourceFilter = "all" | OrganizationAssetSource;

type OrganizationAssetPickerProps = {
    value?: string;
    onSelect: (asset: OrganizationAsset | null) => void;
    allowedKinds?: OrganizationAssetKind[];
    className?: string;
    compact?: boolean;
};

const SOURCE_TABS: Array<{ id: AssetSourceFilter; label: string }> = [
    { id: "all", label: "All" },
    { id: "institute", label: "Institute" },
    { id: "students", label: "Students" },
    { id: "staff", label: "Staff" },
    { id: "uploads", label: "Uploads" },
    { id: "generated", label: "Generated" },
    { id: "books", label: "Books" },
];

function AssetIcon({ asset }: { asset: OrganizationAsset }) {
    if (asset.source === "institute") return <Building2 className="h-4 w-4" />;
    if (asset.source === "students") return <GraduationCap className="h-4 w-4" />;
    if (asset.source === "staff") return <Users className="h-4 w-4" />;
    if (asset.source === "books") return <BookOpen className="h-4 w-4" />;
    if (asset.kind === "video") return <Video className="h-4 w-4" />;
    if (asset.kind === "image") return <ImageIcon className="h-4 w-4" />;
    if (asset.source === "generated") return <Sparkles className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
}

export function OrganizationAssetPicker({
    value,
    onSelect,
    allowedKinds,
    className = "",
    compact = false,
}: OrganizationAssetPickerProps) {
    const [assets, setAssets] = useState<OrganizationAsset[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [source, setSource] = useState<AssetSourceFilter>("all");
    const [extension, setExtension] = useState("all");

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            setError("");
            try {
                const response = await fetch("/api/assets?shareable=true", { cache: "no-store" });
                const data = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(data.error || "Assets could not be loaded.");
                if (!cancelled) setAssets(Array.isArray(data.assets) ? data.assets : []);
            } catch (loadError) {
                if (!cancelled) {
                    setError(loadError instanceof Error ? loadError.message : "Assets could not be loaded.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        void load();
        return () => {
            cancelled = true;
        };
    }, []);

    const extensions = useMemo(
        () => Array.from(new Set(assets.map((asset) => asset.extension).filter(Boolean))).sort(),
        [assets]
    );

    const visibleAssets = useMemo(() => {
        const query = search.trim().toLowerCase();
        return assets.filter((asset) => {
            if (source !== "all" && asset.source !== source) return false;
            if (extension !== "all" && asset.extension !== extension) return false;
            if (allowedKinds?.length && !allowedKinds.includes(asset.kind)) return false;
            if (!query) return true;
            return `${asset.name} ${asset.description || ""} ${asset.extension}`.toLowerCase().includes(query);
        });
    }, [allowedKinds, assets, extension, search, source]);

    return (
        <div className={`overflow-hidden rounded-[22px] border border-slate-200 bg-white ${className}`}>
            <div className="border-b border-slate-100 p-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search organization assets"
                            className="min-w-0 flex-1 bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                        />
                    </div>
                    <select
                        value={extension}
                        onChange={(event) => setExtension(event.target.value)}
                        aria-label="Filter by file type"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 outline-none"
                    >
                        <option value="all">All file types</option>
                        {extensions.map((item) => (
                            <option key={item} value={item}>{item.toUpperCase()}</option>
                        ))}
                    </select>
                </div>
                <div className="mt-3 flex gap-1 overflow-x-auto">
                    {SOURCE_TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSource(tab.id)}
                            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                                source === tab.id
                                    ? "bg-slate-950 text-white"
                                    : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`${compact ? "max-h-64" : "max-h-[420px]"} overflow-y-auto p-2`}>
                {loading ? (
                    <div className="flex min-h-28 items-center justify-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading organization assets…
                    </div>
                ) : error ? (
                    <div className="m-2 rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
                ) : visibleAssets.length ? (
                    <div className="space-y-1.5">
                        {visibleAssets.map((asset) => {
                            const selected = value === asset.assetKey;
                            return (
                                <button
                                    key={asset.assetKey}
                                    type="button"
                                    onClick={() => onSelect(selected ? null : asset)}
                                    className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                                        selected
                                            ? "border-marigold-300 bg-marigold-50/70 shadow-[0_12px_30px_-24px_rgba(37,99,235,0.8)]"
                                            : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                                    }`}
                                >
                                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-500">
                                        {asset.previewUrl && asset.kind === "image" ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={asset.previewUrl} alt="" className="h-full w-full object-cover" />
                                        ) : (
                                            <AssetIcon asset={asset} />
                                        )}
                                        {selected ? (
                                            <span className="absolute inset-0 flex items-center justify-center bg-marigold-600/85 text-white">
                                                <Check className="h-4 w-4" />
                                            </span>
                                        ) : null}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-slate-900">{asset.name}</p>
                                        <p className="mt-1 truncate text-[10px] text-slate-500">
                                            {asset.source} · {asset.extension.toUpperCase()}
                                            {asset.size ? ` · ${(asset.size / (1024 * 1024)).toFixed(1)} MB` : ""}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex min-h-28 items-center justify-center px-6 text-center text-xs text-slate-500">
                        No matching files. Try another source or file type.
                    </div>
                )}
            </div>
        </div>
    );
}

export type { OrganizationAsset };
