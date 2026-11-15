import { prisma } from "@/lib/prisma";

export type OrgPerson = {
    id: string;
    name: string;
    designation: string | null;
    role: "ORG_ADMIN" | "MEMBER";
};

/** Staff of one institute (org admins + members) for assignment pickers. */
export async function listOrgPeople(organizationId: string): Promise<OrgPerson[]> {
    const users = await prisma.user.findMany({
        where: { organizationId, role: { in: ["ORG_ADMIN", "MEMBER"] } },
        select: { id: true, name: true, email: true, username: true, designation: true, role: true },
        orderBy: [{ role: "asc" }, { name: "asc" }],
    });
    return users.map((user) => ({
        id: user.id,
        name: user.name || user.username || user.email || "Unnamed",
        designation: user.designation,
        role: user.role as OrgPerson["role"],
    }));
}

/** True when the user id belongs to this institute's staff. */
export async function isOrgPerson(organizationId: string, userId: string): Promise<boolean> {
    const count = await prisma.user.count({
        where: { id: userId, organizationId, role: { in: ["ORG_ADMIN", "MEMBER"] } },
    });
    return count > 0;
}

/** Display name from a partial user record. */
export function personName(user: { name: string | null; email?: string | null; username?: string | null } | null | undefined) {
    if (!user) return null;
    return user.name || user.username || user.email || null;
}
