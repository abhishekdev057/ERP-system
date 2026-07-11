import { existsSync } from "node:fs";
import path from "node:path";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getRoleHome } from "@/lib/access-control";
import { LandingPage } from "@/components/landing/LandingPage";
import { LANDING_PHOTO_FILES } from "@/components/landing/landing-photos";

export default async function HomePage() {
    const session = await getServerSession(authOptions);

    if (session?.user) {
        redirect(getRoleHome(session.user.role, session.user.onboardingDone !== false));
    }

    // The landing photos are generated on demand (`npm run landing:images`);
    // only reference the ones that actually exist so missing files fall back
    // to the crafted scenes without any 404 requests.
    const landingDir = path.join(process.cwd(), "public", "landing");
    const availablePhotos = LANDING_PHOTO_FILES.filter((file) => existsSync(path.join(landingDir, file)));

    return <LandingPage availablePhotos={availablePhotos} />;
}
