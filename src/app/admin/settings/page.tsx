"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { AdminBanner, Panel, Pill, adminInputClass, formatAdminDate } from "@/components/admin/AdminUI";

type Slot = "text" | "textFallback" | "image" | "imageFallback";
type Models = Record<Slot, string>;
type Option = { id: string; name: string };
type Check = { ok: true; servedBy: string | null } | { ok: false; error: string };
type Checks = Partial<Record<Slot, Check>>;
type FixedModel = { id: string; available: boolean | null };
type Settings = {
    models: Models;
    defaults: Models;
    options: { text: Option[]; image: Option[] };
    listError: string | null;
    fixed: { video: FixedModel; search: FixedModel };
    updatedAt: string | null;
    updatedByName: string | null;
};

const GROUPS: Array<{ kind: "text" | "image"; title: string; description: string; slots: Array<{ slot: Slot; label: string; hint: string }> }> = [
    {
        kind: "text",
        title: "Reading and writing",
        description: "Question extractor, OMR, books, AI knowledge, captions, YouTube replies and polls, Build Studio.",
        slots: [
            { slot: "text", label: "Main model", hint: "Used first for every job in this list." },
            { slot: "textFallback", label: "Backup model", hint: "The extractor, OMR, AI knowledge, the scheduler and Build Studio try this if the main model fails." },
        ],
    },
    {
        kind: "image",
        title: "Pictures",
        description: "Media Studio posters and Visual slides.",
        slots: [
            { slot: "image", label: "Main model (Nexen 2)", hint: "Used for Visual slides and for posters with a logo, photo or exact text." },
            { slot: "imageFallback", label: "Fast model (Nexen)", hint: "Used for quick posters, and as the backup in Media Studio." },
        ],
    },
];
const SLOTS: Slot[] = ["text", "textFallback", "image", "imageFallback"];

function CheckNote({ check }: { check?: Check }) {
    if (!check) return null;
    if (!check.ok) return <p role="alert" className="text-sm font-medium text-seal-700">Did not work: {check.error}</p>;
    if (check.servedBy) {
        return <p className="text-sm font-medium text-amber-800">Works, but Google answered with {check.servedBy} instead. Choose that one to know exactly what you get.</p>;
    }
    return <p className="text-sm font-medium text-emerald-700">Works. It answered a test call just now.</p>;
}

function FixedRow({ title, model, note }: { title: string; model: FixedModel; note: string }) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-64">
                <p className="text-sm font-bold text-ink">{title}</p>
                <p className="mt-0.5 break-all text-sm text-ink-soft">{model.id}</p>
                <p className="mt-1 max-w-prose text-sm leading-6 text-ink-soft">{note}</p>
            </div>
            {model.available === null ? null : model.available ? <Pill tone="ok">Available</Pill> : <Pill tone="danger">Stopped by Google</Pill>}
        </div>
    );
}

export default function AdminSettingsPage() {
    const [settings, setSettings] = useState<Settings | null>(null);
    const [draft, setDraft] = useState<Models | null>(null);
    const [checks, setChecks] = useState<Checks>({});
    const [loadError, setLoadError] = useState<string | null>(null);
    const [busy, setBusy] = useState<"save" | "check" | null>(null);

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            const response = await fetch("/api/admin/settings/gemini", { cache: "no-store" });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            setSettings(data);
            setDraft(data.models);
        } catch (error) {
            setLoadError((error instanceof Error && error.message) || "The settings could not be loaded.");
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const changed = settings && draft ? SLOTS.filter((slot) => draft[slot] !== settings.models[slot]) : [];
    const pictureChanged = changed.some((slot) => slot.startsWith("image"));
    const isDefault = Boolean(settings && draft && SLOTS.every((slot) => draft[slot] === settings.defaults[slot]));

    const choose = (slot: Slot, id: string) => {
        setDraft((current) => (current ? { ...current, [slot]: id } : current));
        setChecks((current) => ({ ...current, [slot]: undefined }));
    };

    const send = async (method: "PUT" | "POST") => {
        setBusy(method === "PUT" ? "save" : "check");
        try {
            const response = await fetch("/api/admin/settings/gemini", {
                method,
                headers: { "Content-Type": "application/json" },
                body: method === "PUT" ? JSON.stringify(draft) : undefined,
            });
            const data = await response.json().catch(() => ({}));
            if (data.checks) setChecks((current) => ({ ...current, ...data.checks }));
            if (!response.ok) throw new Error(data.error || "That did not work. Please try again.");
            if (method === "PUT") {
                setSettings((current) => (current ? { ...current, models: data.models, updatedAt: data.updatedAt ?? current.updatedAt, updatedByName: data.updatedByName ?? current.updatedByName } : current));
                setDraft(data.models);
                toast.success("Saved. New AI jobs use these models.");
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "That did not work. Please try again.");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="page-container page-container-wide space-y-6">
            <AdminBanner
                photo="studio"
                title={<>Settings <em>for Nexora</em></>}
                description="Choose which Gemini models do the AI work for every institute."
                actions={
                    <button type="button" className="adm-banner-btn" onClick={() => void send("POST")} disabled={!settings || busy !== null}>
                        {busy === "check" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                        {busy === "check" ? "Checking…" : "Check text models"}
                    </button>
                }
            />

            {loadError ? (
                <div role="alert" className="surface flex flex-wrap items-center justify-between gap-4 p-5">
                    <p className="text-sm font-medium text-seal-700">{loadError}</p>
                    <button type="button" className="btn btn-secondary" onClick={() => void load()}>Try again</button>
                </div>
            ) : null}

            {!settings && !loadError ? (
                <div className="surface flex items-center gap-3 p-6 text-sm text-ink-soft" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Asking Google which models are available…
                </div>
            ) : null}

            {settings && draft ? (
                <form
                    className="space-y-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void send("PUT");
                    }}
                >
                    {settings.listError ? (
                        <p role="alert" className="surface p-5 text-sm font-medium text-seal-700">
                            Google&apos;s model list could not be loaded, so models can&apos;t be switched right now. {settings.listError}
                        </p>
                    ) : null}

                    {GROUPS.map((group) => (
                        <Panel key={group.kind} title={`Gemini: ${group.title.toLowerCase()}`} description={group.description}>
                            <div className="grid gap-6 lg:grid-cols-2">
                                {group.slots.map(({ slot, label, hint }) => {
                                    const options = settings.options[group.kind];
                                    const listed = options.some((option) => option.id === draft[slot]);
                                    return (
                                        <div key={slot} className="flex min-w-0 flex-col gap-2">
                                            <label htmlFor={`model-${slot}`} className="text-sm font-bold text-ink">{label}</label>
                                            <select
                                                id={`model-${slot}`}
                                                className={adminInputClass}
                                                value={draft[slot]}
                                                disabled={options.length === 0 || busy !== null}
                                                aria-describedby={`hint-${slot}`}
                                                onChange={(event) => choose(slot, event.target.value)}
                                            >
                                                {listed ? null : <option value={draft[slot]}>{draft[slot]}</option>}
                                                {options.map((option) => (
                                                    <option key={option.id} value={option.id}>
                                                        {option.name} ({option.id}){option.id === settings.defaults[slot] ? ", default" : ""}
                                                    </option>
                                                ))}
                                            </select>
                                            <p id={`hint-${slot}`} className="text-sm leading-6 text-ink-soft">{hint}</p>
                                            {!listed && options.length > 0 ? <p className="text-sm font-medium text-seal-700">Google no longer lists this model. Choose another one.</p> : null}
                                            <CheckNote check={checks[slot]} />
                                        </div>
                                    );
                                })}
                            </div>
                        </Panel>
                    ))}

                    <div className="surface flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                        <div className="min-w-0 flex-1 basis-72 text-sm leading-6 text-ink-soft" aria-live="polite">
                            {changed.length > 0
                                ? `Each new model is tested before it is saved.${pictureChanged ? " Testing a picture model makes one small picture, which Google charges for." : ""}`
                                : settings.updatedAt
                                    ? `Last changed ${formatAdminDate(settings.updatedAt)}${settings.updatedByName ? ` by ${settings.updatedByName}` : ""}.`
                                    : "These are the default models."}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {!isDefault && !settings.listError ? (
                                <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => { setDraft(settings.defaults); setChecks({}); }}>
                                    Use defaults
                                </button>
                            ) : null}
                            <button type="submit" className="btn btn-primary" disabled={changed.length === 0 || busy !== null}>
                                {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
                                {busy === "save" ? "Testing and saving…" : "Test and save"}
                            </button>
                        </div>
                    </div>

                    <Panel title="Can't be switched here">
                        <div className="divide-y divide-parchment-line">
                            <FixedRow
                                title="Videos in Media Studio"
                                model={settings.fixed.video}
                                note={settings.fixed.video.available === false
                                    ? "Videos can't be made until Nexora moves to Google's new video model. That needs a code change."
                                    : "Video models each work differently, so a new one needs a code change."}
                            />
                            <FixedRow
                                title="Search inside AI knowledge"
                                model={settings.fixed.search}
                                note="A different model would mean reading every institute's records again."
                            />
                        </div>
                    </Panel>
                </form>
            ) : null}
        </div>
    );
}
