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

const LEGACY_ROUTE_REDIRECTS = new Map<string, string>([
    ["/pdf-to-pdf/media/gallery", "/content-studio/media/gallery"],
    ["/pdf-to-pdf/media/scheduler", "/content-studio/media/scheduler"],
    ["/pdf-to-pdf/slides/visualize", "/content-studio/slides/visualize"],
    ["/pdf-to-pdf/slides/editor", "/content-studio/slides/editor"],
    ["/pdf-to-pdf/youtube/comments", "/content-studio/youtube/comments"],
    ["/pdf-to-pdf/youtube/polls", "/content-studio/youtube/polls"],
    ["/pdf-to-pdf/media", "/content-studio/media"],
    ["/pdf-to-pdf/slides", "/content-studio/slides"],
    ["/pdf-to-pdf/youtube", "/content-studio/youtube"],
    ["/pdf-to-pdf/whatsapp", "/content-studio/whatsapp"],
    ["/pdf-to-pdf/telegram", "/content-studio/telegram"],
    ["/pdf-to-pdf/instagram", "/content-studio/instagram"],
    ["/pdf-to-pdf/facebook", "/content-studio/facebook"],
    ["/pdf-to-pdf/x", "/content-studio/x"],
    ["/pdf-to-pdf/new", "/content-studio/extractor"],
    ["/pdf-to-pdf", "/content-studio"],
    ["/image-to-pdf", "/content-studio/extractor"],
    ["/generate", "/content-studio/extractor"],
    ["/history", "/content-studio"],
    ["/org/members", "/content-studio/members"],
]);

export default withAuth(
    function middleware(req) {
        const token = req.nextauth.token;
        const path = req.nextUrl.pathname;
        const base = getPublicBaseUrl(req);
        const legacyTarget = LEGACY_ROUTE_REDIRECTS.get(path.replace(/\/+$/, "") || "/");

        if (legacyTarget) {
            const redirectUrl = new URL(legacyTarget, base);
            redirectUrl.search = req.nextUrl.search;
            return NextResponse.redirect(redirectUrl);
        }

        // All redirects use `base` (the public-facing origin from X-Forwarded-Host)
        // so the user always stays on whichever domain they arrived on.
        if (!token) {
            // The root URL is the public landing page and must stay reachable
            // by signed-out visitors instead of bouncing straight to sign-in.
            if (path === "/") {
                return NextResponse.next();
            }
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

        // System administrators operate the platform itself. Organization apps
        // remain owned by organization admins and members.
        if (isSystemAdmin && !path.startsWith("/admin") && !path.startsWith("/profile")) {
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
