import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { Toaster } from "react-hot-toast";
import { SessionProvider } from "@/components/auth-provider";
import AmbientScene from "@/components/layout/AmbientScene";
import AppNavbar from "@/components/layout/AppNavbar";
import CommandPalette from "@/components/layout/CommandPalette";
import "./globals.css";
import "./nexora-ui.css";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-sans",
    display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    variable: "--font-mono",
    display: "swap",
});

const fraunces = Fraunces({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    style: ["normal", "italic"],
    variable: "--font-display",
    display: "swap",
});

export const metadata: Metadata = {
    title: "Nexora by Sigma Fusion | Institute Suite",
    description:
        "Unified content studio to transform raw PDFs and pages into structured outputs with Nexora by Sigma Fusion.",
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body className={`${inter.variable} ${jetBrainsMono.variable} ${fraunces.variable} font-sans nx-body`}>
                <SessionProvider>
                    <div className="app-shell">
                        <AmbientScene />
                        <Script
                            id="promise-try-polyfill"
                            strategy="beforeInteractive"
                        >{`if (typeof Promise.try !== 'function') { Promise.try = function(fn, ...args) { return new Promise(resolve => resolve(fn(...args))); }; }`}</Script>
                        <Toaster
                            position="top-right"
                            gutter={12}
                            containerStyle={{ top: 18, right: 18 }}
                            toastOptions={{
                                duration: 3600,
                                className: "nexora-toast nexora-toast-info",
                                style: {
                                    background: "#ffffff",
                                    color: "#172033",
                                    border: "1px solid #e3e8f0",
                                    borderRadius: "12px",
                                    boxShadow: "0 16px 40px rgba(23, 32, 51, 0.14)",
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    maxWidth: "420px",
                                },
                                success: {
                                    className: "nexora-toast nexora-toast-success",
                                    iconTheme: {
                                        primary: "#22c55e",
                                        secondary: "#ffffff",
                                    },
                                },
                                error: {
                                    className: "nexora-toast nexora-toast-error",
                                    iconTheme: {
                                        primary: "#ef4444",
                                        secondary: "#ffffff",
                                    },
                                },
                                loading: {
                                    className: "nexora-toast nexora-toast-loading",
                                },
                            }}
                        />

                        <AppNavbar />
                        <CommandPalette />
                        <main className="app-main page-reveal">{children}</main>
                    </div>
                </SessionProvider>
            </body>
        </html>
    );
}
