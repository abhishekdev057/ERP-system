"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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

export type AssetEntry = {
    id: string;
    name: string;
    source: "Uploads" | "Generated" | "Books";
    type: string;
    workspace: string;
    updatedAt: string;
    size: number | null;
    href: string;
};

const SOURCE_TABS = ["All files", "Uploads", "Generated", "Books"] as const;
const FILE_TYPES = ["PDF", "DOCX", "PPTX", "XLSX", "PNG", "JPG", "MP4", "MP3", "Other"];

function formatSize(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

export default function AssetsWorkspace({ entries }: { entries: AssetEntry[] }) {
    const [source, setSource] = useState<(typeof SOURCE_TABS)[number]>("All files");
    const [query, setQuery] = useState("");
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [sort, setSort] = useState("newest");

    const filtered = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        return entries
            .filter((entry) => source === "All files" || entry.source === source)
            .filter((entry) => selectedTypes.length === 0 || selectedTypes.includes(FILE_TYPES.includes(entry.type) ? entry.type : "Other"))
            .filter((entry) => !normalizedQuery || `${entry.name} ${entry.workspace} ${entry.type}`.toLowerCase().includes(normalizedQuery))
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
            const type = FILE_TYPES.includes(entry.type) ? entry.type : "Other";
            counts[type] = (counts[type] || 0) + 1;
            return counts;
        }, {});
    }, [entries]);

    const toggleType = (type: string) => {
        setSelectedTypes((current) => current.includes(type)
            ? current.filter((entry) => entry !== type)
            : [...current, type]);
    };

    return (
        <div className="page-container page-container-wide nx-assets-page">
            <header className="page-header">
                <div>
                    <h1>Documents &amp; media</h1>
                    <p>Find uploads, generated outputs, and books by source, file type, or workspace.</p>
                </div>
                <Link href="/content-studio/extractor" className="btn btn-primary">
                    <Upload className="h-4 w-4" />
                    Upload files
                </Link>
            </header>

            <div className="nx-assets-layout">
                <section className="nx-assets-main">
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
                                    {FILE_TYPES.map((type) => (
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
                                    <th>Updated</th>
                                    <th>Size</th>
                                    <th><span className="sr-only">Actions</span></th>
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
                        {FILE_TYPES.filter((type) => (typeCounts[type] || 0) > 0).map((type) => (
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
        </div>
    );
}

function FragmentRows({ group, entries }: { group: AssetEntry["source"]; entries: AssetEntry[] }) {
    return (
        <>
            <tr className="nx-assets-group-row">
                <th colSpan={7}>{group} <span>{entries.length}</span></th>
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
