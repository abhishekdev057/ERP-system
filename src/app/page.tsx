import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getRoleHome } from "@/lib/access-control";
import { LandingPage } from "@/components/landing/LandingPage";

export default async function HomePage() {
    const session = await getServerSession(authOptions);

    if (session?.user) {
        redirect(getRoleHome(session.user.role, session.user.onboardingDone !== false));
    }

    return <LandingPage />;
}
