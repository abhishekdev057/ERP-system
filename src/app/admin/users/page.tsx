import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Trash2, UserCog, Building2, ShieldAlert, Key, WifiOff } from "lucide-react";
import { RoleSelect, DeleteButton, UserCreationForm } from "./client-actions";
import UserAvatar from "@/components/ui/UserAvatar";

type AdminUsersPageProps = {
    searchParams?: {
        error?: string | string[];
    };
};

function getFirstQueryValue(value: string | string[] | undefined) {
    return Array.isArray(value) ? value[0] : value;
}

function buildCreateUserErrorMessage(errorCode?: string) {
    switch (errorCode) {
        case "email-exists":
            return "A user with this email already exists. Use a different email or edit the existing account.";
        case "username-exists":
            return "This username is already in use for the selected institute. Choose a different username.";
        case "org-required":
            return "Workspace admins and members must be assigned to an institute.";
        default:
            return "";
    }
}

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
    const session = await getServerSession(authOptions);

    if (session?.user?.role !== "SYSTEM_ADMIN") {
        redirect("/");
    }

    const createUserError = buildCreateUserErrorMessage(
        getFirstQueryValue(searchParams?.error)
    );

    let users: any[] = [];
    let organizations: any[] = [];

    try {
        [users, organizations] = await Promise.all([
            prisma.user.findMany({
                include: {
                    organization: {
                        select: { name: true }
                    }
                },
                orderBy: { createdAt: "desc" }
            }),
            prisma.organization.findMany({
                select: { id: true, name: true },
                orderBy: { name: "asc" }
            }),
        ]);
    } catch (err) {
        console.warn("[admin/users] Database unreachable:", (err as Error).message ?? err);
        return (
            <div className="page-container page-container-wide">
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
                    <UserCog className="w-8 h-8 text-marigold-600" /> User Management
                </h1>
                <div className="mt-8 flex flex-col items-start gap-4 surface surface-premium rounded-[28px] p-8 max-w-md">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
                        <WifiOff className="h-6 w-6 text-slate-500" />
                    </div>
                    <div>
                        <p className="text-base font-bold text-slate-900">Database unreachable</p>
                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                            The server could not connect to the database right now. This is usually a temporary network issue. Please refresh the page in a moment.
                        </p>
                    </div>
                    <a href="/admin/users" className="btn btn-secondary text-xs">Try again</a>
                </div>
            </div>
        );
    }

    async function deleteUser(formData: FormData) {
        "use server";
        const userId = formData.get("userId") as string;

        // Prevent deleting yourself
        const session = await getServerSession(authOptions);
        if (session?.user?.id === userId) return;

        await prisma.user.delete({
            where: { id: userId }
        });

        revalidatePath("/admin/users");
    }

    async function changeUserRole(formData: FormData) {
        "use server";
        const userId = formData.get("userId") as string;
        const role = formData.get("role") as "SYSTEM_ADMIN" | "ORG_ADMIN" | "MEMBER";

        // Prevent downgrading yourself
        const session = await getServerSession(authOptions);
        if (session?.user?.id === userId && role !== "SYSTEM_ADMIN") return;

        const target = await prisma.user.findUnique({
            where: { id: userId },
            select: { organizationId: true },
        });
        if (role !== "SYSTEM_ADMIN" && !target?.organizationId) {
            redirect("/admin/users?error=org-required");
        }

        await prisma.user.update({
            where: { id: userId },
            data: {
                role,
                ...(role === "SYSTEM_ADMIN" ? { organizationId: null, allowedTools: [] } : {}),
            }
        });

        revalidatePath("/admin/users");
    }

    async function createUser(formData: FormData) {
        "use server";
        const emailInput = (formData.get("email") as string | null)?.trim() || null;
        const email = emailInput ? emailInput.toLowerCase() : null;
        const orgId = (formData.get("orgId") as string)?.trim();
        const name = (formData.get("name") as string)?.trim();
        const username = (formData.get("username") as string)?.trim();
        const rawPassword = (formData.get("password") as string)?.trim();
        const role = formData.get("role") as "SYSTEM_ADMIN" | "ORG_ADMIN" | "MEMBER";
        const designation = (formData.get("designation") as string)?.trim();

        // Must have at least an email or (orgId + username + password)
        if (!email && (!orgId || !username || !rawPassword)) return;

        if (role !== "SYSTEM_ADMIN" && !orgId) {
            redirect("/admin/users?error=org-required");
        }

        if (email) {
            const existingUser = await prisma.user.findUnique({
                where: { email },
                select: { id: true },
            });
            if (existingUser) {
                redirect("/admin/users?error=email-exists");
            }
        } else if (orgId && username) {
            const existingUser = await prisma.user.findFirst({
                where: {
                    organizationId: orgId,
                    username,
                },
                select: { id: true },
            });
            if (existingUser) {
                redirect("/admin/users?error=username-exists");
            }
        }

        let data: any = {
            role: role || "MEMBER",
            name: name || undefined,
            designation: designation || undefined,
            allowedTools: [],
        };

        if (email) {
            data.email = email;
            if (role !== "SYSTEM_ADMIN" && orgId) data.organizationId = orgId;
        } else {
            const hashedPassword = await bcrypt.hash(rawPassword, 10);
            data = {
                ...data,
                organizationId: orgId,
                username,
                password: hashedPassword,
                visiblePassword: rawPassword // Visible only to admin
            };
        }

        try {
            await prisma.user.create({ data });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const target = Array.isArray(error.meta?.target) ? error.meta?.target : [];
                if (target.includes("email")) {
                    redirect("/admin/users?error=email-exists");
                }
                if (target.includes("organizationId") || target.includes("username")) {
                    redirect("/admin/users?error=username-exists");
                }
                redirect("/admin/users?error=email-exists");
            }
            throw error;
        }

        revalidatePath("/admin/users");
    }

    return (
        <div className="page-container page-container-wide">
            <header className="page-header mb-8 items-start">
                <div className="max-w-4xl">
                    <span className="eyebrow flex items-center gap-2 text-marigold-600">
                        <UserCog className="h-4 w-4" /> System Administration
                    </span>
                    <h1 className="heading-xl mt-3">User Management</h1>
                    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                        View and manage all registered users across the platform. Configure via Email (Google Login) or Auto-Credentials (Org IDs).
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <span className="tool-chip">{users.length} total users</span>
                        <span className="tool-chip">{organizations.length} institutes</span>
                        <span className="rounded-full border border-marigold-100 bg-marigold-50 px-3 py-1 text-xs font-semibold text-marigold-700">Google + Auto-creds</span>
                    </div>
                </div>
            </header>

            <div className="mt-2">
                {createUserError ? (
                    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                        {createUserError}
                    </div>
                ) : null}
                <UserCreationForm organizations={organizations} action={createUser} />
            </div>

            <div className="mt-10 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_28px_80px_-50px_rgba(15,23,42,0.18)]">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-marigold-600 text-white">
                            <UserCog className="h-4 w-4" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">All Users</h3>
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">{users.length}</span>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                            <tr>
                                <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                                <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Institute</th>
                                <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Credentials</th>
                                <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
                                <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Joined</th>
                                <th scope="col" className="px-6 py-4 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {users.map((user) => {
                                const isSelf = session?.user?.id === user.id;

                                return (
                                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <UserAvatar
                                                    src={user.image}
                                                    name={user.name}
                                                    email={user.email || user.username}
                                                    sizeClass="h-10 w-10"
                                                    className="border border-slate-200 flex-shrink-0"
                                                />
                                                <div className="ml-4">
                                                    <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                                        {user.name || "No Name"}
                                                        {isSelf && <span className="px-2 pl-1.5 py-0.5 rounded-full bg-marigold-100 text-marigold-700 text-[10px] font-bold uppercase tracking-wider">You</span>}
                                                    </div>
                                                    <div className="text-sm text-slate-500">{user.email || user.username}</div>
                                                    {user.designation ? (
                                                        <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                                            {user.designation}
                                                        </div>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {user.organization ? (
                                                <div className="flex flex-col gap-1">
                                                    <span className="flex items-center gap-2 text-sm text-slate-700 font-semibold">
                                                        <Building2 className="w-4 h-4 text-slate-400" />
                                                        {user.organization.name}
                                                    </span>
                                                    <span className="text-xs text-slate-500 font-mono pl-6">ID: {user.organizationId}</span>
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                                                    No Institute
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {user.visiblePassword ? (
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-1 rounded inline-block w-fit">
                                                        User: {user.username}
                                                    </span>
                                                    <span className="text-xs font-mono bg-marigold-50 text-marigold-700 px-2 py-1 rounded flex items-center gap-1 w-fit">
                                                        <Key className="w-3 h-3" /> {user.visiblePassword}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-500 italic">Google Auth Only</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <form action={changeUserRole}>
                                                <input type="hidden" name="userId" value={user.id} />
                                                <RoleSelect role={user.role} isSelf={isSelf} />
                                            </form>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                            {new Date(user.createdAt).toLocaleDateString("en-IN")}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            {!isSelf ? (
                                                <form action={deleteUser} className="inline-block">
                                                    <input type="hidden" name="userId" value={user.id} />
                                                    <DeleteButton userName={user.name || user.email || "this user"} />
                                                </form>
                                            ) : (
                                                <div className="inline-flex p-2 group" title="Cannot delete yourself">
                                                    <ShieldAlert className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {users.length === 0 && (
                        <div className="p-12 text-center text-slate-500">
                            No users found in the system.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
