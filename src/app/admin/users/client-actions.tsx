"use client";

import { useMemo, useState } from "react";
import {
    Building2,
    ChevronDown,
    Eye,
    EyeOff,
    Key,
    Mail,
    RefreshCw,
    Search,
    ShieldCheck,
    Trash2,
    UserPlus,
    Users,
    X,
} from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar";
import { ConfirmSubmitButton, CopyButton, SubmitButton } from "@/components/admin/AdminActions";
import { useOpenOnHash } from "@/components/admin/OpenOnHash";
import { AdminEmpty, Field, adminInputClass, formatAdminDate } from "@/components/admin/AdminUI";
import { cn } from "@/lib/utils";

type ServerAction = (formData: FormData) => void | Promise<void>;
type Role = "SYSTEM_ADMIN" | "ORG_ADMIN" | "MEMBER";

export type AdminDirectoryUser = {
    id: string;
    name: string | null;
    email: string | null;
    username: string | null;
    image: string | null;
    designation: string | null;
    role: Role;
    organizationId: string | null;
    organizationName: string | null;
    visiblePassword: string | null;
    createdAt: string;
};

const ROLE_LABELS: Record<Role, string> = {
    MEMBER: "Member",
    ORG_ADMIN: "Org admin",
    SYSTEM_ADMIN: "System admin",
};

const ROLE_FILTERS: Array<{ id: "ALL" | Role; label: string }> = [
    { id: "ALL", label: "All" },
    { id: "SYSTEM_ADMIN", label: "System admins" },
    { id: "ORG_ADMIN", label: "Org admins" },
    { id: "MEMBER", label: "Members" },
];

const DESIGNATION_OPTIONS = [
    { value: "", label: "Not set" },
    { value: "STUDENT", label: "Student" },
    { value: "PARENT", label: "Parent" },
    { value: "TEACHER", label: "Teacher / Faculty" },
    { value: "STAFF", label: "Staff" },
    { value: "CONTENT_CREATOR", label: "Content creator" },
    { value: "COORDINATOR", label: "Coordinator" },
    { value: "VIRTUAL_APP", label: "Virtual app user" },
    { value: "HARDWARE_DEVICE", label: "Hardware / device identity" },
    { value: "OTHER", label: "Other" },
];

function formatDesignation(value: string | null) {
    if (!value) return null;
    return DESIGNATION_OPTIONS.find((option) => option.value === value)?.label || value.replace(/_/g, " ").toLowerCase();
}

export function RoleSelect({
    userId,
    role,
    isSelf,
    action,
}: {
    userId: string;
    role: Role;
    isSelf: boolean;
    action: ServerAction;
}) {
    const locked = isSelf && role === "SYSTEM_ADMIN";
    return (
        <form action={action} className="min-w-0">
            <input type="hidden" name="userId" value={userId} />
            <select
                name="role"
                defaultValue={role}
                aria-label="Change role"
                title={locked ? "You can't change your own role" : "Change role"}
                onChange={(event) => event.target.form?.requestSubmit()}
                disabled={locked}
                className={cn(adminInputClass, "h-10 min-w-[164px] cursor-pointer pr-8 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70")}
            >
                <option value="MEMBER">Member</option>
                <option value="ORG_ADMIN">Org admin</option>
                <option value="SYSTEM_ADMIN">System admin</option>
            </select>
        </form>
    );
}

function DeleteUserForm({ userId, userName, action }: { userId: string; userName: string; action: ServerAction }) {
    return (
        <form action={action}>
            <input type="hidden" name="userId" value={userId} />
            <ConfirmSubmitButton
                title={`Delete ${userName}?`}
                description="This permanently removes the account and its sign-in. This can't be undone."
                confirmLabel="Delete user"
                ariaLabel={`Delete ${userName}`}
                className="h-9 w-9 rounded-lg text-seal-600 transition hover:bg-seal-50 hover:text-seal-700"
            >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
            </ConfirmSubmitButton>
        </form>
    );
}

function SelfBadge() {
    return (
        <span className="rounded-full bg-marigold-100 px-2 py-0.5 text-xs font-bold text-marigold-700">
            You
        </span>
    );
}

function Credentials({ user }: { user: AdminDirectoryUser }) {
    const [revealed, setRevealed] = useState(false);

    if (!user.visiblePassword) {
        return (
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Google sign-in
            </span>
        );
    }

    return (
        <div className="flex min-w-0 flex-col gap-1">
            <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-parchment-deep px-2 py-1 font-mono text-[13px] text-ink">
                <span className="truncate">{user.username}</span>
                {user.username ? <CopyButton text={user.username} label="Copy username" className="h-5 px-1" /> : null}
            </span>
            <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-marigold-50 px-2 py-1 font-mono text-[13px] text-marigold-800">
                <Key className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{revealed ? user.visiblePassword : "••••••••"}</span>
                <button
                    type="button"
                    onClick={() => setRevealed((value) => !value)}
                    aria-label={revealed ? "Hide password" : "Show password"}
                    title={revealed ? "Hide password" : "Show password"}
                    className="grid h-5 w-5 shrink-0 place-items-center rounded text-marigold-700 hover:bg-marigold-100"
                >
                    {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <CopyButton text={user.visiblePassword} label="Copy password" className="h-5 px-1 text-marigold-700 hover:bg-marigold-100" />
            </span>
        </div>
    );
}

function Institute({ user }: { user: AdminDirectoryUser }) {
    if (!user.organizationName) {
        return <span className="text-xs font-semibold text-ink-soft">No institute</span>;
    }
    return (
        <div className="min-w-0">
            <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
                <span className="truncate">{user.organizationName}</span>
            </p>
            <p className="mt-0.5 pl-5 text-[13px] text-ink-soft">ID {user.organizationId}</p>
        </div>
    );
}

function Identity({ user, isSelf }: { user: AdminDirectoryUser; isSelf: boolean }) {
    // The role already says "admin".
    const designation = user.designation === "ADMIN" ? "" : formatDesignation(user.designation);
    return (
        <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
                src={user.image}
                name={user.name}
                email={user.email || user.username}
                sizeClass="h-11 w-11"
                className="shrink-0 border border-parchment-line"
            />
            <div className="min-w-0">
                <p className="flex min-w-0 items-center gap-2 text-[15px] font-bold text-ink">
                    <span className="truncate">{user.name || "Unnamed user"}</span>
                    {isSelf ? <SelfBadge /> : null}
                </p>
                <p className="truncate text-[13px] text-ink-soft">{user.email || user.username || "No login ID"}</p>
                {designation ? (
                    <p className="mt-0.5 truncate text-[13px] text-ink-soft">{designation}</p>
                ) : null}
            </div>
        </div>
    );
}

export function UsersDirectory({
    users,
    currentUserId,
    changeRoleAction,
    deleteAction,
}: {
    users: AdminDirectoryUser[];
    currentUserId: string | undefined;
    changeRoleAction: ServerAction;
    deleteAction: ServerAction;
}) {
    const [query, setQuery] = useState("");
    const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");

    const roleCounts = useMemo(() => {
        const counts: Record<string, number> = { ALL: users.length };
        for (const user of users) counts[user.role] = (counts[user.role] || 0) + 1;
        return counts;
    }, [users]);

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return users.filter((user) => {
            if (roleFilter !== "ALL" && user.role !== roleFilter) return false;
            if (!needle) return true;
            return [user.name, user.email, user.username, user.organizationName, user.organizationId, user.designation]
                .some((value) => value?.toLowerCase().includes(needle));
        });
    }, [users, query, roleFilter]);

    return (
        <section className="surface overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-parchment-line px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-parchment-line bg-parchment text-ink">
                        <Users className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                        <h2 className="text-base font-bold leading-tight text-ink">All users</h2>
                        <p className="mt-0.5 text-xs text-ink-soft">
                            {filtered.length === users.length
                                ? `${users.length} account${users.length === 1 ? "" : "s"}`
                                : `${filtered.length} of ${users.length} shown`}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Filter by role">
                        {ROLE_FILTERS.map((filter) => {
                            const active = roleFilter === filter.id;
                            return (
                                <button
                                    key={filter.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setRoleFilter(filter.id)}
                                    className={cn(
                                        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-bold transition",
                                        active
                                            ? "border-ink bg-ink text-white"
                                            : "border-parchment-line bg-white text-ink-soft hover:border-marigold-300 hover:text-ink"
                                    )}
                                >
                                    {filter.label}
                                    <span className={cn("rounded px-1.5 text-xs", active ? "bg-white/15" : "bg-parchment-deep")}>
                                        {roleCounts[filter.id] || 0}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <label className="relative block sm:w-64">
                        <span className="sr-only">Search users</span>
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Name, email, institute or ID"
                            className={cn(adminInputClass, "h-10 pl-9 pr-8")}
                        />
                        {query ? (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                aria-label="Clear search"
                                className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-ink-soft hover:bg-parchment-deep hover:text-ink"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        ) : null}
                    </label>
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="p-4 sm:p-5">
                    <AdminEmpty
                        icon={Search}
                        title={users.length === 0 ? "No users yet" : "No users match"}
                        description={users.length === 0 ? "Add the first account with the form above." : "Try a different name, email or institute ID, or clear the role filter."}
                    />
                </div>
            ) : (
                <>
                    {/* Desktop / tablet: table */}
                    <div className="hidden md:block">
                        <table className="w-full table-fixed text-left">
                            <thead className="bg-parchment/70">
                                <tr className="text-[13px] font-bold text-ink">
                                    <th scope="col" className="w-[32%] px-5 py-3">User</th>
                                    <th scope="col" className="w-[24%] px-3 py-3">Institute</th>
                                    <th scope="col" className="w-[22%] px-3 py-3">Sign-in</th>
                                    <th scope="col" className="w-[168px] px-3 py-3">Role</th>
                                    <th scope="col" className="hidden w-[116px] px-3 py-3 lg:table-cell">Joined</th>
                                    <th scope="col" className="w-[60px] px-3 py-3 text-right"><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-parchment-line">
                                {filtered.map((user) => {
                                    const isSelf = currentUserId === user.id;
                                    return (
                                        <tr key={user.id} className="align-middle transition-colors hover:bg-parchment/50">
                                            <td className="px-5 py-3.5"><Identity user={user} isSelf={isSelf} /></td>
                                            <td className="px-3 py-3.5"><Institute user={user} /></td>
                                            <td className="px-3 py-3.5"><Credentials user={user} /></td>
                                            <td className="px-3 py-3.5">
                                                <RoleSelect userId={user.id} role={user.role} isSelf={isSelf} action={changeRoleAction} />
                                            </td>
                                            <td className="hidden px-3 py-3.5 text-[13px] text-ink-soft lg:table-cell">{formatAdminDate(user.createdAt)}</td>
                                            <td className="px-3 py-3.5 text-right">
                                                {isSelf ? (
                                                    <span className="inline-grid h-9 w-9 place-items-center text-ink-soft/50" title="You can't delete your own account">
                                                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                                                    </span>
                                                ) : (
                                                    <DeleteUserForm userId={user.id} userName={user.name || user.email || user.username || "this user"} action={deleteAction} />
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile: cards */}
                    <ul className="divide-y divide-parchment-line md:hidden">
                        {filtered.map((user) => {
                            const isSelf = currentUserId === user.id;
                            return (
                                <li key={user.id} className="space-y-3 px-4 py-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <Identity user={user} isSelf={isSelf} />
                                        {!isSelf ? (
                                            <DeleteUserForm userId={user.id} userName={user.name || user.email || user.username || "this user"} action={deleteAction} />
                                        ) : null}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-parchment-line bg-parchment/50 p-3">
                                        <div className="col-span-2 min-w-0"><Institute user={user} /></div>
                                        <div className="col-span-2 min-w-0"><Credentials user={user} /></div>
                                        <div className="min-w-0">
                                            <RoleSelect userId={user.id} role={user.role} isSelf={isSelf} action={changeRoleAction} />
                                        </div>
                                        <p className="self-center text-right text-[13px] text-ink-soft">Joined {formatAdminDate(user.createdAt)}</p>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
        </section>
    );
}

export function UserCreationForm({
    organizations,
    action,
    defaultOpen = false,
}: {
    organizations: { id: string; name: string }[];
    action: ServerAction;
    defaultOpen?: boolean;
}) {
    const [open, setOpen] = useState(defaultOpen);
    useOpenOnHash("create-user", () => {
        setOpen(true);
        document.getElementById("create-user")?.scrollIntoView({ block: "start" });
    });
    const [mode, setMode] = useState<"email" | "credentials">("email");
    const [role, setRole] = useState<Role>("MEMBER");
    const [generatedUsername, setGeneratedUsername] = useState("");
    const [generatedPassword, setGeneratedPassword] = useState("");
    const instituteRequired = mode === "credentials" || role !== "SYSTEM_ADMIN";

    const generateCredentials = () => {
        const suffix = Math.floor(1000 + Math.random() * 9000);
        setGeneratedUsername(`user_${suffix}`);
        const charset = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
        const randomValues = new Uint32Array(12);
        window.crypto.getRandomValues(randomValues);
        setGeneratedPassword(Array.from(randomValues, (value) => charset[value % charset.length]).join(""));
    };

    return (
        <section id="create-user" className="surface scroll-mt-24 overflow-hidden">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition hover:bg-parchment/50 sm:px-5"
            >
                <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-marigold-500 text-white">
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                        <span className="block text-base font-bold leading-tight text-ink">Add a user</span>
                        <span className="mt-0.5 block text-xs text-ink-soft">
                            With a Google email, or with a username and password.
                        </span>
                    </span>
                </span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-soft transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>

            {open ? (
                <form action={action} className="space-y-5 border-t border-parchment-line px-4 py-5 sm:px-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="inline-flex w-full rounded-xl border border-parchment-line bg-parchment p-1 sm:w-auto" role="tablist" aria-label="Sign-in method">
                            {[
                                { id: "email" as const, label: "Google email", icon: Mail },
                                { id: "credentials" as const, label: "Username and password", icon: Key },
                            ].map((option) => {
                                const Icon = option.icon;
                                const active = mode === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setMode(option.id)}
                                        className={cn(
                                            "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition sm:flex-none",
                                            active ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                                        )}
                                    >
                                        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {option.label}
                                    </button>
                                );
                            })}
                        </div>
                        <p className="text-xs leading-5 text-ink-soft sm:max-w-sm sm:text-right">
                            Org admins get every tool their institute has. Members start with none until their admin shares some.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Field label="Role" htmlFor="new-user-role" hint={role === "SYSTEM_ADMIN" ? "Full platform access — use sparingly." : undefined}>
                            <select
                                id="new-user-role"
                                name="role"
                                required
                                value={role}
                                onChange={(event) => setRole(event.target.value as Role)}
                                className={adminInputClass}
                            >
                                <option value="MEMBER">Member</option>
                                <option value="ORG_ADMIN">Org admin</option>
                                <option value="SYSTEM_ADMIN">System admin</option>
                            </select>
                        </Field>
                        <Field label={instituteRequired ? "Institute" : "Institute (optional)"} htmlFor="new-user-org">
                            <select id="new-user-org" name="orgId" required={instituteRequired} className={adminInputClass} defaultValue="">
                                <option value="">{instituteRequired ? "Select an institute…" : "None"}</option>
                                {organizations.map((org) => (
                                    <option key={org.id} value={org.id}>
                                        {org.name} · {org.id}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Full name" htmlFor="new-user-name">
                            <input id="new-user-name" type="text" name="name" className={adminInputClass} placeholder="Sneha Kulkarni" autoComplete="off" />
                        </Field>
                        <Field label="Member type" htmlFor="new-user-designation">
                            <select id="new-user-designation" name="designation" className={adminInputClass} defaultValue="">
                                {DESIGNATION_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                            </select>
                        </Field>
                    </div>

                    {mode === "email" ? (
                        <Field label="Google account email" htmlFor="new-user-email" hint="The user signs in with this Google account." className="sm:max-w-md">
                            <input id="new-user-email" type="email" name="email" required className={adminInputClass} placeholder="sneha@institute.com" autoComplete="off" />
                        </Field>
                    ) : (
                        <div className="rounded-xl border border-dashed border-parchment-line bg-parchment/50 p-4">
                            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                                <Field label="Username" htmlFor="new-user-username">
                                    <input
                                        id="new-user-username"
                                        type="text"
                                        name="username"
                                        value={generatedUsername}
                                        onChange={(event) => setGeneratedUsername(event.target.value)}
                                        required
                                        className={cn(adminInputClass, "font-mono")}
                                        placeholder="user_1234"
                                        autoComplete="off"
                                    />
                                </Field>
                                <Field label="Password" htmlFor="new-user-password">
                                    <input
                                        id="new-user-password"
                                        type="text"
                                        name="password"
                                        value={generatedPassword}
                                        onChange={(event) => setGeneratedPassword(event.target.value)}
                                        required
                                        className={cn(adminInputClass, "font-mono")}
                                        placeholder="Generate or type"
                                        autoComplete="off"
                                    />
                                </Field>
                                <button type="button" onClick={generateCredentials} className="btn btn-secondary inline-flex h-10 items-center justify-center gap-2">
                                    <RefreshCw className="h-4 w-4" aria-hidden="true" /> Generate
                                </button>
                            </div>
                            <p className="mt-3 text-[13px] leading-5 text-ink-soft">
                                Users sign in with the institute ID + this username and password. The password stays visible to system admins in the directory.
                            </p>
                        </div>
                    )}

                    <div className="flex flex-col-reverse gap-2 border-t border-dashed border-parchment-line pt-4 sm:flex-row sm:justify-end">
                        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
                            Cancel
                        </button>
                        <SubmitButton className="btn btn-primary" pendingLabel="Creating…">
                            <UserPlus className="h-4 w-4" aria-hidden="true" /> Create user
                        </SubmitButton>
                    </div>
                </form>
            ) : null}
        </section>
    );
}
