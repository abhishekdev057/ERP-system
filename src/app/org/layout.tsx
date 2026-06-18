import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SubnavTabs } from "@/components/layout/SubnavTabs";
import { PageShell } from "@/components/ui/PageShell";

const orgNavItems = [
    { href: "/org", label: "Overview", match: "exact" as const },
    { href: "/org/profile", label: "Institution Profile" },
    { href: "/org/members", label: "Members" },
    { href: "/org/tools", label: "Tool Access" },
];

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
    const session = await getServerSession(authOptions);

    if ((session?.user as any)?.role !== "ORG_ADMIN") {
        redirect("/");
    }

    return (
        <>
            <PageShell className="pb-0">
                <SubnavTabs className="mb-4" items={orgNavItems} />
            </PageShell>
            {children}
        </>
    );
}
