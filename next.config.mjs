/** @type {import('next').NextConfig} */
const nextConfig = {
    // Deployments build into a versioned directory so the currently-running
    // server never reads a partially replaced .next tree. PM2 hands the new
    // directory to the replacement worker during a graceful cluster reload.
    distDir: process.env.NEXT_DIST_DIR || ".next",
    experimental: {
        serverActions: {
            bodySizeLimit: "10mb",
        },
        serverComponentsExternalPackages: ["pdfkit"],
    },
    async headers() {
        const securityHeaders = [
            {
                key: "X-DNS-Prefetch-Control",
                value: "on",
            },
            {
                key: "X-Content-Type-Options",
                value: "nosniff",
            },
            {
                key: "X-Frame-Options",
                value: "SAMEORIGIN",
            },
            {
                key: "X-XSS-Protection",
                value: "1; mode=block",
            },
            {
                key: "Referrer-Policy",
                value: "strict-origin-when-cross-origin",
            },
            {
                key: "Strict-Transport-Security",
                value: "max-age=63072000; includeSubDomains; preload",
            },
            {
                key: "Permissions-Policy",
                value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()",
            },
            {
                key: "Content-Security-Policy",
                value: [
                    "default-src 'self'",
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://connect.facebook.net",
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                    "font-src 'self' https://fonts.gstatic.com",
                    // Thumbnails/avatars come from each connected channel's own CDN:
                    // YouTube (i.ytimg.com, yt3.*), Meta (fbcdn/cdninstagram, dynamic
                    // per-region subdomains so these need wildcards), X (twimg.com),
                    // Telegram (api.telegram.org file downloads), Google account photos.
                    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://i.ytimg.com https://yt3.ggpht.com https://yt3.googleusercontent.com https://*.fbcdn.net https://*.cdninstagram.com https://graph.facebook.com https://pbs.twimg.com https://abs.twimg.com https://api.telegram.org https://static.whatsapp.net",
                    "connect-src 'self' https://accounts.google.com https://graph.facebook.com",
                    "frame-src 'self' blob: https://accounts.google.com https://www.youtube.com https://www.facebook.com",
                    "object-src 'none'",
                    "base-uri 'self'",
                    "form-action 'self' https://accounts.google.com",
                    "upgrade-insecure-requests",
                ].join("; "),
            },
        ];

        return [
            {
                source: "/:path*",
                headers: securityHeaders,
            },
        ];
    },
};

export default nextConfig;
