import { withAuth } from "next-auth/middleware";
import { NextRequest, NextResponse } from "next/server";
import { hasAnyToolAccess, routeToolRequirements } from "@/lib/tool-registry";
import { getRoleHome } from "@/lib/access-control";

// Resolve the public-facing base URL from X-Forwarded-Host (set by nginx).
// Intentionally ignores NEXTAUTH_URL so every domain stays on itself.
function getPublicBaseUrl(req: NextRequest): string {
    const proto = req.headers.get("x-forwarded-proto") || "https";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    if (host) return `${proto}://${host}`;
    return req.nextUrl.origin;
}

export default withAuth(
    function middleware(req) {
        const token = req.nextauth.token;
        const path = req.nextUrl.pathname;
        const base = getPublicBaseUrl(req);

        // All redirects use `base` (the public-facing origin from X-Forwarded-Host)
        // so the user always stays on whichever domain they arrived on.
        if (!token) {
            const signInUrl = new URL("/auth/signin", base);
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
        const roleHome = getRoleHome(role, isOnboardingDone);

        // First-time users go directly to the onboarding flow for their role.
        if (isIncompleteOnboarding && path !== roleHome) {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        // System admins and onboarded users should not revisit onboarding.
        if (isOnboardingRoute && (isOnboardingDone || isSystemAdmin)) {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        // The root URL is a neutral entry point; authenticated users land in
        // the workspace that matches their account role.
        if (path === "/") {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        // Protect admin section.
        if (path.startsWith("/admin") && !isSystemAdmin) {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        // Protect org management section.
        if (path.startsWith("/org") && !isOrgAdmin) {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        // Member pages are intentionally separate from organization controls.
        if (path.startsWith("/member") && !isMember) {
            return NextResponse.redirect(new URL(roleHome, base));
        }

        const requiredTools = routeToolRequirements(path);
        if (!isSystemAdmin && requiredTools && !hasAnyToolAccess(token?.allowedTools, requiredTools)) {
            return NextResponse.redirect(new URL(roleHome, base));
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
