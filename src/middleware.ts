import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { hasAnyToolAccess, routeToolRequirements } from "@/lib/tool-registry";

// Strip trailing slash so we can safely append paths.
const appBaseUrl = (process.env.NEXTAUTH_URL ?? "").replace(/\/$/, "");

export default withAuth(
    function middleware(req) {
        const token = req.nextauth.token;
        const path = req.nextUrl.pathname;

        // withAuth's built-in sign-in redirect uses req.nextUrl.origin which
        // resolves to https://localhost:3000 behind a reverse proxy. Build the
        // redirect ourselves from NEXTAUTH_URL so the user lands on the real domain.
        if (!token) {
            const signInUrl = new URL(`${appBaseUrl}/auth/signin`);
            signInUrl.searchParams.set("callbackUrl", path);
            return NextResponse.redirect(signInUrl);
        }

        const isOnboardingRoute = path.startsWith("/onboarding");
        const isOnboardingDone = token?.onboardingDone === true;
        const role = token?.role;
        const isSystemAdmin = role === "SYSTEM_ADMIN";
        const isOrgAdmin = role === "ORG_ADMIN";
        const isMember = role === "MEMBER";
        const isOrgOrMember = isOrgAdmin || isMember;
        const isIncompleteOnboarding = isOrgOrMember && !isOnboardingDone;

        // First-time ORG_ADMIN/MEMBER users are only allowed on onboarding pages.
        if (isIncompleteOnboarding && !isOnboardingRoute) {
            return NextResponse.redirect(new URL("/onboarding", req.url));
        }

        // System admins and onboarded users should not revisit onboarding.
        if (isOnboardingRoute && (isOnboardingDone || isSystemAdmin)) {
            return NextResponse.redirect(new URL("/", req.url));
        }

        // Protect admin section.
        if (path.startsWith("/admin") && !isSystemAdmin) {
            return NextResponse.redirect(new URL("/", req.url));
        }

        // Protect org management section.
        if (path.startsWith("/org") && !isOrgAdmin) {
            return NextResponse.redirect(new URL("/", req.url));
        }

        const requiredTools = routeToolRequirements(path);
        if (!isSystemAdmin && requiredTools && !hasAnyToolAccess(token?.allowedTools, requiredTools)) {
            return NextResponse.redirect(new URL("/", req.url));
        }

        return NextResponse.next();
    },
    {
        callbacks: {
            // Always return true so the middleware function above handles the
            // unauthenticated redirect with the correct NEXTAUTH_URL base.
            authorized: () => true,
        },
    }
);

export const config = {
    matcher: [
        "/((?!api|auth|_next/|favicon.ico|uploads|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|css|js|map|txt|xml|json)$).*)",
    ],
};
