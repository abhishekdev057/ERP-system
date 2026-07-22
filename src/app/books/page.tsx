"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BookOpen, Upload, X } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { fetchUploadWithRetry } from "@/lib/client-upload";

interface Book {
    id: string;
    title: string;
    description?: string;
    fileName: string;
    filePath: string;
    fileSize?: number;
    category: string;
    classLevel?: string;
    pageCount?: number;
    workspaceStats?: {
        totalPages: number;
        extractedPages: number;
        searchablePages: number;
        ocrPages: number;
        notExtractedPages: number;
        extractedQuestionCount: number;
        preparedSetCount: number;
        hasAnyExtraction: boolean;
        statusLabel: string;
    };
    uploadedAt: string;
}

const CATEGORIES = [
    { value: "CLASSES", label: "Classes" },
    { value: "COURSES", label: "Courses" },
    { value: "COACHING", label: "Coaching" },
    { value: "NOTES", label: "Notes" },
    { value: "REFERENCE", label: "Reference" },
    { value: "OTHER", label: "Other" },
];

const CLASS_LEVELS = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
    "College",
    "Competitive",
    "Professional",
];

export default function BooksPage() {
    const [books, setBooks] = useState<Book[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [selectedClass, setSelectedClass] = useState("");
    const [sortBy, setSortBy] = useState("newest");
    const [showUploadModal, setShowUploadModal] = useState(false);

    const [uploadForm, setUploadForm] = useState({
        title: "",
        description: "",
        category: "CLASSES",
        classLevel: "",
        file: null as File | null,
    });

    useEffect(() => {
        fetchBooks();
    }, [selectedCategory, selectedClass]);

    const fetchBooks = async () => {
        setLoading(true);
        try {
            setError(null);
            const params = new URLSearchParams();
            if (selectedCategory) params.append("category", selectedCategory);
            if (selectedClass) params.append("classLevel", selectedClass);

            const response = await fetch(`/api/books?${params.toString()}`);
            if (!response.ok) throw new Error("Books fetch failed");
            const data = await response.json();
            setBooks(data.books || []);
        } catch (error) {
            console.error(error);
            setError("Live library data could not be loaded.");
            toast.error("Failed to load books");
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.type !== "application/pdf") {
            toast.error("Only PDF files are allowed");
            return;
        }

        setUploadForm((prev) => ({ ...prev, file }));
    };

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!uploadForm.file || !uploadForm.title.trim()) {
            toast.error("Please add title and file");
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", uploadForm.file);
            formData.append("title", uploadForm.title.trim());
            formData.append("description", uploadForm.description.trim());
            formData.append("category", uploadForm.category);
            if (uploadForm.classLevel) formData.append("classLevel", uploadForm.classLevel);

            const response = await fetchUploadWithRetry("/api/books/upload", {
                method: "POST",
                body: formData,
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.error || "Upload failed");
            }

            toast.success("Book uploaded");
            setShowUploadModal(false);
            setUploadForm({
                title: "",
                description: "",
                category: "CLASSES",
                classLevel: "",
                file: null,
            });
            fetchBooks();
        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : "Failed to upload book");
        } finally {
            setUploading(false);
        }
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) {
            fetchBooks();
            return;
        }

        setLoading(true);
        try {
            setError(null);
            const response = await fetch("/api/books/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    query: searchQuery,
                    category: selectedCategory || undefined,
                    classLevel: selectedClass || undefined,
                }),
            });

            if (!response.ok) throw new Error("Search failed");
            const data = await response.json();
            setBooks(data.books || []);
        } catch (error) {
            console.error(error);
            setError("Search data could not be loaded.");
            toast.error("Search failed");
        } finally {
            setLoading(false);
        }
    };

    const formatFileSize = (bytes?: number) => {
        if (!bytes && bytes !== 0) return "Size unavailable";
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const categoryCounts = useMemo(() => {
        const counts = new Map<string, number>();
        books.forEach((book) => {
            counts.set(book.category, (counts.get(book.category) || 0) + 1);
        });
        return counts;
    }, [books]);

    const totalPages = useMemo(
        () => books.reduce((sum, book) => sum + (book.pageCount || 0), 0),
        [books]
    );

    const totalExtractedPages = useMemo(
        () =>
            books.reduce(
                (sum, book) => sum + Number(book.workspaceStats?.extractedPages || 0),
                0
            ),
        [books]
    );

    const totalExtractedQuestions = useMemo(
        () =>
            books.reduce(
                (sum, book) => sum + Number(book.workspaceStats?.extractedQuestionCount || 0),
                0
            ),
        [books]
    );

    const recentUploads = useMemo(() => {
        const now = Date.now();
        const sevenDays = 7 * 24 * 60 * 60 * 1000;
        return books.filter((book) => now - new Date(book.uploadedAt).getTime() <= sevenDays).length;
    }, [books]);

    const sortedBooks = useMemo(() => {
        return [...books].sort((a, b) => {
            if (sortBy === "oldest") return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
            if (sortBy === "title") return a.title.localeCompare(b.title);
            if (sortBy === "pages") return (b.pageCount || 0) - (a.pageCount || 0);
            return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
        });
    }, [books, sortBy]);

    return (
        <div className="page-container">
            <header className="page-header nx-books-header">
                <div>
                    <h1>Books</h1>
                    <p>Organize curriculum books, notes, and reference PDFs for search, teaching, and AI-assisted workflows.</p>
                </div>
                <button onClick={() => setShowUploadModal(true)} className="btn btn-primary">
                    <Upload className="h-4 w-4" />
                    Upload book
                </button>
            </header>

            <section className="nx-books-summary" aria-label="Books summary">
                <article><span>Total books</span><strong>{loading ? "—" : books.length}</strong><p>Available in the current scope.</p></article>
                <article><span>Total pages</span><strong>{loading ? "—" : totalPages}</strong><p>Across uploaded PDF books.</p></article>
                <article><span>Recent additions</span><strong>{loading ? "—" : recentUploads}</strong><p>Added during the last 7 days.</p></article>
                <article><span>Extracted pages</span><strong>{loading ? "—" : totalExtractedPages}</strong><p>{loading ? "—" : totalExtractedQuestions} structured questions.</p></article>
            </section>

            <section className="surface p-4 md:p-5 mb-4 library-filter-shell">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                    <div className="md:col-span-2">
                        <label className="text-xs font-semibold text-slate-600 block mb-1">Search</label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                                placeholder="Search title, description, or extracted text"
                                className="input"
                            />
                            <button onClick={handleSearch} className="btn btn-secondary w-full sm:w-auto">
                                Search
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-slate-600 block mb-1">Category</label>
                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="select"
                        >
                            <option value="">All categories</option>
                            {CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value}>
                                    {cat.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-slate-600 block mb-1">Class Level</label>
                        <select
                            value={selectedClass}
                            onChange={(e) => setSelectedClass(e.target.value)}
                            className="select"
                        >
                            <option value="">All levels</option>
                            {CLASS_LEVELS.map((level) => (
                                <option key={level} value={level}>
                                    {level}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-slate-600 block mb-1">Sort by</label>
                        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="select">
                            <option value="newest">Newest first</option>
                            <option value="oldest">Oldest first</option>
                            <option value="title">Title A–Z</option>
                            <option value="pages">Most pages</option>
                        </select>
                    </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                    {loading && books.length === 0
                        ? CATEGORIES.map((cat) => (
                              <span key={cat.value} className="status-badge">
                                  <span className="skeleton skeleton-chip w-24" />
                              </span>
                          ))
                        : CATEGORIES.map((cat) => {
                              const count = categoryCounts.get(cat.value) || 0;
                              return (
                                  <span key={cat.value} className="status-badge">
                                      {cat.label}: {count}
                                  </span>
                              );
                          })}
                    {(selectedCategory || selectedClass || searchQuery) && (
                        <button
                            onClick={() => {
                                setSearchQuery("");
                                setSelectedCategory("");
                                setSelectedClass("");
                            }}
                            className="btn btn-ghost text-xs"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>
            </section>

            {loading ? (
                <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <article key={index} className="surface p-4">
                            <div className="flex items-start justify-between gap-2">
                                <span className="skeleton skeleton-chip w-20" />
                                <span className="skeleton skeleton-chip w-16" />
                            </div>
                            <div className="skeleton skeleton-text w-5/6 mt-4" />
                            <div className="skeleton skeleton-text w-3/4 mt-2" />
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <span className="skeleton skeleton-chip w-20" />
                                <span className="skeleton skeleton-chip w-24" />
                                <span className="skeleton skeleton-chip w-24" />
                            </div>
                        </article>
                    ))}
                </section>
            ) : error ? (
                <section className="surface p-8">
                    <EmptyState
                        icon={BookOpen}
                        title="Could not load books"
                        description={error}
                        action={{ label: "Retry", onClick: fetchBooks }}
                    />
                </section>
            ) : books.length === 0 ? (
                <section className="surface p-8">
                    <EmptyState
                        icon={BookOpen}
                        title="No books found"
                        description="Try changing the filters or upload your first PDF book to get started."
                        action={{ label: "Upload First Book", onClick: () => setShowUploadModal(true) }}
                        secondaryAction={{ label: "Reset Filters", onClick: () => { setSearchQuery(""); setSelectedCategory(""); setSelectedClass(""); } }}
                    />
                </section>
            ) : (
                <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {sortedBooks.map((book) => (
                        <Link
                            key={book.id}
                            href={`/books/${book.id}`}
                            className="surface surface-premium p-4 transition-transform hover:-translate-y-1 library-book-card"
                        >
                            <div className="library-book-card-spine" />
                            <div className="flex items-start justify-between gap-2">
                                <span className="status-badge">PDF · {book.category}</span>
                                {book.classLevel && <span className="status-badge">Class {book.classLevel}</span>}
                            </div>

                            <h3 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">{book.title}</h3>
                            {book.description && (
                                <p className="mt-2 text-sm text-slate-600 line-clamp-2">{book.description}</p>
                            )}

                            <div className="mt-4 grid grid-cols-2 gap-2">
                                <div className="rounded-2xl border border-slate-200 bg-white/70 px-3 py-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                                        Pages
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-slate-900">
                                        {book.workspaceStats?.totalPages || book.pageCount || "?"}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {book.workspaceStats?.extractedPages || 0} extracted
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white/70 px-3 py-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                                        Questions
                                    </p>
                                    <p className="mt-1 text-lg font-bold text-slate-900">
                                        {book.workspaceStats?.extractedQuestionCount || 0}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {book.workspaceStats?.preparedSetCount || 0} prepared set(s)
                                    </p>
                                </div>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                                <span className="status-badge">
                                    {book.workspaceStats?.extractedPages || 0}/{book.workspaceStats?.totalPages || book.pageCount || "?"} pages extracted
                                </span>
                                <span className="status-badge">
                                    {book.workspaceStats?.notExtractedPages || 0} pending
                                </span>
                                {book.workspaceStats?.searchablePages ? (
                                    <span className="status-badge">
                                        {book.workspaceStats.searchablePages} searchable
                                    </span>
                                ) : null}
                                {book.workspaceStats?.ocrPages ? (
                                    <span className="status-badge">
                                        {book.workspaceStats.ocrPages} OCR
                                    </span>
                                ) : null}
                            </div>

                            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-3">
                                <p className="text-sm font-semibold text-slate-900">
                                    {book.workspaceStats?.hasAnyExtraction
                                        ? "Book extraction workspace active"
                                        : "Nothing extracted yet"}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {book.workspaceStats?.hasAnyExtraction
                                        ? `${book.workspaceStats.extractedPages} page(s) reviewed, ${book.workspaceStats.extractedQuestionCount} question(s) structured so far.`
                                        : "Open the custom reader, extract page content, and prepare question sets for Extractor."}
                                </p>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                <span className="status-badge">{book.pageCount || "?"} pages</span>
                                <span className="status-badge">{formatFileSize(book.fileSize)}</span>
                                <span className="status-badge">
                                    {new Date(book.uploadedAt).toLocaleDateString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                    })}
                                </span>
                            </div>

                            <div className="library-book-card-footer">
                                <span>Open details</span>
                                <span>View source</span>
                            </div>
                        </Link>
                    ))}
                </section>
            )}

            {showUploadModal && (
                <div
                    className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm"
                    onMouseDown={(e) => { if (e.target === e.currentTarget) setShowUploadModal(false); }}
                >
                    <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-[32px] border border-slate-200/80 bg-white shadow-[0_40px_120px_-40px_rgba(15,23,42,0.4)]">
                        {/* Header */}
                        <div className="flex shrink-0 items-center gap-4 bg-gradient-to-r from-amber-500 to-orange-400 px-6 py-4">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                                <BookOpen className="h-5 w-5 text-white" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-100">Library</p>
                                <h2 className="text-lg font-bold text-white">Upload PDF Book</h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowUploadModal(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleUpload} className="space-y-4 p-6">
                            <label className="block space-y-1.5">
                                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Title <span className="text-rose-500">*</span></span>
                                <input
                                    type="text"
                                    value={uploadForm.title}
                                    onChange={(e) => setUploadForm((prev) => ({ ...prev, title: e.target.value }))}
                                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-50"
                                    required
                                />
                            </label>

                            <label className="block space-y-1.5">
                                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Description</span>
                                <textarea
                                    value={uploadForm.description}
                                    onChange={(e) => setUploadForm((prev) => ({ ...prev, description: e.target.value }))}
                                    rows={3}
                                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-50"
                                />
                            </label>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <label className="block space-y-1.5">
                                    <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Category</span>
                                    <select
                                        value={uploadForm.category}
                                        onChange={(e) => setUploadForm((prev) => ({ ...prev, category: e.target.value }))}
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-50"
                                    >
                                        {CATEGORIES.map((cat) => (
                                            <option key={cat.value} value={cat.value}>{cat.label}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="block space-y-1.5">
                                    <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Class Level</span>
                                    <select
                                        value={uploadForm.classLevel}
                                        onChange={(e) => setUploadForm((prev) => ({ ...prev, classLevel: e.target.value }))}
                                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-50"
                                    >
                                        <option value="">None</option>
                                        {CLASS_LEVELS.map((level) => (
                                            <option key={level} value={level}>{level}</option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <label className="block space-y-1.5">
                                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">PDF File <span className="text-rose-500">*</span></span>
                                <input
                                    type="file"
                                    accept="application/pdf"
                                    onChange={handleFileChange}
                                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition file:mr-3 file:rounded-xl file:border-0 file:bg-amber-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-amber-700 focus:border-amber-300 focus:ring-4 focus:ring-amber-50"
                                    required
                                />
                                {uploadForm.file && (
                                    <p className="text-xs text-slate-500">Selected: {uploadForm.file.name}</p>
                                )}
                            </label>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button type="button" onClick={() => setShowUploadModal(false)} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-slate-700">
                                    Cancel
                                </button>
                                <button type="submit" disabled={uploading} className="btn btn-primary rounded-2xl px-5 py-2.5 text-sm">
                                    {uploading ? "Uploading…" : "Upload book"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
