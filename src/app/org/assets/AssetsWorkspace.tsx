"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowDownAZ,
    ChevronDown,
    ExternalLink,
    File,
    FileImage,
    FileText,
    Film,
    Filter,
    Music2,
    Search,
    Upload,
} from "lucide-react";
import ResumableAssetUploader, { type ResumableAssetUploaderHandle } from "./ResumableAssetUploader";

export type AssetEntry = {
    id: string;
    name: string;
    source: "Uploads" | "Generated" | "Books";
    type: string;
    workspace: string;
    updatedAt: string;
    size: number | null;
    href: string;
    classLevel?: string | null;
    subject?: string | null;
};

const SOURCE_TABS = ["All files", "Uploads", "Generated", "Books"] as const;
const COMMON_FILE_TYPES = ["PDF", "DOCX", "PPTX", "XLSX", "PNG", "JPG", "MP4", "MP3"];

function normalizedType(value: string) {
    return String(value || "Other").trim().toUpperCase() || "Other";
}

function formatSize(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function TypeIcon({ type }: { type: string }) {
    if (["PNG", "JPG", "JPEG", "WEBP"].includes(type)) return <FileImage aria-hidden="true" />;
    if (["MP4", "MOV", "WEBM"].includes(type)) return <Film aria-hidden="true" />;
    if (["MP3", "WAV", "M4A"].includes(type)) return <Music2 aria-hidden="true" />;
    if (["PDF", "DOCX", "PPTX", "XLSX"].includes(type)) return <FileText aria-hidden="true" />;
    return <File aria-hidden="true" />;
}

export default function AssetsWorkspace({ entries, classLevels, subjects }: { entries: AssetEntry[]; classLevels: string[]; subjects: string[] }) {
    const router = useRouter();
    const uploaderRef = useRef<ResumableAssetUploaderHandle>(null);
    const [source, setSource] = useState<(typeof SOURCE_TABS)[number]>("All files");
    const [query, setQuery] = useState("");
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [sort, setSort] = useState("newest");
    const [uploaderOpen, setUploaderOpen] = useState(false);

    const availableTypes = useMemo(() => {
        const present = new Set(entries.map((entry) => normalizedType(entry.type)));
        return [
            ...COMMON_FILE_TYPES.filter((type) => present.has(type)),
            ...Array.from(present)
                .filter((type) => !COMMON_FILE_TYPES.includes(type))
                .sort((left, right) => left.localeCompare(right)),
        ];
    }, [entries]);

    const filtered = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        return entries
            .filter((entry) => source === "All files" || entry.source === source)
            .filter((entry) => selectedTypes.length === 0 || selectedTypes.includes(normalizedType(entry.type)))
            .filter((entry) => !normalizedQuery || `${entry.name} ${entry.workspace} ${entry.type} ${entry.classLevel || ""} ${entry.subject || ""}`.toLowerCase().includes(normalizedQuery))
            .sort((a, b) => {
                if (sort === "oldest") return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
                if (sort === "name") return a.name.localeCompare(b.name);
                if (sort === "type") return a.type.localeCompare(b.type) || a.name.localeCompare(b.name);
                return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
            });
    }, [entries, query, selectedTypes, sort, source]);

    const grouped = useMemo(() => {
        return (["Uploads", "Generated", "Books"] as const)
            .map((group) => ({ group, entries: filtered.filter((entry) => entry.source === group) }))
            .filter((group) => group.entries.length > 0);
    }, [filtered]);

    const typeCounts = useMemo(() => {
        return entries.reduce<Record<string, number>>((counts, entry) => {
            const type = normalizedType(entry.type);
            counts[type] = (counts[type] || 0) + 1;
            return counts;
        }, {});
    }, [entries]);

    const toggleType = (type: string) => {
        setSelectedTypes((current) => current.includes(type)
            ? current.filter((entry) => entry !== type)
            : [...current, type]);
    };

    const openComputerPicker = () => {
        setUploaderOpen(true);
        uploaderRef.current?.openFilePicker();
    };

    return (
        <div className="page-container page-container-wide nx-assets-page">
            <header className="page-header">
                <div>
                    <h1>Documents &amp; media</h1>
                    <p>Find uploads, generated outputs, and books by source, file type, or workspace.</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={openComputerPicker}>
                    <Upload className="h-4 w-4" />
                    Upload files
                </button>
            </header>

            <div className="nx-assets-layout">
                <section className="nx-assets-main min-w-0">
                    <div className="nx-assets-toolbar">
                        <div className="nx-source-tabs" role="tablist" aria-label="Filter files by source">
                            {SOURCE_TABS.map((tab) => (
                                <button key={tab} type="button" role="tab" aria-selected={source === tab} className={source === tab ? "is-active" : ""} onClick={() => setSource(tab)}>
                                    {tab}
                                </button>
                            ))}
                        </div>

                        <div className="nx-assets-controls">
                            <label className="nx-assets-search">
                                <Search aria-hidden="true" />
                                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files…" aria-label="Search files" />
                            </label>

                            <details className="nx-type-filter">
                                <summary>
                                    <Filter aria-hidden="true" />
                                    File type{selectedTypes.length ? ` (${selectedTypes.length})` : ""}
                                    <ChevronDown aria-hidden="true" />
                                </summary>
                                <div className="nx-type-menu">
                                    <header>
                                        <strong>File extension</strong>
                                        <button type="button" onClick={() => setSelectedTypes([])}>Clear</button>
                                    </header>
                                    {availableTypes.map((type) => (
                                        <label key={type}>
                                            <input type="checkbox" checked={selectedTypes.includes(type)} onChange={() => toggleType(type)} />
                                            <span>{type}</span>
                                            <small>{typeCounts[type] || 0}</small>
                                        </label>
                                    ))}
                                </div>
                            </details>

                            <label className="nx-sort-select">
                                <ArrowDownAZ aria-hidden="true" />
                                <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort files">
                                    <option value="newest">Newest first</option>
                                    <option value="oldest">Oldest first</option>
                                    <option value="name">Name A–Z</option>
                                    <option value="type">File type</option>
                                </select>
                            </label>
                        </div>
                    </div>

                    <div className="nx-assets-table-wrap">
                        <table className="nx-assets-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Source</th>
                                    <th>Type</th>
                                    <th>Workspace</th>
                                    <th>Academic link</th>
                                    <th>Updated</th>
                                    <th>Size</th>
                                    <th aria-label="Actions" />
                                </tr>
                            </thead>
                            <tbody>
                                {grouped.map(({ group, entries: groupEntries }) => (
                                    <FragmentRows key={group} group={group} entries={groupEntries} />
                                ))}
                            </tbody>
                        </table>
                        {filtered.length === 0 ? (
                            <div className="nx-assets-empty">
                                <FileStackEmpty />
                                <strong>No matching files</strong>
                                <p>Clear a source, search, or extension filter to see more results.</p>
                            </div>
                        ) : null}
                    </div>
                    <footer className="nx-assets-count">Showing {filtered.length} of {entries.length} files</footer>
                </section>

                <aside className="nx-assets-summary">
                    <h2>Files by type</h2>
                    <p>Counts reflect every source in this organization.</p>
                    <div>
                        {availableTypes.map((type) => (
                            <button key={type} type="button" onClick={() => setSelectedTypes([type])}>
                                <span>{type}</span>
                                <strong>{typeCounts[type]}</strong>
                            </button>
                        ))}
                    </div>
                    <footer>
                        <span>Total files</span>
                        <strong>{entries.length}</strong>
                    </footer>
                </aside>
            </div>
            <ResumableAssetUploader
                ref={uploaderRef}
                open={uploaderOpen}
                onClose={() => setUploaderOpen(false)}
                onUploaded={() => router.refresh()}
                classLevels={classLevels}
                subjects={subjects}
            />
        </div>
    );
}

function FragmentRows({ group, entries }: { group: AssetEntry["source"]; entries: AssetEntry[] }) {
    return (
        <>
            <tr className="nx-assets-group-row">
                <th colSpan={8}>{group} <span>{entries.length}</span></th>
            </tr>
            {entries.map((entry) => (
                <tr key={entry.id}>
                    <td>
                        <span className={`nx-file-icon is-${entry.type.toLowerCase()}`}><TypeIcon type={entry.type} /></span>
                        <span className="nx-file-name" title={entry.name}>{entry.name}</span>
                    </td>
                    <td>{entry.source}</td>
                    <td><span className="nx-file-type">{entry.type}</span></td>
                    <td>{entry.workspace}</td>
                    <td>{entry.classLevel || entry.subject ? <span className="text-xs font-semibold text-slate-600">{[entry.classLevel, entry.subject].filter(Boolean).join(" · ")}</span> : <span className="text-xs text-slate-400">Not linked</span>}</td>
                    <td>{formatDate(entry.updatedAt)}</td>
                    <td>{formatSize(entry.size)}</td>
                    <td>
                        <Link href={entry.href} aria-label={`Open ${entry.name}`}>
                            <ExternalLink aria-hidden="true" />
                        </Link>
                    </td>
                </tr>
            ))}
        </>
    );
}

function FileStackEmpty() {
    return <FileText aria-hidden="true" />;
}
