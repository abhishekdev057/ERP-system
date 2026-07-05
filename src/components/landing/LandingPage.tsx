"use client";

import Link from "next/link";
import { Fraunces } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import {
    BookOpen,
    Bot,
    Brain,
    Calendar,
    Check,
    ClipboardList,
    Clock3,
    FileText,
    GraduationCap,
    ImageIcon,
    Instagram,
    MessageCircle,
    Presentation,
    Send,
    Stamp,
    Users,
    Youtube,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { APP_LANES, APP_REGISTRY, getAppsByLane } from "@/lib/app-registry";

const display = Fraunces({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    style: ["normal", "italic"],
    variable: "--font-landing-display",
    display: "swap",
});

// Ink navy, parchment (page bg), parchment-deep (card bg), marigold (accent),
// seal red (stamp / rare emphasis). One consistent "institute ledger" palette
// instead of the generic blue/violet SaaS gradient.
const INK = "#17233F";
const INK_SOFT = "#6E6650";
const PARCHMENT = "#FAF5E9";
const PARCHMENT_DEEP = "#F1E7D2";
const PARCHMENT_LINE = "#E4D6B8";
const MARIGOLD = "#C1861F";
const SEAL = "#A6392C";
const FOREST = "#26432F";

const TOOLS = [
    { icon: ImageIcon, label: "Media Studio", desc: "AI posters, reels, and banners in institute brand." },
    { icon: Presentation, label: "Slides & Content", desc: "Lecture decks built and exported in minutes." },
    { icon: GraduationCap, label: "Students Hub", desc: "Admissions, fees, and batches in one register." },
    { icon: Brain, label: "Question Extractor", desc: "Turn any PDF into a structured question bank." },
    { icon: BookOpen, label: "Books & Library", desc: "Curriculum books, indexed and searchable." },
    { icon: Calendar, label: "Scheduler", desc: "Every post and broadcast planned ahead." },
    { icon: MessageCircle, label: "WhatsApp Desk", desc: "Parent and student threads, kept on record." },
    { icon: Youtube, label: "YouTube Studio", desc: "Comments, polls, and uploads from one desk." },
    { icon: Instagram, label: "Social Publishing", desc: "One brief, published to every channel." },
    { icon: FileText, label: "Documents", desc: "Every upload and export, filed and findable." },
    { icon: ClipboardList, label: "Whiteboard", desc: "Live teaching boards, saved automatically." },
    { icon: Stamp, label: "Watermark Studio", desc: "Stamp your logo onto every PDF and image." },
];

const STATS = [
    { value: `${APP_REGISTRY.length}+`, label: "Apps in the suite" },
    { value: `${APP_LANES.length}`, label: "Roles covered" },
    { value: "AI", label: "Grounded generation" },
    { value: "1", label: "Login for everything" },
];

const REGISTER_ROWS = [
    { roll: "24-071", name: "Rahul Sharma", cls: "XII · Science", mark: "Present", ok: true },
    { roll: "24-088", name: "Priya Gupta", cls: "XI · Commerce", mark: "Fee due", ok: false },
    { roll: "24-014", name: "Amit Singh", cls: "X · Maths", mark: "Present", ok: true },
    { roll: "24-102", name: "Neha Verma", cls: "XII · Arts", mark: "Present", ok: true },
];

function VerifiedStamp({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
            <defs>
                <path id="stampArcTop" d="M 24,102 a 76,76 0 0,1 152,0" fill="none" />
            </defs>
            <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.9" />
            <circle cx="100" cy="100" r="84" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.55" />
            <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.9" />
            <text fontSize="12.5" fontWeight="700" letterSpacing="2.5" fill="currentColor">
                <textPath href="#stampArcTop" startOffset="50%" textAnchor="middle">
                    NEXORA · VERIFIED
                </textPath>
            </text>
            <circle cx="28" cy="100" r="2.6" fill="currentColor" />
            <circle cx="172" cy="100" r="2.6" fill="currentColor" />
            <text x="100" y="108" textAnchor="middle" fontSize="28" fontWeight="700" fill="currentColor" style={{ fontFamily: "Georgia, serif" }}>N</text>
            <text x="100" y="148" textAnchor="middle" fontSize="8.5" letterSpacing="1.8" fontWeight="700" fill="currentColor">RECORDS IN ORDER</text>
        </svg>
    );
}

function RegisterHero() {
    return (
        <div className="relative mx-auto mt-4 w-full max-w-md sm:mt-8">
            <div
                className="relative -rotate-1 rounded-[6px] border p-0 shadow-[0_40px_90px_-40px_rgba(23,35,63,0.5)]"
                style={{
                    borderColor: PARCHMENT_LINE,
                    backgroundColor: "#FFFCF5",
                    animation: "settleIn 0.9s cubic-bezier(.2,.8,.2,1) both",
                }}
            >
                <div className="border-b border-dashed px-6 pb-4 pt-6 sm:px-7" style={{ borderColor: PARCHMENT_LINE }}>
                    <p className="font-mono text-[10px] uppercase tracking-[0.25em]" style={{ color: SEAL }}>
                        Daily Operations Register
                    </p>
                    <p className="font-display mt-1 text-[20px] sm:text-[22px]" style={{ color: INK }}>
                        Attendance &amp; Fees
                    </p>
                    <p className="mt-0.5 font-mono text-[10px]" style={{ color: "#A6997A" }}>
                        Batch 2026 · Section A
                    </p>
                </div>

                <div className="px-6 py-3 sm:px-7">
                    {REGISTER_ROWS.map((row) => (
                        <div
                            key={row.roll}
                            className="flex items-center gap-3 border-b py-2.5 last:border-0"
                            style={{ borderColor: "#EDE3CB" }}
                        >
                            <span className="font-mono text-[10.5px]" style={{ color: "#A6997A" }}>{row.roll}</span>
                            <span className="flex-1 truncate text-[13px] font-semibold" style={{ color: INK }}>{row.name}</span>
                            <span className="hidden text-[11px] sm:block" style={{ color: "#8A8168" }}>{row.cls}</span>
                            <span
                                className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold"
                                style={row.ok ? { backgroundColor: "#E7EFE3", color: FOREST } : { backgroundColor: "#F6E4D6", color: SEAL }}
                            >
                                {row.mark}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="flex items-center justify-between px-6 pb-14 pt-1 sm:px-7 sm:pb-16">
                    <p className="font-mono text-[9.5px]" style={{ color: "#A6997A" }}>4 of 4 verified</p>
                    <p className="font-mono text-[9.5px]" style={{ color: "#A6997A" }}>Synced 6s ago</p>
                </div>
            </div>

            <div
                className="absolute bottom-2 right-3 h-24 w-24 sm:bottom-3 sm:right-4 sm:h-28 sm:w-28"
                style={{
                    color: SEAL,
                    animation: "stampImpact 0.8s cubic-bezier(.34,1.56,.64,1) 0.85s both",
                    filter: "drop-shadow(0 12px 20px rgba(166,57,44,0.35))",
                }}
            >
                <VerifiedStamp className="h-full w-full" />
            </div>
        </div>
    );
}

function IndexCard({ tool, index }: { tool: (typeof TOOLS)[number]; index: number }) {
    const Icon = tool.icon;
    return (
        <div
            className="group relative rounded-[5px] border p-4 transition duration-300 hover:-translate-y-1"
            style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", boxShadow: "0 10px 26px -22px rgba(23,35,63,0.5)" }}
        >
            <span className="absolute left-0 top-4 h-px w-3" style={{ backgroundColor: MARIGOLD }} />
            <div className="flex items-start justify-between">
                <span
                    className="grid h-9 w-9 place-items-center rounded-[4px] border"
                    style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP, color: INK }}
                >
                    <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px]" style={{ color: "#B7A97F" }}>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <p className="font-display mt-3 text-[16px]" style={{ color: INK }}>{tool.label}</p>
            <p className="mt-1 text-[12px] leading-snug" style={{ color: INK_SOFT }}>{tool.desc}</p>
        </div>
    );
}

export function LandingPage() {
    const [scrolled, setScrolled] = useState(false);
    const heroRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 40);
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    return (
        <div className={display.variable}>
            <style>{`
                .font-display { font-family: var(--font-landing-display), Georgia, serif; }
                @keyframes slideUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes settleIn {
                    from { opacity: 0; transform: rotate(-1deg) translateY(22px) scale(0.98); }
                    to { opacity: 1; transform: rotate(-1deg) translateY(0) scale(1); }
                }
                @keyframes stampImpact {
                    0% { opacity: 0; transform: scale(1.7) rotate(-26deg); }
                    55% { opacity: 1; transform: scale(0.94) rotate(-10deg); }
                    75% { transform: scale(1.05) rotate(-14deg); }
                    100% { opacity: 1; transform: scale(1) rotate(-12deg); }
                }
                .animate-slide-up { animation: slideUp 0.7s ease forwards; }
                @media (prefers-reduced-motion: reduce) {
                    *, *::before, *::after {
                        animation-duration: 0.01ms !important;
                        animation-iteration-count: 1 !important;
                        scroll-behavior: auto !important;
                    }
                }
            `}</style>

            <div className="relative min-h-screen overflow-x-hidden" style={{ backgroundColor: PARCHMENT }}>
                {/* ─── NAV ─── */}
                <nav
                    className="fixed top-0 z-50 w-full border-b transition-colors duration-300"
                    style={{
                        borderColor: scrolled ? PARCHMENT_LINE : "transparent",
                        backgroundColor: scrolled ? "rgba(250,245,233,0.92)" : "transparent",
                        backdropFilter: scrolled ? "blur(10px)" : "none",
                    }}
                >
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="grid h-9 w-9 place-items-center rounded-[6px]" style={{ backgroundColor: INK }}>
                                <span className="font-display text-[16px] text-white">N</span>
                            </div>
                            <div>
                                <p className="text-[15px] font-bold leading-none tracking-tight" style={{ color: INK }}>Nexora</p>
                                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em]" style={{ color: INK_SOFT }}>by Sigma Fusion</p>
                            </div>
                        </div>
                        <Link
                            href="/auth/signin"
                            className="inline-flex items-center gap-2 rounded-[4px] px-5 py-2.5 text-[13px] font-bold text-white shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                            style={{ backgroundColor: INK }}
                        >
                            Sign In
                        </Link>
                    </div>
                </nav>

                {/* ─── HERO ─── */}
                <section ref={heroRef} className="relative overflow-hidden px-6 pb-20 pt-32 sm:pt-40">
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.35]"
                        style={{
                            backgroundImage: `linear-gradient(${PARCHMENT_LINE} 1px, transparent 1px)`,
                            backgroundSize: "100% 42px",
                            maskImage: "linear-gradient(to bottom, black, transparent 85%)",
                        }}
                    />

                    <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
                        <div className="text-center lg:text-left">
                            <div
                                className="animate-slide-up inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5"
                                style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", opacity: 0, animationDelay: "0.05s" }}
                            >
                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                                <span className="font-mono text-[10.5px] uppercase tracking-[0.2em]" style={{ color: INK_SOFT }}>
                                    The institute&apos;s system of record
                                </span>
                            </div>

                            <h1
                                className="font-display animate-slide-up mt-6 text-[40px] leading-[1.12] tracking-[-0.01em] sm:text-[52px] lg:text-[58px]"
                                style={{ color: INK, opacity: 0, animationDelay: "0.15s" }}
                            >
                                Every student, fee,
                                <br />
                                and class — <em className="italic" style={{ color: SEAL }}>on the record.</em>
                            </h1>

                            <p
                                className="animate-slide-up mx-auto mt-6 max-w-lg text-[16px] leading-relaxed lg:mx-0"
                                style={{ color: INK_SOFT, opacity: 0, animationDelay: "0.3s" }}
                            >
                                Nexora keeps admissions, attendance, fees, teaching content, and every parent
                                conversation verified and in one place — built for institutes, not generic offices.
                            </p>

                            <div
                                className="animate-slide-up mt-8 flex flex-col items-center gap-3 lg:items-start"
                                style={{ opacity: 0, animationDelay: "0.42s" }}
                            >
                                <Link
                                    href="/auth/signin"
                                    className="inline-flex items-center gap-2 rounded-[4px] px-7 py-3.5 text-[14px] font-bold text-white shadow-[0_14px_30px_-10px_rgba(23,35,63,0.55)] transition hover:-translate-y-0.5 hover:shadow-[0_20px_36px_-10px_rgba(23,35,63,0.6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                                    style={{ backgroundColor: INK }}
                                >
                                    Get Started Free
                                </Link>
                                <p className="text-[12.5px]" style={{ color: INK_SOFT }}>
                                    Already run an institute here?{" "}
                                    <Link href="/auth/signin" className="font-semibold underline decoration-dotted underline-offset-4" style={{ color: INK }}>
                                        Sign in
                                    </Link>
                                </p>
                            </div>
                        </div>

                        <div className="animate-slide-up" style={{ opacity: 0, animationDelay: "0.55s" }}>
                            <RegisterHero />
                        </div>
                    </div>
                </section>

                {/* ─── STATS ─── */}
                <section className="relative border-y py-9" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-5xl px-6">
                        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                            {STATS.map((stat, i) => (
                                <div key={i} className="text-center">
                                    <p className="font-display text-[32px] sm:text-[38px]" style={{ color: INK }}>{stat.value}</p>
                                    <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.16em]" style={{ color: INK_SOFT }}>{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── TOOLKIT (spotlight) ─── */}
                <section className="relative px-6 py-24">
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-12 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: SEAL }}>Field-Tested Modules</p>
                            <h2 className="font-display mt-3 text-[32px] sm:text-[38px]" style={{ color: INK }}>
                                Everything your front desk, faculty, and marketing team touch daily.
                            </h2>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                            {TOOLS.map((tool, i) => (
                                <IndexCard key={tool.label} tool={tool} index={i} />
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── FULL CATALOG ─── */}
                <section className="relative px-6 py-24" style={{ backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-14 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: SEAL }}>The Complete Register</p>
                            <h2 className="font-display mt-3 text-[32px] sm:text-[38px]" style={{ color: INK }}>
                                {APP_REGISTRY.length}+ apps. Every role, accounted for.
                            </h2>
                            <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                Institute operations, teacher workflows, parent &amp; student access, and content
                                publishing — one platform, one login, everything included from day one.
                            </p>
                        </div>

                        <div className="space-y-12">
                            {APP_LANES.map((lane) => (
                                <div key={lane.id}>
                                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: PARCHMENT_LINE }}>
                                        <div>
                                            <h3 className="font-display text-[19px]" style={{ color: INK }}>{lane.label}</h3>
                                            <p className="mt-1 text-[13px]" style={{ color: INK_SOFT }}>{lane.description}</p>
                                        </div>
                                        <span className="rounded-full px-3 py-1 font-mono text-[11px] font-bold" style={{ backgroundColor: "#FFFCF5", color: INK_SOFT }}>
                                            {getAppsByLane(lane.id).length} apps
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                        {getAppsByLane(lane.id).map((app) => (
                                            <div
                                                key={app.id}
                                                className="flex items-start gap-3 rounded-[5px] border p-4 transition hover:-translate-y-0.5"
                                                style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", boxShadow: "0 8px 22px -18px rgba(23,35,63,0.45)" }}
                                            >
                                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[4px]" style={{ backgroundColor: PARCHMENT_DEEP, color: INK }}>
                                                    <AppIcon appId={app.id} className="h-4 w-4" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="truncate text-[13px] font-bold" style={{ color: INK }}>{app.name}</p>
                                                        {app.status === "planned" ? (
                                                            <Clock3 className="h-3 w-3 shrink-0" style={{ color: INK_SOFT }} aria-label="Coming soon" />
                                                        ) : (
                                                            <Check className="h-3 w-3 shrink-0" style={{ color: FOREST }} aria-label="Live" />
                                                        )}
                                                    </div>
                                                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed" style={{ color: INK_SOFT }}>{app.description}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── FEATURE SHOWCASE ─── */}
                <section className="relative px-6 py-24">
                    <div className="mx-auto max-w-6xl space-y-20">
                        {/* Row 1: Media Studio */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                                    <ImageIcon className="h-3.5 w-3.5" style={{ color: MARIGOLD }} />
                                    <span className="text-[11px] font-bold" style={{ color: INK }}>Media Studio</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    AI creatives from a single brief
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Generate posters, reels, and banners grounded in your institute&apos;s identity —
                                    logo, colors, and context included automatically.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Text to Image", "Text to Video", "Brand Context", "Social Ready"].map((tag) => (
                                        <span key={tag} className="rounded-full border px-3 py-1.5 text-[11px] font-semibold" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP, color: INK }}>{tag}</span>
                                    ))}
                                </div>
                            </div>
                            <div className="overflow-hidden rounded-[8px] border" style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", boxShadow: "0 30px 70px -30px rgba(23,35,63,0.35)" }}>
                                <div className="flex items-center gap-2 px-4 py-3" style={{ backgroundColor: INK }}>
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SEAL }} />
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#5B7A63" }} />
                                    <span className="ml-2 font-mono text-[10px] text-white/60">Media Studio · AI Generation</span>
                                </div>
                                <div className="grid grid-cols-[1fr_2fr] gap-0">
                                    <div className="space-y-2 border-r p-3" style={{ borderColor: PARCHMENT_LINE }}>
                                        {["Campaign 1", "Banner Set", "Reel Draft"].map((t, i) => (
                                            <div key={i} className="rounded-[4px] p-2" style={i === 0 ? { backgroundColor: PARCHMENT_DEEP, border: `1px solid ${MARIGOLD}` } : { backgroundColor: PARCHMENT_DEEP }}>
                                                <div className="h-1.5 w-16 rounded-full" style={{ backgroundColor: i === 0 ? MARIGOLD : PARCHMENT_LINE }} />
                                                <p className="mt-1 text-[9px]" style={{ color: INK_SOFT }}>{t}</p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="p-4">
                                        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-[6px]" style={{ backgroundColor: INK }}>
                                            <div className="h-8 w-32 rounded-[4px] bg-white/10" />
                                            <div className="h-2 w-24 rounded-full bg-white/40" />
                                            <div className="h-2 w-20 rounded-full bg-white/25" />
                                            <div className="mt-1 rounded-full px-4 py-1" style={{ backgroundColor: MARIGOLD }}>
                                                <div className="h-1.5 w-16 rounded-full bg-white/80" />
                                            </div>
                                        </div>
                                        <div className="mt-3 flex items-center gap-2">
                                            <div className="h-6 w-6 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                                            <div className="h-1.5 w-28 rounded-full" style={{ backgroundColor: PARCHMENT_LINE }} />
                                            <div className="ml-auto h-6 w-16 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Row 2: Students Hub */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div className="order-2 overflow-hidden rounded-[8px] border lg:order-1" style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", boxShadow: "0 30px 70px -30px rgba(23,35,63,0.35)" }}>
                                <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: PARCHMENT_LINE }}>
                                    <span className="text-[11px] font-bold" style={{ color: INK }}>Students Hub</span>
                                    <div className="flex gap-1.5">
                                        <div className="h-6 w-16 rounded-full" style={{ backgroundColor: "#E7EFE3" }} />
                                        <div className="h-6 w-12 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                                    </div>
                                </div>
                                <div className="space-y-2 p-4">
                                    {[
                                        { name: "Rahul Sharma", cls: "Class 12 · Science", fee: "₹45,000" },
                                        { name: "Priya Gupta", cls: "Class 11 · Commerce", fee: "₹38,000" },
                                        { name: "Amit Singh", cls: "Class 10 · Math", fee: "₹32,000" },
                                        { name: "Neha Verma", cls: "Class 12 · Arts", fee: "₹28,000" },
                                    ].map((s, i) => (
                                        <div key={i} className="flex items-center gap-3 rounded-[5px] border p-2.5" style={{ borderColor: "#EDE3CB" }}>
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ backgroundColor: [INK, MARIGOLD, FOREST, SEAL][i % 4], fontSize: "10px" }}>
                                                {s.name[0]}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-[11px] font-bold" style={{ color: INK }}>{s.name}</p>
                                                <p className="text-[9px]" style={{ color: INK_SOFT }}>{s.cls}</p>
                                            </div>
                                            <span className="font-mono text-[10px] font-bold" style={{ color: FOREST }}>{s.fee}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="order-1 lg:order-2">
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                                    <GraduationCap className="h-3.5 w-3.5" style={{ color: FOREST }} />
                                    <span className="text-[11px] font-bold" style={{ color: INK }}>Students Hub</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    Every student, perfectly organized
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Admissions, fees, batches, ID cards — manage your entire student lifecycle from a
                                    single, dependable register.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Admissions", "Fee Tracking", "Batch Groups", "ID Cards", "Attendance"].map((tag) => (
                                        <span key={tag} className="rounded-full border px-3 py-1.5 text-[11px] font-semibold" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP, color: INK }}>{tag}</span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Social + Content */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                                    <Instagram className="h-3.5 w-3.5" style={{ color: SEAL }} />
                                    <span className="text-[11px] font-bold" style={{ color: INK }}>Social &amp; Content</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    Publish everywhere, from one desk
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Instagram, YouTube, WhatsApp, Telegram — schedule, publish, and track all your
                                    institute communications in one place.
                                </p>
                                <div className="mt-6 flex items-center gap-3">
                                    {[Instagram, Youtube, MessageCircle, Send, Bot].map((Icon, i) => (
                                        <div key={i} className="flex h-10 w-10 items-center justify-center rounded-[6px] text-white shadow-sm transition hover:-translate-y-0.5" style={{ backgroundColor: [SEAL, INK, FOREST, MARIGOLD, INK][i] }}>
                                            <Icon className="h-5 w-5" />
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="overflow-hidden rounded-[8px] border" style={{ borderColor: PARCHMENT_LINE, backgroundColor: "#FFFCF5", boxShadow: "0 30px 70px -30px rgba(23,35,63,0.35)" }}>
                                <div className="border-b px-4 py-3" style={{ borderColor: PARCHMENT_LINE }}>
                                    <span className="text-[11px] font-bold" style={{ color: INK }}>Content Calendar</span>
                                </div>
                                <div className="p-4">
                                    <div className="mb-3 grid grid-cols-7 gap-1">
                                        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                                            <div key={i} className="text-center text-[9px] font-bold" style={{ color: INK_SOFT }}>{d}</div>
                                        ))}
                                        {Array.from({ length: 28 }).map((_, i) => (
                                            <div
                                                key={i}
                                                className="flex aspect-square items-center justify-center rounded-[4px] text-[9px] font-semibold"
                                                style={
                                                    [2, 5, 9, 14, 17, 21].includes(i)
                                                        ? { backgroundColor: SEAL, color: "#fff" }
                                                        : [3, 10, 18].includes(i)
                                                            ? { backgroundColor: PARCHMENT_DEEP, color: MARIGOLD }
                                                            : { color: INK_SOFT }
                                                }
                                            >
                                                {i + 1}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="space-y-2">
                                        {["Instagram Post · 9:00 AM", "YouTube Short · 6:00 PM", "WhatsApp Broadcast"].map((item, i) => (
                                            <div key={i} className="flex items-center gap-2 rounded-[5px] px-3 py-2" style={{ backgroundColor: PARCHMENT_DEEP }}>
                                                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: [SEAL, INK, FOREST][i] }} />
                                                <p className="text-[10px] font-semibold" style={{ color: INK }}>{item}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ─── CTA ─── */}
                <section className="relative overflow-hidden px-6 py-24" style={{ backgroundColor: INK }}>
                    <div className="pointer-events-none absolute inset-0 opacity-20">
                        <div className="absolute left-1/4 top-0 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl" style={{ backgroundColor: MARIGOLD }} />
                        <div className="absolute bottom-0 right-1/4 h-80 w-80 translate-x-1/2 rounded-full blur-3xl" style={{ backgroundColor: SEAL }} />
                    </div>
                    <div className="relative mx-auto max-w-3xl text-center">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                            <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-white/70">Admission Open</span>
                        </div>
                        <h2 className="font-display text-[34px] leading-[1.15] text-white sm:text-[42px]">
                            Your institute deserves a system this reliable.
                        </h2>
                        <p className="mx-auto mt-4 max-w-md text-[15px] text-white/60">
                            Join institutes already running their entire operation on Nexora — one verified system,
                            not a dozen disconnected tools.
                        </p>
                        <div className="mt-10 flex flex-wrap justify-center gap-4">
                            <Link
                                href="/auth/signin"
                                className="inline-flex items-center gap-2 rounded-[4px] px-8 py-4 text-[14px] font-bold shadow-xl transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                style={{ backgroundColor: MARIGOLD, color: INK }}
                            >
                                Get Started Free
                            </Link>
                        </div>
                    </div>
                </section>

                {/* ─── FOOTER ─── */}
                <footer className="border-t px-6 py-8" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT }}>
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                            <div className="grid h-7 w-7 place-items-center rounded-[5px]" style={{ backgroundColor: INK }}>
                                <span className="font-display text-[12px] text-white">N</span>
                            </div>
                            <span className="text-[13px] font-bold" style={{ color: INK }}>Nexora</span>
                            <span className="text-[11px]" style={{ color: INK_SOFT }}>by Sigma Fusion</span>
                        </div>
                        <p className="text-[11px]" style={{ color: INK_SOFT }}>© 2026 Sigma Fusion. All rights reserved.</p>
                    </div>
                </footer>
            </div>
        </div>
    );
}
