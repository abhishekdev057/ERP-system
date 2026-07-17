"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
    Check,
    CircleAlert,
    CloudUpload,
    FileUp,
    Link2,
    Pause,
    Play,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Trash2,
    WifiOff,
    X,
} from "lucide-react";

const MAX_FILE_BYTES = 10 * 1024 * 1024 * 1024;
const PENDING_UPLOADS_KEY = "nexora-resumable-asset-uploads-v1";

type UploadStatus =
    | "needs-file"
    | "ready"
    | "queued"
    | "preparing"
    | "uploading"
    | "paused"
    | "reconnecting"
    | "finalizing"
    | "complete"
    | "error";

type ServerUpload = {
    uploadId: string;
    fileName: string;
    mimeType: string;
    extension: string;
    classLevel?: string | null;
    subject?: string | null;
    sizeBytes: number;
    chunkSize: number;
    totalParts: number;
    uploadedParts: number[];
    uploadedBytes: number;
    progress: number;
    status: string;
    error?: string | null;
    downloadUrl?: string | null;
};

type PendingUpload = {
    localId: string;
    uploadId?: string;
    fileName: string;
    sizeBytes: number;
    lastModified: number;
    mimeType: string;
    fingerprint: string;
    classLevel: string;
    subject: string;
};

type UploadItem = PendingUpload & {
    file?: File;
    status: UploadStatus;
    uploadedBytes: number;
    progress: number;
    speedBytes: number;
    etaSeconds: number | null;
    error?: string;
    downloadUrl?: string | null;
};

function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDuration(seconds: number | null) {
    if (seconds === null || !Number.isFinite(seconds)) return "Calculating…";
    if (seconds < 60) return `${Math.max(1, Math.round(seconds))} sec left`;
    if (seconds < 3600) return `${Math.ceil(seconds / 60)} min left`;
    return `${Math.floor(seconds / 3600)} hr ${Math.ceil((seconds % 3600) / 60)} min left`;
}

function fileFingerprint(file: File) {
    return `${file.name}:${file.size}:${file.lastModified}`;
}

function readPendingUploads(): PendingUpload[] {
    try {
        const value = JSON.parse(window.localStorage.getItem(PENDING_UPLOADS_KEY) || "[]");
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}

function writePendingUploads(records: PendingUpload[]) {
    window.localStorage.setItem(PENDING_UPLOADS_KEY, JSON.stringify(records));
}

async function responseJson<T>(response: Response): Promise<T> {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(String((payload as { error?: string }).error || `Request failed (${response.status}).`));
    }
    return payload as T;
}

function waitForConnection() {
    if (navigator.onLine) return Promise.resolve();
    return new Promise<void>((resolve) => window.addEventListener("online", () => resolve(), { once: true }));
}

function wait(milliseconds: number) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function statusLabel(status: UploadStatus) {
    if (status === "needs-file") return "Select the same file to resume";
    if (status === "ready") return "Add optional academic details, then start";
    if (status === "queued") return "Ready";
    if (status === "preparing") return "Preparing secure upload";
    if (status === "uploading") return "Uploading";
    if (status === "paused") return "Paused — progress saved";
    if (status === "reconnecting") return "Connection lost — waiting to resume";
    if (status === "finalizing") return "Finalizing on server";
    if (status === "complete") return "Upload complete";
    return "Needs attention";
}

export type ResumableAssetUploaderHandle = {
    openFilePicker: () => void;
};

type ResumableAssetUploaderProps = {
    open: boolean;
    onClose: () => void;
    onUploaded: () => void;
    classLevels: string[];
    subjects: string[];
};

const ResumableAssetUploader = forwardRef<ResumableAssetUploaderHandle, ResumableAssetUploaderProps>(function ResumableAssetUploader({
    open,
    onClose,
    onUploaded,
    classLevels,
    subjects,
}, ref) {
    const [items, setItems] = useState<UploadItem[]>([]);
    const [dragging, setDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const itemsRef = useRef(items);
    const activeRef = useRef(new Set<string>());
    const pausedRef = useRef(new Set<string>());
    const requestsRef = useRef(new Map<string, XMLHttpRequest>());
    const pumpQueueRef = useRef<() => void>(() => undefined);

    useImperativeHandle(ref, () => ({
        openFilePicker: () => fileInputRef.current?.click(),
    }), []);

    useEffect(() => {
        itemsRef.current = items;
    }, [items]);

    useEffect(() => {
        const pending = readPendingUploads();
        if (pending.length === 0) return;
        setItems((current) => {
            const currentFingerprints = new Set(current.map((item) => item.fingerprint));
            return [
                ...current,
                ...pending
                    .filter((record) => !currentFingerprints.has(record.fingerprint))
                    .map((record): UploadItem => ({
                        ...record,
                        classLevel: record.classLevel || "",
                        subject: record.subject || "",
                        status: "needs-file",
                        uploadedBytes: 0,
                        progress: 0,
                        speedBytes: 0,
                        etaSeconds: null,
                    })),
            ];
        });
    }, []);

    useEffect(() => {
        const requests = requestsRef.current;
        return () => {
            requests.forEach((request) => request.abort());
        };
    }, []);

    const patchItem = useCallback((localId: string, patch: Partial<UploadItem>) => {
        setItems((current) => {
            const next = current.map((item) => item.localId === localId ? { ...item, ...patch } : item);
            itemsRef.current = next;
            return next;
        });
    }, []);

    const persistItem = useCallback((item: UploadItem, uploadId?: string) => {
        const current = readPendingUploads().filter((record) => record.fingerprint !== item.fingerprint);
        current.push({
            localId: item.localId,
            uploadId: uploadId || item.uploadId,
            fileName: item.fileName,
            sizeBytes: item.sizeBytes,
            lastModified: item.lastModified,
            mimeType: item.mimeType,
            fingerprint: item.fingerprint,
            classLevel: item.classLevel,
            subject: item.subject,
        });
        writePendingUploads(current);
    }, []);

    const clearPersistedItem = useCallback((fingerprint: string) => {
        writePendingUploads(readPendingUploads().filter((record) => record.fingerprint !== fingerprint));
    }, []);

    const uploadChunk = useCallback((input: {
        localId: string;
        uploadId: string;
        partNumber: number;
        chunk: Blob;
        baseUploadedBytes: number;
        totalBytes: number;
    }) => new Promise<ServerUpload>((resolve, reject) => {
        const request = new XMLHttpRequest();
        requestsRef.current.set(input.localId, request);
        const startedAt = performance.now();
        request.open("PUT", `/api/assets/uploads/${input.uploadId}/parts/${input.partNumber}`);
        request.setRequestHeader("Content-Type", "application/octet-stream");
        request.upload.onprogress = (event) => {
            if (!event.lengthComputable) return;
            const elapsedSeconds = Math.max((performance.now() - startedAt) / 1000, 0.1);
            const uploadedBytes = input.baseUploadedBytes + event.loaded;
            const speedBytes = event.loaded / elapsedSeconds;
            patchItem(input.localId, {
                status: "uploading",
                uploadedBytes,
                progress: Math.min(100, (uploadedBytes / input.totalBytes) * 100),
                speedBytes,
                etaSeconds: speedBytes > 0 ? (input.totalBytes - uploadedBytes) / speedBytes : null,
            });
        };
        request.onerror = () => reject(new Error("Connection interrupted."));
        request.onabort = () => reject(new Error("Upload paused."));
        request.onload = () => {
            requestsRef.current.delete(input.localId);
            const payload = (() => {
                try { return JSON.parse(request.responseText); } catch { return {}; }
            })();
            if (request.status >= 200 && request.status < 300 && payload.upload) {
                resolve(payload.upload as ServerUpload);
                return;
            }
            reject(new Error(String(payload.error || `Chunk upload failed (${request.status}).`)));
        };
        request.send(input.chunk);
    }), [patchItem]);

    const runUpload = useCallback(async (localId: string) => {
        if (activeRef.current.has(localId)) return;
        if (activeRef.current.size >= 2) {
            patchItem(localId, { status: "queued" });
            return;
        }
        const initialItem = itemsRef.current.find((item) => item.localId === localId);
        if (!initialItem?.file) return;

        activeRef.current.add(localId);
        pausedRef.current.delete(localId);
        patchItem(localId, { status: "preparing", error: undefined });

        try {
            let serverUpload: ServerUpload | undefined;
            if (initialItem.uploadId) {
                const statusResponse = await fetch(`/api/assets/uploads/${initialItem.uploadId}`, { cache: "no-store" });
                if (statusResponse.ok) {
                    serverUpload = (await responseJson<{ upload: ServerUpload }>(statusResponse)).upload;
                }
            }

            if (!serverUpload) {
                const initiateResponse = await fetch("/api/assets/uploads/initiate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        fileName: initialItem.file.name,
                        mimeType: initialItem.file.type || "application/octet-stream",
                        sizeBytes: initialItem.file.size,
                        fingerprint: initialItem.fingerprint,
                        classLevel: initialItem.classLevel,
                        subject: initialItem.subject,
                    }),
                });
                serverUpload = (await responseJson<{ upload: ServerUpload }>(initiateResponse)).upload;
            }

            patchItem(localId, {
                uploadId: serverUpload.uploadId,
                uploadedBytes: serverUpload.uploadedBytes,
                progress: serverUpload.progress,
            });
            persistItem(initialItem, serverUpload.uploadId);

            const uploadedParts = new Set(serverUpload.uploadedParts);
            let completedBytes = serverUpload.uploadedBytes;
            for (let partNumber = 1; partNumber <= serverUpload.totalParts; partNumber += 1) {
                if (uploadedParts.has(partNumber)) continue;
                if (pausedRef.current.has(localId)) {
                    patchItem(localId, { status: "paused", speedBytes: 0, etaSeconds: null });
                    return;
                }

                const start = (partNumber - 1) * serverUpload.chunkSize;
                const end = Math.min(start + serverUpload.chunkSize, initialItem.file.size);
                const chunk = initialItem.file.slice(start, end);
                let uploaded = false;
                let attempt = 0;

                while (!uploaded) {
                    if (pausedRef.current.has(localId)) {
                        patchItem(localId, { status: "paused", speedBytes: 0, etaSeconds: null });
                        return;
                    }
                    if (!navigator.onLine) {
                        patchItem(localId, { status: "reconnecting", speedBytes: 0, etaSeconds: null });
                        await waitForConnection();
                    }

                    try {
                        serverUpload = await uploadChunk({
                            localId,
                            uploadId: serverUpload.uploadId,
                            partNumber,
                            chunk,
                            baseUploadedBytes: completedBytes,
                            totalBytes: initialItem.file.size,
                        });
                        completedBytes = serverUpload.uploadedBytes;
                        uploaded = true;
                        patchItem(localId, {
                            status: "uploading",
                            uploadedBytes: completedBytes,
                            progress: Math.min(100, (completedBytes / initialItem.file.size) * 100),
                            error: undefined,
                        });
                    } catch (error) {
                        if (pausedRef.current.has(localId)) {
                            patchItem(localId, { status: "paused", speedBytes: 0, etaSeconds: null });
                            return;
                        }
                        attempt += 1;
                        if (attempt >= 5 && navigator.onLine) throw error;
                        patchItem(localId, {
                            status: "reconnecting",
                            speedBytes: 0,
                            etaSeconds: null,
                            error: navigator.onLine ? `Retrying part ${partNumber}…` : undefined,
                        });
                        await waitForConnection();
                        await wait(Math.min(1000 * 2 ** Math.min(attempt, 3), 8000));
                    }
                }
            }

            patchItem(localId, { status: "finalizing", progress: 100, speedBytes: 0, etaSeconds: 0 });
            const completionResponse = await fetch(`/api/assets/uploads/${serverUpload.uploadId}/complete`, {
                method: "POST",
            });
            const completed = (await responseJson<{ upload: ServerUpload }>(completionResponse)).upload;
            patchItem(localId, {
                status: "complete",
                progress: 100,
                uploadedBytes: initialItem.file.size,
                speedBytes: 0,
                etaSeconds: 0,
                downloadUrl: completed.downloadUrl,
                error: undefined,
            });
            clearPersistedItem(initialItem.fingerprint);
            onUploaded();
        } catch (error) {
            patchItem(localId, {
                status: navigator.onLine ? "error" : "reconnecting",
                error: error instanceof Error ? error.message : "Upload failed.",
                speedBytes: 0,
                etaSeconds: null,
            });
        } finally {
            activeRef.current.delete(localId);
            requestsRef.current.delete(localId);
            window.setTimeout(() => pumpQueueRef.current(), 0);
        }
    }, [clearPersistedItem, onUploaded, patchItem, persistItem, uploadChunk]);

    const pumpQueue = useCallback(() => {
        const availableSlots = Math.max(0, 2 - activeRef.current.size);
        itemsRef.current
            .filter((item) => item.status === "queued" && item.file && !activeRef.current.has(item.localId))
            .slice(0, availableSlots)
            .forEach((item) => void runUpload(item.localId));
    }, [runUpload]);

    useEffect(() => {
        pumpQueueRef.current = pumpQueue;
    }, [pumpQueue]);

    useEffect(() => {
        const resumeAfterReconnect = () => {
            itemsRef.current
                .filter((item) => item.status === "reconnecting" && item.file)
                .forEach((item) => void runUpload(item.localId));
        };
        window.addEventListener("online", resumeAfterReconnect);
        return () => window.removeEventListener("online", resumeAfterReconnect);
    }, [runUpload]);

    const addFiles = useCallback((fileList: FileList | File[]) => {
        const selected = Array.from(fileList);
        setItems((current) => {
            const next = [...current];
            for (const file of selected) {
                const fingerprint = fileFingerprint(file);
                const existingIndex = next.findIndex((item) => item.fingerprint === fingerprint);
                if (existingIndex >= 0) {
                    const existing = next[existingIndex];
                    next[existingIndex] = {
                        ...existing,
                        file,
                        mimeType: file.type || existing.mimeType,
                        status: file.size > MAX_FILE_BYTES ? "error" : existing.uploadId ? "queued" : "ready",
                        error: file.size > MAX_FILE_BYTES ? "This file is larger than 10 GB." : undefined,
                    };
                    continue;
                }

                const localId = crypto.randomUUID();
                const item: UploadItem = {
                    localId,
                    file,
                    fileName: file.name,
                    sizeBytes: file.size,
                    lastModified: file.lastModified,
                    mimeType: file.type || "application/octet-stream",
                    fingerprint,
                    classLevel: "",
                    subject: "",
                    status: file.size > MAX_FILE_BYTES || file.size === 0 ? "error" : "ready",
                    uploadedBytes: 0,
                    progress: 0,
                    speedBytes: 0,
                    etaSeconds: null,
                    error: file.size > MAX_FILE_BYTES
                        ? "This file is larger than 10 GB."
                        : file.size === 0
                            ? "Empty files cannot be uploaded."
                            : undefined,
                };
                next.push(item);
                if (!item.error) {
                    persistItem(item);
                }
            }
            itemsRef.current = next;
            return next;
        });
        window.setTimeout(() => pumpQueueRef.current(), 0);
    }, [persistItem]);

    const pauseUpload = (item: UploadItem) => {
        pausedRef.current.add(item.localId);
        requestsRef.current.get(item.localId)?.abort();
        patchItem(item.localId, { status: "paused", speedBytes: 0, etaSeconds: null });
    };

    const updateAcademicLink = (item: UploadItem, patch: { classLevel?: string; subject?: string }) => {
        const next = { ...item, ...patch };
        patchItem(item.localId, patch);
        persistItem(next);
    };

    const resumeUpload = (item: UploadItem) => {
        if (!item.file) {
            fileInputRef.current?.click();
            return;
        }
        pausedRef.current.delete(item.localId);
        patchItem(item.localId, { status: "queued", error: undefined });
        window.setTimeout(() => pumpQueueRef.current(), 0);
    };

    const removeUpload = async (item: UploadItem) => {
        pausedRef.current.add(item.localId);
        requestsRef.current.get(item.localId)?.abort();
        if (item.uploadId && item.status !== "complete") {
            await fetch(`/api/assets/uploads/${item.uploadId}`, { method: "DELETE" }).catch(() => undefined);
        }
        clearPersistedItem(item.fingerprint);
        setItems((current) => current.filter((candidate) => candidate.localId !== item.localId));
    };

    const activeCount = items.filter((item) => ["preparing", "uploading", "reconnecting", "finalizing"].includes(item.status)).length;

    return (
        <>
            <input
                ref={fileInputRef}
                type="file"
                multiple
                className="sr-only"
                onChange={(event) => {
                    if (event.target.files) addFiles(event.target.files);
                    event.target.value = "";
                }}
            />
            {open ? <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-upload-title"
            onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[30px] border border-white/70 bg-[#fffdf7] shadow-[0_40px_120px_-35px_rgba(15,23,42,0.55)]">
                <header className="flex shrink-0 items-start gap-4 border-b border-slate-200/80 px-5 py-5 sm:px-7">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-marigold-100 text-marigold-700">
                        <CloudUpload className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-marigold-700">Documents &amp; media</p>
                        <h2 id="asset-upload-title" className="mt-1 text-2xl font-bold tracking-[-0.03em] text-slate-950">Upload from your computer</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-500">Up to 10 GB per file. Progress is saved after every 8 MB chunk.</p>
                    </div>
                    <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:text-slate-900" aria-label="Close uploader">
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
                        onDragOver={(event) => event.preventDefault()}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(event) => {
                            event.preventDefault();
                            setDragging(false);
                            addFiles(event.dataTransfer.files);
                        }}
                        className={`flex w-full flex-col items-center justify-center rounded-[24px] border-2 border-dashed px-6 py-8 text-center transition ${dragging ? "border-marigold-500 bg-marigold-50" : "border-slate-300 bg-white hover:border-marigold-400 hover:bg-marigold-50/40"}`}
                    >
                        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-950 text-white shadow-lg shadow-slate-950/15">
                            <FileUp className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <strong className="mt-4 text-sm font-extrabold text-slate-950">Drop files here or choose from computer</strong>
                        <span className="mt-1 text-xs text-slate-500">Documents, images, audio, video, archives, and other file types</span>
                    </button>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-600">
                            <ShieldCheck className="h-4 w-4 text-forest-600" /> Private organization storage
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-600">
                            <RotateCcw className="h-4 w-4 text-marigold-700" /> Automatic reconnect &amp; resume
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-600">
                            <Link2 className="h-4 w-4 text-seal-600" /> Available across connected apps
                        </div>
                    </div>

                    {items.length > 0 ? (
                        <div className="mt-5 space-y-3" aria-live="polite">
                            {items.map((item) => (
                                <article key={item.localId} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="flex items-start gap-3">
                                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.status === "complete" ? "bg-forest-100 text-forest-700" : item.status === "error" ? "bg-seal-100 text-seal-700" : "bg-marigold-100 text-marigold-700"}`}>
                                            {item.status === "complete" ? <Check className="h-4 w-4" /> : item.status === "reconnecting" ? <WifiOff className="h-4 w-4" /> : item.status === "error" ? <CircleAlert className="h-4 w-4" /> : <FileUp className="h-4 w-4" />}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                                                <div className="min-w-0">
                                                    <h3 className="truncate text-sm font-extrabold text-slate-950" title={item.fileName}>{item.fileName}</h3>
                                                    <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{formatBytes(item.sizeBytes)} · {statusLabel(item.status)}</p>
                                                </div>
                                                <strong className="text-sm font-black tabular-nums text-slate-900">{Math.round(item.progress)}%</strong>
                                            </div>

                                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div className={`h-full rounded-full transition-[width] duration-200 ${item.status === "complete" ? "bg-forest-600" : item.status === "error" ? "bg-seal-500" : "bg-gradient-to-r from-marigold-500 to-marigold-700"}`} style={{ width: `${Math.max(item.progress, item.status === "preparing" ? 1.5 : 0)}%` }} />
                                            </div>

                                            {item.status === "ready" ? <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                                <label className="text-[10px] font-extrabold text-slate-600">Class (optional)
                                                    <select value={item.classLevel} onChange={(event) => updateAcademicLink(item, { classLevel: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-marigold-400">
                                                        <option value="">Not linked</option>
                                                        {classLevels.map((value) => <option key={value} value={value}>{value}</option>)}
                                                    </select>
                                                </label>
                                                <label className="text-[10px] font-extrabold text-slate-600">Subject (optional)
                                                    <select value={item.subject} onChange={(event) => updateAcademicLink(item, { subject: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-marigold-400">
                                                        <option value="">Not linked</option>
                                                        {subjects.map((value) => <option key={value} value={value}>{value}</option>)}
                                                    </select>
                                                </label>
                                            </div> : item.classLevel || item.subject ? <p className="mt-2 text-[10px] font-semibold text-slate-500">Linked to {[item.classLevel, item.subject].filter(Boolean).join(" · ")}</p> : null}

                                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                                <span>{formatBytes(item.uploadedBytes)} of {formatBytes(item.sizeBytes)}</span>
                                                {item.status === "uploading" ? <span>{formatBytes(item.speedBytes)}/s · {formatDuration(item.etaSeconds)}</span> : null}
                                                {item.error ? <span className="font-semibold text-seal-700">{item.error}</span> : null}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                                        {["preparing", "uploading", "reconnecting"].includes(item.status) ? (
                                            <button type="button" onClick={() => pauseUpload(item)} className="btn btn-secondary text-xs"><Pause className="h-3.5 w-3.5" /> Pause</button>
                                        ) : null}
                                        {["ready", "paused", "needs-file"].includes(item.status) ? (
                                            <button type="button" onClick={() => resumeUpload(item)} className="btn btn-secondary text-xs"><Play className="h-3.5 w-3.5" /> {item.status === "ready" ? "Start upload" : item.file ? "Resume" : "Select file"}</button>
                                        ) : null}
                                        {item.status === "error" && item.file ? (
                                            <button type="button" onClick={() => void runUpload(item.localId)} className="btn btn-secondary text-xs"><RefreshCw className="h-3.5 w-3.5" /> Retry</button>
                                        ) : null}
                                        {item.status === "complete" && item.downloadUrl ? (
                                            <a href={item.downloadUrl} className="btn btn-secondary text-xs">Open file</a>
                                        ) : null}
                                        {item.status !== "finalizing" ? (
                                            <button type="button" onClick={() => void removeUpload(item)} className="btn btn-ghost text-xs text-seal-700"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                                        ) : null}
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : null}
                </div>

                <footer className="flex shrink-0 flex-col gap-3 border-t border-slate-200 bg-white/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                    <p className="text-xs font-semibold text-slate-500">
                        {activeCount > 0 ? `${activeCount} upload${activeCount === 1 ? "" : "s"} running — you can close this panel.` : "Interrupted uploads remain resumable after you return."}
                    </p>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary">Add more</button>
                        <button type="button" onClick={onClose} className="btn btn-primary">Done</button>
                    </div>
                </footer>
            </div>
        </div> : null}
        </>
    );
});

export default ResumableAssetUploader;
