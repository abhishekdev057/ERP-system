import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { AlertTriangle, Building2, KeyRound, Mail, ShieldCheck, UserCog } from "lucide-react";
import { UserCreationForm, UsersDirectory, type AdminDirectoryUser } from "./client-actions";
import { AdminHeader, DatabaseUnavailable, Pill } from "@/components/admin/AdminUI";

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

async function requireSystemAdminSession() {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== "SYSTEM_ADMIN") {
        throw new Error("Only system admins can perform this action.");
    }
    return session;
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
                <AdminHeader icon={UserCog} title="Access directory" />
                <DatabaseUnavailable retryHref="/admin/users" />
            </div>
        );
    }

    async function deleteUser(formData: FormData) {
        "use server";
        const session = await requireSystemAdminSession();
        const userId = formData.get("userId") as string;

        // Prevent deleting yourself
        if (!userId || session.user.id === userId) return;

        await prisma.user.delete({
            where: { id: userId }
        });

        revalidatePath("/admin/users");
    }

    async function changeUserRole(formData: FormData) {
        "use server";
        const userId = formData.get("userId") as string;
        const role = formData.get("role") as "SYSTEM_ADMIN" | "ORG_ADMIN" | "MEMBER";
        const session = await requireSystemAdminSession();
        if (!userId || !["SYSTEM_ADMIN", "ORG_ADMIN", "MEMBER"].includes(role)) return;

        // Prevent downgrading yourself
        if (session.user.id === userId && role !== "SYSTEM_ADMIN") return;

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
        await requireSystemAdminSession();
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

    const directoryUsers: AdminDirectoryUser[] = users.map((user) => ({
        id: user.id,
        name: user.name ?? null,
        email: user.email ?? null,
        username: user.username ?? null,
        image: user.image ?? null,
        designation: user.designation ?? null,
        role: user.role,
        organizationId: user.organizationId ?? null,
        organizationName: user.organization?.name ?? null,
        visiblePassword: user.visiblePassword ?? null,
        createdAt: new Date(user.createdAt).toISOString(),
    }));
    const systemAdminCount = users.filter((user) => user.role === "SYSTEM_ADMIN").length;
    const credentialUserCount = users.filter((user) => user.visiblePassword).length;

    return (
        <div className="page-container page-container-wide">
            <AdminHeader
                icon={UserCog}
                title="Access directory"
                description="Every account on the platform. Invite people by Google email, or issue institute-ID credentials for staff and students without Google accounts."
                meta={
                    <>
                        <Pill tone="brand" icon={UserCog}>{users.length} users</Pill>
                        <Pill icon={Building2}>{organizations.length} institutes</Pill>
                        <Pill icon={ShieldCheck}>{systemAdminCount} system admin{systemAdminCount === 1 ? "" : "s"}</Pill>
                        <Pill icon={KeyRound}>{credentialUserCount} credential logins</Pill>
                        <Pill icon={Mail}>{users.length - credentialUserCount} Google logins</Pill>
                    </>
                }
            />

            <div className="flex flex-col gap-6">
                {createUserError ? (
                    <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        {createUserError}
                    </div>
                ) : null}
                <UserCreationForm
                    organizations={organizations}
                    action={createUser}
                    defaultOpen={Boolean(createUserError) || users.length === 0}
                />
                <UsersDirectory
                    users={directoryUsers}
                    currentUserId={session?.user?.id}
                    changeRoleAction={changeUserRole}
                    deleteAction={deleteUser}
                />
            </div>
        </div>
    );
}
