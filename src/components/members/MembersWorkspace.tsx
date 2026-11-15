"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
    ArrowLeft,
    Briefcase,
    CalendarDays,
    ChevronDown,
    Filter,
    GraduationCap,
    KeyRound,
    LoaderCircle,
    Mail,
    Plus,
    Search,
    Settings,
    Sparkles,
    Trash2,
    Upload,
    UserCircle2,
    Users,
    X,
} from "lucide-react";
import { AddressLookupInput, type AddressSuggestion } from "@/components/ui/AddressLookupInput";
import { ModuleHeader } from "@/components/ui/ModuleHeader";
import { WorkflowBridge } from "@/components/ui/WorkflowBridge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TOOL_REGISTRY, getToolLabel } from "@/lib/tool-registry";
import { fetchUploadWithRetry } from "@/lib/client-upload";
import { SafeImage } from "@/components/ui/SafeImage";
import { OrganizationAssetPicker, type OrganizationAsset } from "@/components/media/OrganizationAssetPicker";

type Member = {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
    role: string;
    designation: string | null;
    staffRole: string | null;
    bio: string | null;
    location: string | null;
    salaryMonthly?: number | null;
    allowedTools?: string[];
    dateOfJoining: string | null;
    onboardingDone: boolean;
    createdAt: string;
    updatedAt?: string;
};

type MemberDraft = {
    name: string;
    designation: string;
    staffRole: string;
    bio: string;
    location: string;
    salaryMonthly: string;
    dateOfJoining: string;
};

type AddMemberForm = {
    mode: "email" | "credentials";
    name: string;
    email: string;
    username: string;
    password: string;
    designation: string;
    salaryMonthly: string;
    dateOfJoining: string;
    tools: string[];
};

function buildAddMemberForm(): AddMemberForm {
    return {
        mode: "email",
        name: "",
        email: "",
        username: "",
        password: "",
        designation: "",
        salaryMonthly: "",
        dateOfJoining: "",
        tools: [],
    };
}

const STAFF_ROLES = [
    "PRINCIPAL",
    "DIRECTOR",
    "MANAGER",
    "TEACHER",
    "CLASS_TEACHER",
    "SUBJECT_TEACHER",
    "DRIVER",
    "STORE_MANAGER",
    "SUPPORT_STAFF",
    "OTHER",
];

function buildDraft(member: Member | null): MemberDraft {
    return {
        name: member?.name || "",
        designation: member?.designation || "",
        staffRole: member?.staffRole || "",
        bio: member?.bio || "",
        location: member?.location || "",
        salaryMonthly: member?.salaryMonthly ? String(member.salaryMonthly) : "",
        dateOfJoining: member?.dateOfJoining ? member.dateOfJoining.split("T")[0] : "",
    };
}

function formatDate(value: string | null | undefined) {
    if (!value) return "Not recorded";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function MemberSkeletonCard() {
    return (
        <div className="rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
                <div className="h-12 w-12 animate-pulse rounded-2xl bg-slate-200" />
                <div className="flex-1">
                    <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-200" />
                    <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-slate-100" />
                </div>
            </div>
        </div>
    );
}

export function MembersWorkspace() {
    const { data: session } = useSession();
    const isOrgAdmin = (session?.user as any)?.role === "ORG_ADMIN";

    const [members, setMembers] = useState<Member[]>([]);
    const [selectedMember, setSelectedMember] = useState<Member | null>(null);
    const [memberDraft, setMemberDraft] = useState<MemberDraft>(buildDraft(null));
    const [loading, setLoading] = useState(true);
    const [detailsLoading, setDetailsLoading] = useState(false);
    // Below xl the three panes don't fit side by side; this picks which one shows.
    const [mobilePane, setMobilePane] = useState<"list" | "profile" | "summary">("list");
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [onboardingFilter, setOnboardingFilter] = useState<"ALL" | "ONBOARDED" | "PENDING">("ALL");
    const [locationSuggestion, setLocationSuggestion] = useState<AddressSuggestion | null>(null);
    const [memberTab, setMemberTab] = useState<"profile" | "access">("profile");
    const [uploadingImage, setUploadingImage] = useState(false);
    const [memberAssetPickerOpen, setMemberAssetPickerOpen] = useState(false);

    const [orgAllowedTools, setOrgAllowedTools] = useState<string[]>([]);
    const [showAddModal, setShowAddModal] = useState(false);
    const [addForm, setAddForm] = useState<AddMemberForm>(() => buildAddMemberForm());
    const [addingMember, setAddingMember] = useState(false);
    const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
    const [removingMember, setRemovingMember] = useState(false);

    useEffect(() => {
        void fetchMembers();
    }, []);

    useEffect(() => {
        if (!isOrgAdmin) return;
        fetch("/api/org/profile")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                const tools = data?.organization?.allowedTools;
                setOrgAllowedTools(Array.isArray(tools) ? tools : []);
            })
            .catch(() => setOrgAllowedTools([]));
    }, [isOrgAdmin]);

    const fetchMembers = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/members");
            if (!res.ok) throw new Error("Failed to load staff members");
            const data = await res.json();
            setMembers(Array.isArray(data) ? data : []);
        } catch {
            toast.error("Could not load staff directory.");
        } finally {
            setLoading(false);
        }
    };

    const fetchMemberDetails = async (id: string) => {
        try {
            setDetailsLoading(true);
            const res = await fetch(`/api/members/${id}`);
            if (!res.ok) throw new Error("Failed to load details");
            const data = await res.json();
            setSelectedMember(data);
            setMemberDraft(buildDraft(data));
        } catch {
            toast.error("Could not load staff profile.");
        } finally {
            setDetailsLoading(false);
        }
    };

    const handleSaveMember = async () => {
        if (!selectedMember) return;
        try {
            setSaving(true);
            const res = await fetch(`/api/members/${selectedMember.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: memberDraft.name.trim(),
                    designation: memberDraft.designation.trim() || null,
                    staffRole: memberDraft.staffRole || null,
                    bio: memberDraft.bio.trim() || null,
                    location: memberDraft.location.trim() || null,
                    salaryMonthly: memberDraft.salaryMonthly.trim() || null,
                    dateOfJoining: memberDraft.dateOfJoining || null,
                }),
            });
            if (!res.ok) throw new Error("Failed to update member");
            toast.success("Staff profile saved");
            await Promise.all([fetchMemberDetails(selectedMember.id), fetchMembers()]);
        } catch {
            toast.error("Failed to update profile.");
        } finally {
            setSaving(false);
        }
    };

    const updateMemberImage = async (file?: File, asset?: OrganizationAsset) => {
        if (!selectedMember || uploadingImage) return;
        try {
            setUploadingImage(true);
            const response = file || asset
                ? await fetchUploadWithRetry(`/api/members/${selectedMember.id}/assets`, {
                    method: "POST",
                    body: (() => {
                        const body = new FormData();
                        if (file) body.append("file", file);
                        if (asset) body.append("assetKey", asset.assetKey);
                        return body;
                    })(),
                })
                : await fetch(`/api/members/${selectedMember.id}/assets`, { method: "DELETE" });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Staff photo could not be updated.");
            setSelectedMember(data.member);
            setMembers((items) => items.map((item) => item.id === data.member.id ? { ...item, ...data.member } : item));
            if (asset) setMemberAssetPickerOpen(false);
            toast.success(file || asset ? "Staff photo uploaded." : "Staff photo removed.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Staff photo could not be updated.");
        } finally {
            setUploadingImage(false);
        }
    };

    const handleAddMember = async () => {
        const name = addForm.name.trim();
        if (!name) {
            toast.error("Enter a name for the new member.");
            return;
        }
        if (addForm.mode === "email" && !addForm.email.trim()) {
            toast.error("Enter an email address.");
            return;
        }
        if (addForm.mode === "credentials" && (!addForm.username.trim() || !addForm.password)) {
            toast.error("Enter a username and password.");
            return;
        }

        try {
            setAddingMember(true);
            const res = await fetch("/api/members", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: addForm.mode,
                    name,
                    email: addForm.email.trim(),
                    username: addForm.username.trim(),
                    password: addForm.password,
                    designation: addForm.designation.trim() || null,
                    salaryMonthly: addForm.salaryMonthly.trim() || null,
                    dateOfJoining: addForm.dateOfJoining || null,
                    tools: addForm.tools,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Failed to add member");
            toast.success("Member added");
            setShowAddModal(false);
            setAddForm(buildAddMemberForm());
            await fetchMembers();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to add member");
        } finally {
            setAddingMember(false);
        }
    };

    const handleRemoveMember = async () => {
        if (!selectedMember) return;
        try {
            setRemovingMember(true);
            const res = await fetch(`/api/members/${selectedMember.id}`, { method: "DELETE" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Failed to remove member");
            toast.success("Member removed");
            setShowRemoveConfirm(false);
            setSelectedMember(null);
            setMobilePane("list");
            await fetchMembers();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to remove member");
        } finally {
            setRemovingMember(false);
        }
    };

    const filteredMembers = useMemo(
        () =>
            members.filter((member) => {
                const search = searchQuery.toLowerCase();
                const matchesSearch =
                    (member.name || "").toLowerCase().includes(search) ||
                    (member.email || "").toLowerCase().includes(search) ||
                    (member.staffRole || "").toLowerCase().includes(search) ||
                    (member.location || "").toLowerCase().includes(search);

                const matchesOnboarding =
                    onboardingFilter === "ALL" ||
                    (onboardingFilter === "ONBOARDED" && member.onboardingDone) ||
                    (onboardingFilter === "PENDING" && !member.onboardingDone);

                return matchesSearch && matchesOnboarding;
            }),
        [members, onboardingFilter, searchQuery]
    );

    const metrics = useMemo(() => {
        const onboarded = members.filter((member) => member.onboardingDone).length;
        const pending = members.length - onboarded;
        const teachers = members.filter((member) =>
            ["TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"].includes(member.staffRole || "")
        ).length;
        const leaders = members.filter((member) =>
            ["PRINCIPAL", "DIRECTOR", "MANAGER"].includes(member.staffRole || "")
        ).length;
        return { onboarded, pending, teachers, leaders };
    }, [members]);


    return (
        <div className="page-container page-container-studio">
            <div className="mb-6 flex h-[calc(100dvh-112px)] min-h-[520px] flex-col overflow-hidden rounded-[32px] md:h-[88vh] md:min-h-[680px] border border-slate-200/80 bg-white shadow-[0_32px_90px_-54px_rgba(15,23,42,0.4)]">
                {/* Header bar */}
                <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-marigold-500 text-white">
                        <Users className="h-4 w-4" />
                    </div>
                    <div className="hidden shrink-0 items-center gap-2 xl:flex">
                        <span className="rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-[11px] font-semibold text-marigold-700">
                            {members.length} total
                        </span>
                        <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                            {metrics.onboarded} onboarded
                        </span>
                        <span className="rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-[11px] font-semibold text-marigold-700">
                            {metrics.teachers} teachers
                        </span>
                        <span className="rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700">
                            {metrics.leaders} leadership
                        </span>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                        <a href="/org/tools" className="btn btn-secondary text-xs">
                            <Settings className="mr-1.5 h-4 w-4" />
                            Tool Access
                        </a>
                        {isOrgAdmin ? (
                            <button
                                type="button"
                                onClick={() => setShowAddModal(true)}
                                className="btn btn-primary text-xs"
                            >
                                <Plus className="mr-1.5 h-4 w-4" />
                                Add Member
                            </button>
                        ) : null}
                    </div>
                </div>

                {/* Pane switcher for screens too narrow for all three panes */}
                {selectedMember || detailsLoading ? (
                    <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3 py-2 xl:hidden">
                        <button
                            type="button"
                            onClick={() => setMobilePane("list")}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:hidden"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" /> All members
                        </button>
                        <div className="ml-auto inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:ml-0">
                            {(["profile", "summary"] as const).map((pane) => {
                                const active = mobilePane === pane || (pane === "profile" && mobilePane === "list");
                                return (
                                    <button
                                        key={pane}
                                        type="button"
                                        onClick={() => setMobilePane(pane)}
                                        aria-pressed={active}
                                        className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                                    >
                                        {pane}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : null}

                {/* 3-column body */}
                <div className="flex flex-1 overflow-hidden">
                    {/* LEFT: Member list (260px) */}
                    <div className={`${mobilePane === "list" ? "flex" : "hidden"} w-full shrink-0 flex-col overflow-hidden border-r border-slate-100 bg-[#f4f6f8] md:flex md:w-[240px] xl:w-[260px]`}>
                        <div className="shrink-0 border-b border-slate-200/70 p-3">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={searchQuery}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                    placeholder="Search name, email..."
                                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none transition focus:border-marigold-300 focus:ring-2 focus:ring-marigold-100"
                                />
                            </div>
                        </div>
                        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200/70 px-3 py-2">
                            {[
                                { id: "ALL", label: "All" },
                                { id: "ONBOARDED", label: "Onboarded" },
                                { id: "PENDING", label: "Pending" },
                            ].map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setOnboardingFilter(item.id as typeof onboardingFilter)}
                                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] transition ${
                                        onboardingFilter === item.id
                                            ? "border-marigold-500 bg-marigold-500 text-white"
                                            : "border-slate-200 bg-white text-slate-500 hover:border-marigold-200"
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex-1 overflow-y-auto p-3">
                            {loading ? (
                                <div className="space-y-2">
                                    {[1,2,3,4].map((n) => (
                                        <div key={n} className="rounded-2xl border border-slate-200 bg-white p-3">
                                            <div className="h-3 w-20 animate-pulse rounded-full bg-slate-100" />
                                            <div className="mt-2 h-3 w-28 animate-pulse rounded-full bg-slate-100" />
                                        </div>
                                    ))}
                                </div>
                            ) : filteredMembers.length ? (
                                <div className="space-y-1.5">
                                    {filteredMembers.map((member) => (
                                        <button
                                            key={member.id}
                                            type="button"
                                            onClick={() => {
                                                setMobilePane("profile");
                                                void fetchMemberDetails(member.id);
                                            }}
                                            className={`w-full rounded-2xl border p-3 text-left transition ${
                                                selectedMember?.id === member.id
                                                    ? "border-marigold-200 bg-marigold-50/80 shadow-sm"
                                                    : "border-slate-200 bg-white hover:border-marigold-200 hover:bg-marigold-50/30"
                                            }`}
                                        >
                                            <div className="flex items-start gap-2.5">
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(135deg,#d3a94a,#a66f16)] text-sm font-semibold text-white">
                                                    <SafeImage src={member.image} alt="" className="h-full w-full object-cover" fallback={(member.name || "U").charAt(0)} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-slate-900">{member.name || "Unnamed"}</p>
                                                    <p className="truncate text-[10px] text-slate-500">{member.email || "No email"}</p>
                                                    {member.staffRole ? (
                                                        <p className="mt-1 text-[10px] font-semibold text-marigold-600">{member.staffRole.replace(/_/g, " ")}</p>
                                                    ) : null}
                                                </div>
                                                <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                                    member.onboardingDone
                                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                        : "border-amber-200 bg-amber-50 text-amber-700"
                                                }`}>
                                                    {member.onboardingDone ? "Ready" : "Pending"}
                                                </span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center text-center">
                                    <Users className="h-8 w-8 text-slate-300" />
                                    <p className="mt-3 text-xs font-semibold text-slate-500">No staff match</p>
                                    <button type="button" onClick={() => { setSearchQuery(""); setOnboardingFilter("ALL"); }} className="mt-2 text-xs text-marigold-600 underline">
                                        Clear filter
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* CENTER: Member profile + tabs */}
                    <div className={`${mobilePane === "profile" ? "flex" : mobilePane === "list" ? "hidden md:flex" : "hidden"} min-w-0 flex-1 flex-col overflow-hidden xl:flex`}>
                        {!selectedMember && !detailsLoading ? (
                            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center px-10">
                                <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-slate-200 bg-slate-50">
                                    <Briefcase className="h-7 w-7 text-slate-300" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-700">Select a staff member</p>
                                    <p className="mt-1 text-xs text-slate-400">Click any person to view and edit their profile.</p>
                                </div>
                                {isOrgAdmin ? (
                                    <button type="button" onClick={() => setShowAddModal(true)} className="btn btn-primary text-xs">
                                        <Plus className="mr-1.5 h-4 w-4" /> Add Member
                                    </button>
                                ) : null}
                            </div>
                        ) : detailsLoading ? (
                            <div className="flex flex-1 items-center justify-center">
                                <div className="flex items-center gap-3 rounded-2xl border border-marigold-100 bg-white px-5 py-4 shadow-sm">
                                    <LoaderCircle className="h-5 w-5 animate-spin text-marigold-500" />
                                    <p className="text-sm font-semibold text-slate-900">Loading staff profile</p>
                                </div>
                            </div>
                        ) : selectedMember ? (
                            <>
                                {/* Profile hero */}
                                <div className="flex shrink-0 items-center gap-4 border-b border-slate-100 px-5 py-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(135deg,#c1861f,#8a5a11)] text-base font-semibold text-white shadow">
                                        <SafeImage src={selectedMember.image} alt="" className="h-full w-full object-cover" fallback={(selectedMember.name || "U").charAt(0)} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-base font-bold text-slate-950">{selectedMember.name || "Unnamed"}</p>
                                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                            <span className="text-[11px] text-slate-500">{selectedMember.email}</span>
                                            {selectedMember.staffRole ? (
                                                <span className="rounded-full border border-marigold-100 bg-marigold-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-marigold-700">
                                                    {selectedMember.staffRole.replace(/_/g, " ")}
                                                </span>
                                            ) : null}
                                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${
                                                selectedMember.onboardingDone
                                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                    : "border-amber-200 bg-amber-50 text-amber-700"
                                            }`}>
                                                {selectedMember.onboardingDone ? "Onboarded" : "Pending"}
                                            </span>
                                        </div>
                                    </div>
                                    {isOrgAdmin && selectedMember.role !== "ORG_ADMIN" ? (
                                        <button
                                            type="button"
                                            onClick={() => setShowRemoveConfirm(true)}
                                            className="btn btn-ghost text-xs text-rose-600 hover:bg-rose-50"
                                        >
                                            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                            Remove
                                        </button>
                                    ) : null}
                                    <button
                                        type="button"
                                        onClick={handleSaveMember}
                                        disabled={saving}
                                        className="btn btn-primary text-xs"
                                    >
                                        {saving ? <LoaderCircle className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
                                        Save
                                    </button>
                                </div>

                                {/* Tab bar */}
                                <div className="flex shrink-0 gap-1 border-b border-slate-100 px-4 pt-2">
                                    {(["profile", "access"] as const).map((tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setMemberTab(tab)}
                                            className={`rounded-t-xl border border-b-0 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition ${
                                                memberTab === tab
                                                    ? "border-slate-200 bg-white text-marigold-700"
                                                    : "border-transparent text-slate-500 hover:text-slate-700"
                                            }`}
                                        >
                                            {tab}
                                        </button>
                                    ))}
                                </div>

                                {/* Tab content */}
                                <div className="flex-1 overflow-y-auto p-5">
                                    {memberTab === "profile" ? (
                                        <div className="space-y-5">
                                            <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files?.[0]; if (file) void updateMemberImage(file); }} className="flex flex-wrap items-center gap-4 rounded-[24px] border border-dashed border-slate-200 bg-white p-4">
                                                <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl bg-slate-100 text-2xl font-bold text-slate-500"><SafeImage src={selectedMember.image} alt={`${selectedMember.name || "Staff"} profile`} className="h-full w-full object-cover" fallback={(selectedMember.name || "U").charAt(0)} /></div>
                                                <div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-900">Staff identity photo</p><p className="mt-1 text-xs text-slate-500">Upload, drop, or select an institute library image. The saved photo becomes available to Media Studio and RAG.</p></div>
                                                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-3.5 py-2.5 text-xs font-bold text-white"><Upload className="h-4 w-4" />{uploadingImage ? "Uploading…" : selectedMember.image ? "Replace" : "Upload"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploadingImage} onChange={(event) => { const file = event.target.files?.[0]; if (file) void updateMemberImage(file); event.currentTarget.value = ""; }} className="hidden" /></label>
                                                <button type="button" disabled={uploadingImage} onClick={() => setMemberAssetPickerOpen(true)} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-600">Library</button>
                                                {selectedMember.image ? <button type="button" disabled={uploadingImage} onClick={() => void updateMemberImage()} className="rounded-xl border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-600">Remove</button> : null}
                                            </div>
                                            <div className="grid gap-3 md:grid-cols-3">
                                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Designation</p>
                                                    <p className="mt-2 text-sm font-semibold text-slate-900">{selectedMember.designation || "Not assigned"}</p>
                                                </div>
                                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Joined</p>
                                                    <p className="mt-2 text-sm font-semibold text-slate-900">{formatDate(selectedMember.dateOfJoining)}</p>
                                                </div>
                                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Tool Access</p>
                                                    <p className="mt-2 text-sm font-semibold text-slate-900">{selectedMember.allowedTools?.length || 0} areas</p>
                                                </div>
                                            </div>
                                            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                                                <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Role & Identity</p>
                                                <div className="grid gap-4 md:grid-cols-2">
                                                    <label className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Full Name</span>
                                                        <input
                                                            value={memberDraft.name}
                                                            onChange={(event) => setMemberDraft((current) => ({ ...current, name: event.target.value }))}
                                                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                        />
                                                    </label>
                                                    <label className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Designation</span>
                                                        <input
                                                            value={memberDraft.designation}
                                                            onChange={(event) => setMemberDraft((current) => ({ ...current, designation: event.target.value }))}
                                                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                        />
                                                    </label>
                                                    <label className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">System Staff Role</span>
                                                        <div className="relative">
                                                            <select
                                                                value={memberDraft.staffRole}
                                                                onChange={(event) => setMemberDraft((current) => ({ ...current, staffRole: event.target.value }))}
                                                                className="w-full appearance-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                            >
                                                                <option value="">Unassigned</option>
                                                                {STAFF_ROLES.map((role) => (
                                                                    <option key={role} value={role}>{role.replace(/_/g, " ")}</option>
                                                                ))}
                                                            </select>
                                                            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                        </div>
                                                    </label>
                                                    <label className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Salary / Month</span>
                                                        <input
                                                            value={memberDraft.salaryMonthly}
                                                            onChange={(event) => setMemberDraft((current) => ({ ...current, salaryMonthly: event.target.value }))}
                                                            placeholder="Optional"
                                                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                        />
                                                    </label>
                                                    <label className="space-y-1.5">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Hire Date</span>
                                                        <div className="relative">
                                                            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                            <input
                                                                type="date"
                                                                value={memberDraft.dateOfJoining}
                                                                onChange={(event) => setMemberDraft((current) => ({ ...current, dateOfJoining: event.target.value }))}
                                                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                            />
                                                        </div>
                                                    </label>
                                                    <label className="space-y-1.5 md:col-span-2">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Location intelligence</span>
                                                        <AddressLookupInput
                                                            value={memberDraft.location}
                                                            onChange={(value) => setMemberDraft((current) => ({ ...current, location: value }))}
                                                            onSelectSuggestion={setLocationSuggestion}
                                                            placeholder="Search village, city, district, state..."
                                                            inputClassName="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                            panelClassName="relative z-20 mt-3 space-y-2 rounded-[24px] border border-slate-200 bg-white p-3 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.3)]"
                                                            helperText="Search for village, district, city, and state context."
                                                        />
                                                    </label>
                                                    <label className="space-y-1.5 md:col-span-2">
                                                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">Bio / Notes</span>
                                                        <textarea
                                                            value={memberDraft.bio}
                                                            onChange={(event) => setMemberDraft((current) => ({ ...current, bio: event.target.value }))}
                                                            rows={4}
                                                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                                        />
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Access tab */
                                        <div className="space-y-4">
                                            <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                                                <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">System Role & Access</p>
                                                <div className="space-y-3">
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">System Role</p>
                                                        <p className="mt-2 text-sm font-semibold text-slate-900">{selectedMember.role}</p>
                                                    </div>
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Onboarding State</p>
                                                        <p className="mt-2 text-sm font-semibold text-slate-900">
                                                            {selectedMember.onboardingDone ? "Fully onboarded" : "Still pending profile completion"}
                                                        </p>
                                                        <p className="mt-1 text-xs text-slate-500">Last update {formatDate(selectedMember.updatedAt || selectedMember.createdAt)}</p>
                                                    </div>
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Allowed Tools</p>
                                                        <div className="mt-2 flex flex-wrap gap-2">
                                                            {(selectedMember.allowedTools || []).length ? (
                                                                selectedMember.allowedTools!.map((tool) => (
                                                                    <span key={tool} className="rounded-full border border-marigold-100 bg-marigold-50 px-2.5 py-1 text-[10px] font-semibold text-marigold-700">
                                                                        {getToolLabel(tool)}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="text-xs text-slate-500">No tools explicitly set — using org defaults.</span>
                                                            )}
                                                        </div>
                                                        <a href="/org/tools" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-marigold-600 hover:text-marigold-800">
                                                            <Settings className="h-3 w-3" /> Manage tool access →
                                                        </a>
                                                    </div>
                                                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Location Intelligence</p>
                                                        <div className="mt-2 grid grid-cols-2 gap-2">
                                                            {[
                                                                { label: "Village", value: locationSuggestion?.village || "—" },
                                                                { label: "City", value: locationSuggestion?.city || "—" },
                                                                { label: "District", value: locationSuggestion?.district || "—" },
                                                                { label: "State", value: locationSuggestion?.state || "—" },
                                                            ].map((item) => (
                                                                <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-3">
                                                                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">{item.label}</p>
                                                                    <p className="mt-1 text-xs font-semibold text-slate-900">{item.value}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : null}
                    </div>

                    {/* RIGHT: Summary panel (280px) */}
                    <div className={`${mobilePane === "summary" ? "flex flex-1" : "hidden"} w-full min-w-0 flex-col overflow-hidden border-l border-slate-100 bg-[#f4f6f8] xl:flex xl:w-[280px] xl:flex-none xl:shrink-0`}>
                        <div className="flex-1 overflow-y-auto p-4">
                            {selectedMember ? (
                                <div className="space-y-4">
                                    <div className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Stats</p>
                                        <div className="mt-3 space-y-2">
                                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                                                <span className="text-[11px] font-semibold text-slate-500">System role</span>
                                                <span className="text-[11px] font-bold text-slate-900">{selectedMember.role}</span>
                                            </div>
                                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                                                <span className="text-[11px] font-semibold text-slate-500">Tools</span>
                                                <span className="text-[11px] font-bold text-slate-900">{selectedMember.allowedTools?.length || 0}</span>
                                            </div>
                                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                                                <span className="text-[11px] font-semibold text-slate-500">Status</span>
                                                <span className={`text-[11px] font-bold ${selectedMember.onboardingDone ? "text-emerald-700" : "text-amber-700"}`}>
                                                    {selectedMember.onboardingDone ? "Onboarded" : "Pending"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">Quick Links</p>
                                        <div className="mt-3 space-y-2">
                                            <a href="/org/tools" className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">
                                                <Settings className="h-3.5 w-3.5" /> Manage Tool Access
                                            </a>
                                            <a href="/content-studio/students" className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">
                                                <GraduationCap className="h-3.5 w-3.5" /> Students Hub
                                            </a>
                                            <a href="/org/profile" className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-marigold-200 hover:text-marigold-700">
                                                <Users className="h-3.5 w-3.5" /> Organization Profile
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center text-center">
                                    <UserCircle2 className="h-8 w-8 text-slate-300" />
                                    <p className="mt-3 text-xs text-slate-400">Select a member to see summary</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <WorkflowBridge
                title="Connected workflows"
                links={[
                    { label: "Students Hub", href: "/content-studio/students", icon: GraduationCap, description: "assign staff to students" },
                    { label: "Tool Access", href: "/org/tools", icon: Settings, description: "enable modules per member" },
                    { label: "Media Studio", href: "/content-studio/media", icon: Sparkles, description: "generate staff content" },
                    { label: "Organization Profile", href: "/org/profile", icon: Users, description: "institute identity and access" },
                ]}
            />

            {showAddModal ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_32px_90px_-40px_rgba(15,23,42,0.5)]">
                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-extrabold text-slate-950">Add a staff member</h2>
                            <button type="button" onClick={() => setShowAddModal(false)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setAddForm((current) => ({ ...current, mode: "email" }))}
                                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                                    addForm.mode === "email" ? "border-marigold-600 bg-marigold-600 text-white" : "border-slate-200 bg-white text-slate-600"
                                }`}
                            >
                                <Mail className="h-3.5 w-3.5" /> Invite by email
                            </button>
                            <button
                                type="button"
                                onClick={() => setAddForm((current) => ({ ...current, mode: "credentials" }))}
                                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                                    addForm.mode === "credentials" ? "border-marigold-600 bg-marigold-600 text-white" : "border-slate-200 bg-white text-slate-600"
                                }`}
                            >
                                <KeyRound className="h-3.5 w-3.5" /> Username &amp; password
                            </button>
                        </div>

                        <div className="mt-4 space-y-3">
                            <label className="block space-y-1">
                                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Full name</span>
                                <input
                                    value={addForm.name}
                                    onChange={(event) => setAddForm((current) => ({ ...current, name: event.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                />
                            </label>

                            {addForm.mode === "email" ? (
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Email</span>
                                    <input
                                        type="email"
                                        value={addForm.email}
                                        onChange={(event) => setAddForm((current) => ({ ...current, email: event.target.value }))}
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                    />
                                </label>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label className="block space-y-1">
                                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Username</span>
                                        <input
                                            value={addForm.username}
                                            onChange={(event) => setAddForm((current) => ({ ...current, username: event.target.value }))}
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                        />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Password</span>
                                        <input
                                            type="text"
                                            value={addForm.password}
                                            onChange={(event) => setAddForm((current) => ({ ...current, password: event.target.value }))}
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                        />
                                    </label>
                                </div>
                            )}

                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Designation</span>
                                    <input
                                        value={addForm.designation}
                                        onChange={(event) => setAddForm((current) => ({ ...current, designation: event.target.value }))}
                                        placeholder="Optional"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                    />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Salary / month</span>
                                    <input
                                        value={addForm.salaryMonthly}
                                        onChange={(event) => setAddForm((current) => ({ ...current, salaryMonthly: event.target.value }))}
                                        placeholder="Optional"
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                    />
                                </label>
                            </div>

                            <label className="block space-y-1">
                                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Hire date</span>
                                <input
                                    type="date"
                                    value={addForm.dateOfJoining}
                                    onChange={(event) => setAddForm((current) => ({ ...current, dateOfJoining: event.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-marigold-400 focus:ring-4 focus:ring-marigold-100/70"
                                />
                            </label>

                            {orgAllowedTools.length ? (
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">App access</span>
                                    <div className="mt-1.5 grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                                        {TOOL_REGISTRY.filter((tool) => orgAllowedTools.includes(tool.id)).map((tool) => (
                                            <label key={tool.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={addForm.tools.includes(tool.id)}
                                                    onChange={(event) =>
                                                        setAddForm((current) => ({
                                                            ...current,
                                                            tools: event.target.checked
                                                                ? [...current.tools, tool.id]
                                                                : current.tools.filter((id) => id !== tool.id),
                                                        }))
                                                    }
                                                />
                                                {tool.id === "library" ? "Books" : tool.shortLabel}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        <div className="mt-6 flex items-center justify-end gap-2">
                            <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-ghost text-xs">
                                Cancel
                            </button>
                            <button type="button" onClick={handleAddMember} disabled={addingMember} className="btn btn-primary text-xs">
                                {addingMember ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
                                Add member
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
            {memberAssetPickerOpen ? (
                <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setMemberAssetPickerOpen(false); }}>
                    <div className="w-full max-w-2xl rounded-[28px] bg-white p-4 shadow-2xl">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <div><h2 className="text-base font-bold text-slate-950">Choose staff photo</h2><p className="mt-1 text-xs text-slate-500">Select an image already owned by this institute.</p></div>
                            <button type="button" onClick={() => setMemberAssetPickerOpen(false)} className="rounded-full border border-slate-200 px-3 py-1 text-xs">Close</button>
                        </div>
                        <OrganizationAssetPicker allowedKinds={["image"]} onSelect={(asset) => { if (asset) void updateMemberImage(undefined, asset); }} />
                    </div>
                </div>
            ) : null}

            <ConfirmDialog
                open={showRemoveConfirm}
                title="Remove this staff member?"
                description={`${selectedMember?.name || "This member"} will lose access immediately. This can't be undone.`}
                confirmLabel="Remove"
                variant="danger"
                loading={removingMember}
                onConfirm={handleRemoveMember}
                onCancel={() => setShowRemoveConfirm(false)}
            />
        </div>
    );
}
