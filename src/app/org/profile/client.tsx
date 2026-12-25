"use client";

import { useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
    Building2,
    Globe,
    ImagePlus,
    Languages,
    Mail,
    MapPin,
    Phone,
    Save,
    Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { SafeImage } from "@/components/ui/SafeImage";
import {
    BRAND_TONE_OPTIONS,
    DOCUMENT_TYPE_SUGGESTIONS,
    ORG_TYPE_OPTIONS,
    buildOrganizationAiContext,
    computeOrganizationProfileCompletion,
} from "@/lib/organization-profile";
import { TOOL_REGISTRY, normalizeToolIds } from "@/lib/tool-registry";
import { fetchUploadWithRetry } from "@/lib/client-upload";

type OrganizationProfilePageData = {
    id: string;
    name: string;
    logo: string | null;
    allowedTools: string[];
    orgType: string | null;
    tagline: string | null;
    description: string | null;
    location: string | null;
    website: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    primaryContactName: string | null;
    audienceSummary: string | null;
    boards: string[];
    classLevels: string[];
    subjects: string[];
    languages: string[];
    documentTypes: string[];
    workflowNeeds: string | null;
    creativeNeeds: string | null;
    aiGoals: string | null;
    brandTone: string | null;
    notesForAI: string | null;
    _count: {
        pdfDocuments: number;
        books: number;
        users: number;
        generatedMedia: number;
    };
};

type Props = {
    organization: OrganizationProfilePageData;
};

type FormState = {
    name: string;
    orgType: string;
    tagline: string;
    description: string;
    location: string;
    website: string;
    contactEmail: string;
    contactPhone: string;
    primaryContactName: string;
    audienceSummary: string;
    boards: string;
    classLevels: string;
    subjects: string;
    languages: string;
    documentTypes: string;
    workflowNeeds: string;
    creativeNeeds: string;
    aiGoals: string;
    brandTone: string;
    notesForAI: string;
};

function joinTags(values: string[]): string {
    return values.join("\n");
}

function buildInitialState(organization: OrganizationProfilePageData): FormState {
    return {
        name: organization.name || "",
        orgType: organization.orgType || "",
        tagline: organization.tagline || "",
        description: organization.description || "",
        location: organization.location || "",
        website: organization.website || "",
        contactEmail: organization.contactEmail || "",
        contactPhone: organization.contactPhone || "",
        primaryContactName: organization.primaryContactName || "",
        audienceSummary: organization.audienceSummary || "",
        boards: joinTags(organization.boards),
        classLevels: joinTags(organization.classLevels),
        subjects: joinTags(organization.subjects),
        languages: joinTags(organization.languages),
        documentTypes: joinTags(organization.documentTypes),
        workflowNeeds: organization.workflowNeeds || "",
        creativeNeeds: organization.creativeNeeds || "",
        aiGoals: organization.aiGoals || "",
        brandTone: organization.brandTone || "",
        notesForAI: organization.notesForAI || "",
    };
}

function splitTags(raw: string): string[] {
    return raw
        .split(/\n|,/g)
        .map((item) => item.trim())
        .filter(Boolean);
}

function FieldLabel({ title, hint }: { title: string; hint?: string }) {
    return (
        <label className="block">
            <span className="text-sm font-semibold text-slate-900">{title}</span>
            {hint ? <span className="block text-xs text-slate-500 mt-1">{hint}</span> : null}
        </label>
    );
}

export default function OrganizationProfileClient({ organization }: Props) {
    const { update: updateSession } = useSession();
    const [form, setForm] = useState<FormState>(() => buildInitialState(organization));
    const [logo, setLogo] = useState<string | null>(organization.logo);
    const [saving, setSaving] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const completion = useMemo(
        () =>
            computeOrganizationProfileCompletion({
                logo,
                orgType: form.orgType,
                description: form.description,
                location: form.location,
                boards: splitTags(form.boards),
                classLevels: splitTags(form.classLevels),
                subjects: splitTags(form.subjects),
                languages: splitTags(form.languages),
                workflowNeeds: form.workflowNeeds,
                aiGoals: form.aiGoals,
                creativeNeeds: form.creativeNeeds,
            }),
        [form, logo]
    );

    const aiBrief = useMemo(
        () =>
            buildOrganizationAiContext({
                name: form.name || organization.name,
                orgType: form.orgType,
                tagline: form.tagline,
                description: form.description,
                location: form.location,
                audienceSummary: form.audienceSummary,
                boards: splitTags(form.boards),
                classLevels: splitTags(form.classLevels),
                subjects: splitTags(form.subjects),
                languages: splitTags(form.languages),
                documentTypes: splitTags(form.documentTypes),
                workflowNeeds: form.workflowNeeds,
                creativeNeeds: form.creativeNeeds,
                aiGoals: form.aiGoals,
                brandTone: form.brandTone,
                notesForAI: form.notesForAI,
            }),
        [form, organization.name]
    );

    function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((current) => ({ ...current, [key]: value }));
    }

    async function handleSave() {
        setSaving(true);
        try {
            const response = await fetch("/api/org/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "Failed to save institute profile");
            }

            toast.success("Institute profile updated");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to save institute profile";
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    async function handleLogoChange(file: File | null) {
        if (!file) return;
        setUploadingLogo(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const response = await fetchUploadWithRetry("/api/uploads/logo", {
                method: "POST",
                body: formData,
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "Failed to upload logo");
            }
            setLogo(data.logo || null);
            // Refresh the session so the topbar shows the new logo right away.
            void updateSession();
            toast.success("Logo updated");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to upload logo";
            toast.error(message);
        } finally {
            setUploadingLogo(false);
        }
    }

    const infoCards = [
        { label: "Team members", value: organization._count.users },
        { label: "Papers and documents", value: organization._count.pdfDocuments },
        { label: "Books", value: organization._count.books },
        { label: "Images and videos made", value: organization._count.generatedMedia },
    ];

    const enabledTools = useMemo(
        () => TOOL_REGISTRY.filter((tool) => normalizeToolIds(organization.allowedTools).includes(tool.id)),
        [organization.allowedTools]
    );

    return (
        <div className="space-y-8">
            <header className="page-header">
                <div>
                    <h1>Institute profile</h1>
                    <p>Your name, classes and contact details. The AI tools read this too, so papers, posts and replies come out in your institute&apos;s own style.</p>
                </div>
                <div className="w-full max-w-[240px]">
                    <div className="w-full">
                        <p className="flex justify-between text-sm text-ink-soft">
                            <span>{completion.completed} of {completion.total} parts filled</span>
                            <strong className="text-ink">{completion.percent}%</strong>
                        </p>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-parchment-deep" aria-hidden="true">
                            <div className="h-full rounded-full bg-marigold-500" style={{ width: `${completion.percent}%` }} />
                        </div>
                    </div>
                </div>
            </header>

            <section className="operations-metric-grid is-four" aria-label="What is in Nexora so far">
                {infoCards.map((card) => (
                    <article key={card.label}>
                        <span>{card.label}</span>
                        <strong>{card.value}</strong>
                    </article>
                ))}
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.95fr)]">
                <div className="space-y-6">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                            <div className="flex items-start gap-4">
                                <SafeImage
                                    src={logo}
                                    alt={form.name || organization.name}
                                    className="h-24 w-24 rounded-3xl border border-slate-200 bg-white object-contain p-3"
                                    fallback={
                                        <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-slate-100">
                                            <Building2 className="h-10 w-10 text-slate-400" />
                                        </div>
                                    }
                                />
                                <div className="space-y-2">
                                    <h2 className="text-lg font-bold text-slate-950">Identity and contact</h2>
                                    <p className="max-w-2xl text-sm text-slate-600">
                                        Your name, place and how people reach you.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        disabled={uploadingLogo}
                                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <ImagePlus className="h-4 w-4" />
                                        {uploadingLogo ? "Uploading logo..." : "Upload logo"}
                                    </button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(event) => handleLogoChange(event.target.files?.[0] || null)}
                                    />
                                </div>
                            </div>
                            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                <p className="font-semibold">Fill these first</p>
                                <p className="mt-1 text-xs leading-5 text-amber-800">
                                    Type, students, subjects and the papers you make.
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <FieldLabel title="Institute name" hint="Shown on your pages, papers and slides." />
                                <input
                                    value={form.name}
                                    onChange={(event) => updateField("name", event.target.value)}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Greenfield Institute"
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Type" hint="School, coaching institute, academy, college, etc." />
                                <input
                                    list="org-type-options"
                                    value={form.orgType}
                                    onChange={(event) => updateField("orgType", event.target.value)}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Coaching Institute"
                                />
                                <datalist id="org-type-options">
                                    {ORG_TYPE_OPTIONS.map((option) => (
                                        <option key={option} value={option} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <FieldLabel title="Tagline" hint="One line used on posters and posts." />
                                <input
                                    value={form.tagline}
                                    onChange={(event) => updateField("tagline", event.target.value)}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Competitive exam preparation with bilingual learning support"
                                />
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <FieldLabel title="About" hint="What you teach, and what you are known for." />
                                <textarea
                                    value={form.description}
                                    onChange={(event) => updateField("description", event.target.value)}
                                    rows={5}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="For example: coaching for classes 9 to 12, with weekly tests and small batches."
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Location" hint="Campus/locality, district, state or service region." />
                                <div className="relative">
                                    <MapPin className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                                    <input
                                        value={form.location}
                                        onChange={(event) => updateField("location", event.target.value)}
                                        className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="Jaipur, Rajasthan"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Website" hint="Optional public website or landing page." />
                                <div className="relative">
                                    <Globe className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                                    <input
                                        value={form.website}
                                        onChange={(event) => updateField("website", event.target.value)}
                                        className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="www.example.com"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Primary contact name" hint="The person we should talk to." />
                                <input
                                    value={form.primaryContactName}
                                    onChange={(event) => updateField("primaryContactName", event.target.value)}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Full name"
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Contact phone" hint="For your own records." />
                                <div className="relative">
                                    <Phone className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                                    <input
                                        value={form.contactPhone}
                                        onChange={(event) => updateField("contactPhone", event.target.value)}
                                        className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="+91 98765 43210"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <FieldLabel title="Contact email" hint="For messages about your institute." />
                                <div className="relative">
                                    <Mail className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                                    <input
                                        value={form.contactEmail}
                                        onChange={(event) => updateField("contactEmail", event.target.value)}
                                        className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="info@institute.com"
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-950">What you teach</h2>
                        <p className="mt-2 text-sm text-slate-600">
                            The AI uses this when it makes papers, notes and posts.
                        </p>
                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                            <div className="space-y-2 md:col-span-2">
                                <FieldLabel title="Your students" hint="Who studies with you?" />
                                <textarea
                                    value={form.audienceSummary}
                                    onChange={(event) => updateField("audienceSummary", event.target.value)}
                                    rows={4}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Competitive exam aspirants, rural Hindi-medium learners, UG agriculture students, etc."
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Boards / exams" hint="One item per line or comma-separated." />
                                <textarea
                                    value={form.boards}
                                    onChange={(event) => updateField("boards", event.target.value)}
                                    rows={5}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder={"REET\nCUET\nAgriculture Supervisor"}
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Classes" hint="What levels do you teach?" />
                                <textarea
                                    value={form.classLevels}
                                    onChange={(event) => updateField("classLevels", event.target.value)}
                                    rows={5}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder={"Class 9-10\nClass 11-12\nUG Agriculture"}
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Subjects" hint="The subjects you teach most." />
                                <textarea
                                    value={form.subjects}
                                    onChange={(event) => updateField("subjects", event.target.value)}
                                    rows={5}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder={"Biology\nAgriculture\nReasoning"}
                                />
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Languages" hint="Used in class and on paper." />
                                <div className="relative">
                                    <Languages className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                                    <textarea
                                        value={form.languages}
                                        onChange={(event) => updateField("languages", event.target.value)}
                                        rows={5}
                                        className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder={"Hindi\nEnglish\nBilingual"}
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-950">Papers, posts and AI</h2>
                        <p className="mt-2 text-sm text-slate-600">
                            The more you write here, the closer the results are to what you want.
                        </p>
                        <div className="mt-6 grid gap-4">
                            <div className="space-y-2">
                                <FieldLabel title="Papers you make" hint="One per line or comma-separated." />
                                <textarea
                                    value={form.documentTypes}
                                    onChange={(event) => updateField("documentTypes", event.target.value)}
                                    rows={4}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder={DOCUMENT_TYPE_SUGGESTIONS.join("\n")}
                                />
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <FieldLabel title="Work you repeat often" hint="What should Nexora help you with?" />
                                    <textarea
                                        value={form.workflowNeeds}
                                        onChange={(event) => updateField("workflowNeeds", event.target.value)}
                                        rows={6}
                                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="Convert PDFs to slides, extract questions with diagrams, prepare exam sets, translate Hinglish, organize books, etc."
                                    />
                                </div>
                                <div className="space-y-2">
                                    <FieldLabel title="AI goals" hint="What do you want from the AI?" />
                                    <textarea
                                        value={form.aiGoals}
                                        onChange={(event) => updateField("aiGoals", event.target.value)}
                                        rows={6}
                                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="For example: faster question papers, admission posters, bilingual notes."
                                    />
                                </div>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <FieldLabel title="Posters and posts" hint="What do you usually need designed?" />
                                    <textarea
                                        value={form.creativeNeeds}
                                        onChange={(event) => updateField("creativeNeeds", event.target.value)}
                                        rows={6}
                                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="Instagram posts, admission campaigns, results creatives, faculty spotlights, topper posts, brochure visuals, etc."
                                    />
                                </div>
                                <div className="space-y-2">
                                    <FieldLabel title="Notes for AI" hint="Anything it must always or never do." />
                                    <textarea
                                        value={form.notesForAI}
                                        onChange={(event) => updateField("notesForAI", event.target.value)}
                                        rows={6}
                                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                        placeholder="Prefer bilingual outputs, keep exam language formal, highlight agriculture expertise, avoid exaggerated claims, etc."
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <FieldLabel title="Brand tone" hint="How should your posts and papers sound?" />
                                <input
                                    list="brand-tone-options"
                                    value={form.brandTone}
                                    onChange={(event) => updateField("brandTone", event.target.value)}
                                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100"
                                    placeholder="Professional"
                                />
                                <datalist id="brand-tone-options">
                                    {BRAND_TONE_OPTIONS.map((option) => (
                                        <option key={option} value={option} />
                                    ))}
                                </datalist>
                            </div>
                        </div>
                    </section>
                </div>

                <aside className="space-y-6">
                    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-slate-900 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl border border-marigold-100 bg-marigold-50 p-3">
                                <Sparkles className="h-5 w-5 text-marigold-700" />
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-marigold-700">Preview</p>
                                <h2 className="text-lg font-bold">What the AI knows about you</h2>
                            </div>
                        </div>
                        <pre className="mt-5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-600">
                            {aiBrief || "Fill in the profile and it will appear here."}
                        </pre>
                    </section>

                    <section className="surface p-6">
                        <h2 className="text-lg font-bold">Apps you can use</h2>
                        {enabledTools.length ? (
                            <ul className="mt-4 flex flex-wrap gap-2">
                                {enabledTools.map((tool) => (
                                    <li key={tool.id}>
                                        {tool.route ? (
                                            <Link href={tool.route} className="block rounded-full border border-parchment-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-marigold-500">
                                                {tool.shortLabel}
                                            </Link>
                                        ) : (
                                            <span className="block rounded-full border border-dashed border-parchment-line px-3 py-1.5 text-xs font-semibold text-ink-soft">{tool.shortLabel}</span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="mt-3 text-sm text-ink-soft">No apps are switched on yet. Contact Nexora support to add them.</p>
                        )}
                        <Link href="/org/knowledge" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-marigold-700 hover:underline">
                            Choose what the AI can read
                        </Link>
                    </section>
                </aside>
            </div>

            <div className="fixed bottom-6 right-6 z-40">
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="btn btn-primary !min-h-[46px] !px-5 !text-sm"
                >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save profile"}
                </button>
            </div>
        </div>
    );
}
