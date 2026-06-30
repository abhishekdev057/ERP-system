import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
    const session = await getServerSession(authOptions);

    if ((session?.user as any)?.role !== "ORG_ADMIN") {
        redirect("/");
    }

    return children;
}
