/** @type {import('next').NextConfig} */
const nextConfig = {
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
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com",
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                    "font-src 'self' https://fonts.gstatic.com",
                    "img-src 'self' data: blob: https://lh3.googleusercontent.com",
                    "connect-src 'self' https://accounts.google.com",
                    "frame-src 'self' blob: https://accounts.google.com",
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
