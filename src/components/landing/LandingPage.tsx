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
    Youtube,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { APP_LANES, APP_REGISTRY, getAppsByLane, type AppLaneId } from "@/lib/app-registry";
import type { LandingPhotoFile } from "@/components/landing/landing-photos";

const display = Fraunces({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    style: ["normal", "italic"],
    variable: "--font-landing-display",
    display: "swap",
});

// ── The register-ink system ─────────────────────────────────────────────────
// An Indian institute keeps a shelf of registers, each department bound in its
// own colored cloth. The landing page borrows that: one parchment/ink
// foundation, six "register inks" so every module family gets its own look
// while everything stays in the same ledger.
const INK = "#17233F";
const INK_SOFT = "#6E6650";
const PARCHMENT = "#FAF5E9";
const PARCHMENT_DEEP = "#F1E7D2";
const PARCHMENT_LINE = "#E4D6B8";
const CARD = "#FFFCF5";
const MARIGOLD = "#C1861F";
const SEAL = "#A6392C";

type InkName = "marigold" | "seal" | "forest" | "iris" | "peacock" | "plum";

const INKS: Record<InkName, { main: string; soft: string; chalk: string }> = {
    marigold: { main: "#C1861F", soft: "#F6ECD4", chalk: "#E8B54E" },
    seal: { main: "#A6392C", soft: "#F6E3DD", chalk: "#DB8B7B" },
    forest: { main: "#2C5E3F", soft: "#E5EFE4", chalk: "#7FC08F" },
    iris: { main: "#41508F", soft: "#E8EAF5", chalk: "#93A3E4" },
    peacock: { main: "#16606A", soft: "#E0EEEC", chalk: "#6FBFC7" },
    plum: { main: "#6C3D5F", soft: "#F1E5EE", chalk: "#C98FB8" },
};

const LANE_INK: Record<AppLaneId, InkName> = {
    academic: "iris",
    operations: "forest",
    "create-publish": "plum",
};

const TOOLS: { icon: typeof ImageIcon; label: string; desc: string; ink: InkName }[] = [
    { icon: ImageIcon, label: "Media Studio", desc: "AI posters, reels, and banners in institute brand.", ink: "plum" },
    { icon: Presentation, label: "Slides & Content", desc: "Lecture decks built and exported in minutes.", ink: "iris" },
    { icon: GraduationCap, label: "Students Hub", desc: "Admissions, fees, and batches in one register.", ink: "forest" },
    { icon: Brain, label: "Question Extractor", desc: "Turn any PDF into a structured question bank.", ink: "peacock" },
    { icon: BookOpen, label: "Books & Library", desc: "Curriculum books, indexed and searchable.", ink: "iris" },
    { icon: Calendar, label: "Scheduler", desc: "Every post and broadcast planned ahead.", ink: "marigold" },
    { icon: MessageCircle, label: "WhatsApp Desk", desc: "Parent and student threads, kept on record.", ink: "forest" },
    { icon: Youtube, label: "YouTube Studio", desc: "Comments, polls, and uploads from one desk.", ink: "seal" },
    { icon: Instagram, label: "Social Publishing", desc: "One brief, published to every channel.", ink: "plum" },
    { icon: FileText, label: "Documents", desc: "Every upload and export, filed and findable.", ink: "marigold" },
    { icon: ClipboardList, label: "Whiteboard", desc: "Live teaching boards, saved automatically.", ink: "peacock" },
    { icon: Stamp, label: "Watermark Studio", desc: "Stamp your logo onto every PDF and image.", ink: "seal" },
];

const DAY_PLAN: { time: string; ink: InkName; title: string; desc: string; tools: string[] }[] = [
    {
        time: "07:45",
        ink: "forest",
        title: "Attendance goes on the record",
        desc: "Batches marked in Students Hub. WhatsApp Desk sends parents the morning update — automatically.",
        tools: ["Students Hub", "WhatsApp Desk"],
    },
    {
        time: "11:30",
        ink: "iris",
        title: "Classes run on prepared material",
        desc: "Lecture decks from Slides, practice sets extracted from any PDF, live boards saved as they're taught.",
        tools: ["Slides", "Extractor", "Whiteboard"],
    },
    {
        time: "16:00",
        ink: "plum",
        title: "Today's result becomes tomorrow's admission",
        desc: "Media Studio turns a topper's score into a branded poster. Scheduler queues it for every channel.",
        tools: ["Media Studio", "Scheduler"],
    },
    {
        time: "20:15",
        ink: "marigold",
        title: "The day closes, accounted for",
        desc: "Fees reconciled, follow-ups assigned, reports on the admin desk — every action stamped in the register.",
        tools: ["Fees", "Reports", "Tasks"],
    },
];

const REGISTER_ROWS = [
    { roll: "24-071", name: "Rahul Sharma", cls: "XII · Science", mark: "Present", ok: true },
    { roll: "24-088", name: "Priya Gupta", cls: "XI · Commerce", mark: "Fee due", ok: false },
    { roll: "24-014", name: "Amit Singh", cls: "X · Maths", mark: "Present", ok: true },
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

function PhotoFrame({
    src,
    alt,
    available,
    fallback,
    className = "",
    imgStyle,
    eager = false,
}: {
    src: string;
    alt: string;
    available: boolean;
    fallback: React.ReactNode;
    className?: string;
    imgStyle?: React.CSSProperties;
    eager?: boolean;
}) {
    const [photo, setPhoto] = useState<"pending" | "ready" | "missing">(available ? "pending" : "missing");
    const imgRef = useRef<HTMLImageElement>(null);

    // The browser can finish loading the SSR-rendered <img> before React
    // hydrates and attaches onLoad, so re-check on mount.
    useEffect(() => {
        const el = imgRef.current;
        if (el?.complete) {
            setPhoto(el.naturalWidth > 0 ? "ready" : "missing");
        }
    }, []);

    return (
        <div className={`overflow-hidden ${className}`}>
            {photo !== "ready" && <div className="absolute inset-0">{fallback}</div>}
            {photo !== "missing" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    ref={imgRef}
                    src={src}
                    alt={photo === "ready" ? alt : ""}
                    loading={eager ? "eager" : "lazy"}
                    onLoad={() => setPhoto("ready")}
                    onError={() => setPhoto("missing")}
                    className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                    style={{ opacity: photo === "ready" ? 1 : 0, ...imgStyle }}
                />
            )}
        </div>
    );
}

// Crafted hero fallback: the Class XII weekly timetable board, chalked in the
// six register inks — real institute content, not an abstract placeholder.
function TimetableBoard() {
    const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const grid: { label: string; ink: InkName }[][] = [
        [
            { label: "PHY", ink: "iris" }, { label: "CHEM", ink: "plum" }, { label: "MATH", ink: "marigold" },
            { label: "BIO", ink: "forest" }, { label: "ENG", ink: "peacock" }, { label: "TEST", ink: "seal" },
        ],
        [
            { label: "MATH", ink: "marigold" }, { label: "PHY", ink: "iris" }, { label: "CHEM", ink: "plum" },
            { label: "ENG", ink: "peacock" }, { label: "BIO", ink: "forest" }, { label: "TEST", ink: "seal" },
        ],
        [
            { label: "CHEM", ink: "plum" }, { label: "MATH", ink: "marigold" }, { label: "PHY", ink: "iris" },
            { label: "BIO", ink: "forest" }, { label: "LAB", ink: "peacock" }, { label: "DOUBT", ink: "marigold" },
        ],
        [
            { label: "DOUBT", ink: "marigold" }, { label: "BIO", ink: "forest" }, { label: "ENG", ink: "peacock" },
            { label: "MATH", ink: "marigold" }, { label: "PHY", ink: "iris" }, { label: "LAB", ink: "plum" },
        ],
    ];
    return (
        <div className="flex h-full w-full flex-col p-5 sm:p-6" style={{ backgroundColor: INK }}>
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-white/70">Class XII · Weekly Timetable</p>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
            </div>
            <div className="mt-4 grid grid-cols-6 gap-1.5">
                {days.map((d) => (
                    <p key={d} className="text-center font-mono text-[8.5px] tracking-[0.14em] text-white/45">{d}</p>
                ))}
            </div>
            <div className="mt-1.5 grid flex-1 grid-cols-6 grid-rows-4 gap-1.5">
                {grid.flat().map((cell, i) => (
                    <div
                        key={i}
                        className="flex items-center justify-center rounded-[3px] border-l-2 bg-white/[0.06]"
                        style={{ borderColor: INKS[cell.ink].chalk }}
                    >
                        <span className="font-mono text-[8px] font-bold tracking-wide sm:text-[9px]" style={{ color: INKS[cell.ink].chalk }}>
                            {cell.label}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
                <p className="font-mono text-[8.5px] text-white/40">Batch 2026 · Section A</p>
                <p className="font-mono text-[8.5px] text-white/40">Kept by Nexora Scheduler</p>
            </div>
        </div>
    );
}

function RegisterCard() {
    return (
        <div
            className="rounded-[6px] border shadow-[0_30px_60px_-30px_rgba(23,35,63,0.55)]"
            style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}
        >
            <div className="border-b border-dashed px-5 pb-3 pt-4" style={{ borderColor: PARCHMENT_LINE }}>
                <p className="font-mono text-[9px] uppercase tracking-[0.25em]" style={{ color: SEAL }}>Daily Operations Register</p>
                <p className="font-display mt-1 text-[17px]" style={{ color: INK }}>Attendance &amp; Fees</p>
            </div>
            <div className="px-5 py-2">
                {REGISTER_ROWS.map((row) => (
                    <div key={row.roll} className="flex items-center gap-2.5 border-b py-2 last:border-0" style={{ borderColor: "#EDE3CB" }}>
                        <span className="font-mono text-[9.5px]" style={{ color: "#A6997A" }}>{row.roll}</span>
                        <span className="flex-1 truncate text-[12px] font-semibold" style={{ color: INK }}>{row.name}</span>
                        <span
                            className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold"
                            style={row.ok ? { backgroundColor: INKS.forest.soft, color: INKS.forest.main } : { backgroundColor: "#F6E4D6", color: SEAL }}
                        >
                            {row.mark}
                        </span>
                    </div>
                ))}
            </div>
            <div className="flex items-center justify-between px-5 pb-10 pt-1">
                <p className="font-mono text-[8.5px]" style={{ color: "#A6997A" }}>3 of 3 verified</p>
                <p className="font-mono text-[8.5px]" style={{ color: "#A6997A" }}>Synced 6s ago</p>
            </div>
        </div>
    );
}

// Crafted feature fallbacks — each fills its 4:3 frame with flexible layout.
function MediaStudioScene() {
    return (
        <div className="flex h-full w-full flex-col" style={{ backgroundColor: CARD }}>
            <div className="flex items-center gap-2 px-4 py-2.5" style={{ backgroundColor: INK }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SEAL }} />
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: INKS.forest.chalk }} />
                <span className="ml-2 font-mono text-[9.5px] text-white/60">Media Studio · AI Generation</span>
            </div>
            <div className="grid flex-1 grid-cols-[1fr_2.2fr]">
                <div className="space-y-2 border-r p-3" style={{ borderColor: PARCHMENT_LINE }}>
                    {["Topper poster", "Banner set", "Reel draft"].map((t, i) => (
                        <div key={t} className="rounded-[4px] p-2" style={i === 0 ? { backgroundColor: PARCHMENT_DEEP, border: `1px solid ${MARIGOLD}` } : { backgroundColor: PARCHMENT_DEEP }}>
                            <div className="h-1.5 w-14 rounded-full" style={{ backgroundColor: i === 0 ? MARIGOLD : PARCHMENT_LINE }} />
                            <p className="mt-1 text-[8.5px]" style={{ color: INK_SOFT }}>{t}</p>
                        </div>
                    ))}
                </div>
                <div className="flex flex-col p-3.5">
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[6px]" style={{ backgroundColor: INK }}>
                        <div className="h-7 w-28 rounded-[4px] bg-white/10" />
                        <div className="h-2 w-24 rounded-full bg-white/40" />
                        <div className="h-2 w-20 rounded-full bg-white/25" />
                        <div className="mt-1 rounded-full px-4 py-1" style={{ backgroundColor: MARIGOLD }}>
                            <div className="h-1.5 w-14 rounded-full bg-white/80" />
                        </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <div className="h-5 w-5 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                        <div className="h-1.5 w-24 rounded-full" style={{ backgroundColor: PARCHMENT_LINE }} />
                        <div className="ml-auto h-5 w-14 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                    </div>
                </div>
            </div>
        </div>
    );
}

function StudentsScene() {
    const students = [
        { name: "Rahul Sharma", cls: "Class 12 · Science", fee: "₹45,000", ink: "iris" as InkName },
        { name: "Priya Gupta", cls: "Class 11 · Commerce", fee: "₹38,000", ink: "marigold" as InkName },
        { name: "Amit Singh", cls: "Class 10 · Maths", fee: "₹32,000", ink: "forest" as InkName },
        { name: "Neha Verma", cls: "Class 12 · Arts", fee: "₹28,000", ink: "plum" as InkName },
    ];
    return (
        <div className="flex h-full w-full flex-col" style={{ backgroundColor: CARD }}>
            <div className="flex items-center justify-between border-b px-4 py-2.5" style={{ borderColor: PARCHMENT_LINE }}>
                <span className="text-[10.5px] font-bold" style={{ color: INK }}>Students Hub</span>
                <div className="flex gap-1.5">
                    <div className="h-5 w-14 rounded-full" style={{ backgroundColor: INKS.forest.soft }} />
                    <div className="h-5 w-10 rounded-full" style={{ backgroundColor: PARCHMENT_DEEP }} />
                </div>
            </div>
            <div className="flex flex-1 flex-col justify-evenly gap-1.5 p-3.5">
                {students.map((s) => (
                    <div key={s.name} className="flex items-center gap-3 rounded-[5px] border px-2.5 py-2" style={{ borderColor: "#EDE3CB" }}>
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: INKS[s.ink].main }}>
                            {s.name[0]}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[10.5px] font-bold" style={{ color: INK }}>{s.name}</p>
                            <p className="text-[8.5px]" style={{ color: INK_SOFT }}>{s.cls}</p>
                        </div>
                        <span className="font-mono text-[9.5px] font-bold" style={{ color: INKS.forest.main }}>{s.fee}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function PublishScene() {
    return (
        <div className="flex h-full w-full flex-col" style={{ backgroundColor: CARD }}>
            <div className="border-b px-4 py-2.5" style={{ borderColor: PARCHMENT_LINE }}>
                <span className="text-[10.5px] font-bold" style={{ color: INK }}>Content Calendar · March</span>
            </div>
            <div className="flex flex-1 flex-col justify-between p-3.5">
                <div className="grid grid-cols-7 gap-1">
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                        <div key={i} className="text-center text-[8px] font-bold" style={{ color: INK_SOFT }}>{d}</div>
                    ))}
                    {Array.from({ length: 21 }).map((_, i) => (
                        <div
                            key={i}
                            className="flex h-6 items-center justify-center rounded-[3px] text-[8px] font-semibold"
                            style={
                                [2, 5, 9, 14, 17].includes(i)
                                    ? { backgroundColor: SEAL, color: "#fff" }
                                    : [3, 10, 18].includes(i)
                                        ? { backgroundColor: INKS.peacock.soft, color: INKS.peacock.main }
                                        : { color: INK_SOFT }
                            }
                        >
                            {i + 1}
                        </div>
                    ))}
                </div>
                <div className="mt-3 space-y-1.5">
                    {[
                        { label: "Instagram Post · 9:00 AM", ink: "plum" as InkName },
                        { label: "YouTube Short · 6:00 PM", ink: "seal" as InkName },
                        { label: "WhatsApp Broadcast · 7:30 PM", ink: "forest" as InkName },
                    ].map((item) => (
                        <div key={item.label} className="flex items-center gap-2 rounded-[5px] px-3 py-1.5" style={{ backgroundColor: PARCHMENT_DEEP }}>
                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: INKS[item.ink].main }} />
                            <p className="text-[9.5px] font-semibold" style={{ color: INK }}>{item.label}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function IndexCard({ tool, index }: { tool: (typeof TOOLS)[number]; index: number }) {
    const Icon = tool.icon;
    const ink = INKS[tool.ink];
    return (
        <div
            className="group relative overflow-hidden rounded-[5px] border p-4 transition duration-300 hover:-translate-y-1"
            style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, boxShadow: "0 10px 26px -22px rgba(23,35,63,0.5)" }}
        >
            <span className="absolute left-0 top-0 h-full w-[3px]" style={{ backgroundColor: ink.main }} />
            <div className="flex items-start justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-[4px]" style={{ backgroundColor: ink.soft, color: ink.main }}>
                    <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px]" style={{ color: "#B7A97F" }}>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <p className="font-display mt-3 text-[16px]" style={{ color: INK }}>{tool.label}</p>
            <p className="mt-1 text-[12px] leading-snug" style={{ color: INK_SOFT }}>{tool.desc}</p>
        </div>
    );
}

export function LandingPage({ availablePhotos = [] }: { availablePhotos?: string[] }) {
    const [scrolled, setScrolled] = useState(false);
    const liveCount = APP_REGISTRY.filter((app) => app.status !== "planned").length;
    const hasPhoto = (file: LandingPhotoFile) => availablePhotos.includes(file);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 40);
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const STATS = [
        { value: `${APP_REGISTRY.length}+`, label: "Apps in the suite" },
        { value: `${liveCount}`, label: "Live today" },
        { value: `${APP_LANES.length}`, label: "Desks covered" },
        { value: "1", label: "Login for everything" },
    ];

    return (
        <div className={display.variable}>
            <style>{`
                .font-display { font-family: var(--font-landing-display), Georgia, serif; }
                @keyframes slideUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes settleIn {
                    from { opacity: 0; transform: rotate(-2deg) translateY(22px) scale(0.98); }
                    to { opacity: 1; transform: rotate(-2deg) translateY(0) scale(1); }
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
                        <div className="hidden items-center gap-7 md:flex">
                            {[
                                { href: "#tools", label: "Tools" },
                                { href: "#day", label: "A school day" },
                                { href: "#catalog", label: "Catalog" },
                            ].map((item) => (
                                <a
                                    key={item.href}
                                    href={item.href}
                                    className="font-mono text-[10.5px] uppercase tracking-[0.18em] transition hover:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                                    style={{ color: INK_SOFT }}
                                >
                                    {item.label}
                                </a>
                            ))}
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
                <section className="relative overflow-hidden px-6 pb-24 pt-32 sm:pt-40">
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.35]"
                        style={{
                            backgroundImage: `linear-gradient(${PARCHMENT_LINE} 1px, transparent 1px)`,
                            backgroundSize: "100% 42px",
                            maskImage: "linear-gradient(to bottom, black, transparent 85%)",
                        }}
                    />

                    <div className="relative mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1.05fr_0.95fr]">
                        <div className="text-center lg:text-left">
                            <div
                                className="animate-slide-up inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5"
                                style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, opacity: 0, animationDelay: "0.05s" }}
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
                                Nexora is the operating desk for Indian institutes — admissions, attendance,
                                fees, teaching content, and every parent conversation, verified in one place
                                under one login.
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

                        <div className="animate-slide-up relative mx-auto mb-12 w-full max-w-[420px] lg:mb-6" style={{ opacity: 0, animationDelay: "0.55s" }}>
                            <PhotoFrame
                                src="/landing/hero-classroom.webp"
                                alt="A teacher explaining at the whiteboard in a coaching institute classroom"
                                available={hasPhoto("hero-classroom.webp")}
                                eager
                                className="relative aspect-[4/5] rotate-[1.25deg] rounded-[10px] border shadow-[0_40px_90px_-40px_rgba(23,35,63,0.5)]"
                                imgStyle={{ borderRadius: 10 }}

                                fallback={<TimetableBoard />}
                            />
                            <div
                                className="absolute -bottom-10 -left-2 w-[260px] sm:-left-8 sm:w-[280px]"
                                style={{ animation: "settleIn 0.9s cubic-bezier(.2,.8,.2,1) 0.4s both" }}
                            >
                                <RegisterCard />
                                <div
                                    className="absolute -bottom-7 -right-7 h-20 w-20 sm:h-24 sm:w-24"
                                    style={{
                                        color: SEAL,
                                        animation: "stampImpact 0.8s cubic-bezier(.34,1.56,.64,1) 1.15s both",
                                        filter: "drop-shadow(0 12px 20px rgba(166,57,44,0.35))",
                                    }}
                                >
                                    <VerifiedStamp className="h-full w-full" />
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ─── STATS ─── */}
                <section className="relative border-y py-9" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-5xl px-6">
                        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                            {STATS.map((stat) => (
                                <div key={stat.label} className="text-center">
                                    <p className="font-display text-[32px] sm:text-[38px]" style={{ color: INK }}>{stat.value}</p>
                                    <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.16em]" style={{ color: INK_SOFT }}>{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── TOOLKIT (spotlight) ─── */}
                <section id="tools" className="relative scroll-mt-20 px-6 py-24">
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-12 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: MARIGOLD }}>Field-Tested Modules</p>
                            <h2 className="font-display mt-3 text-[32px] sm:text-[38px]" style={{ color: INK }}>
                                Everything your front desk, faculty, and marketing team touch daily.
                            </h2>
                            <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                Each department writes in its own ink — academics in iris, operations in green,
                                media in plum — but every entry lands in the same register.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                            {TOOLS.map((tool, i) => (
                                <IndexCard key={tool.label} tool={tool} index={i} />
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── A DAY ON NEXORA ─── */}
                <section id="day" className="relative scroll-mt-20 border-y px-6 py-24" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-12 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: INKS.forest.main }}>One School Day</p>
                            <h2 className="font-display mt-3 text-[32px] sm:text-[38px]" style={{ color: INK }}>
                                From the 7:45 bell to the last fee entry.
                            </h2>
                            <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                A working day at an institute, as Nexora keeps it — every hour handled by the
                                right tool, every action left on the record.
                            </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            {DAY_PLAN.map((slot) => {
                                const ink = INKS[slot.ink];
                                return (
                                    <div
                                        key={slot.time}
                                        className="relative overflow-hidden rounded-[6px] border p-5 transition duration-300 hover:-translate-y-1"
                                        style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, boxShadow: "0 12px 30px -24px rgba(23,35,63,0.5)" }}
                                    >
                                        <span className="absolute left-0 top-0 h-full w-[3px]" style={{ backgroundColor: ink.main }} />
                                        <p className="font-mono text-[13px] font-bold tracking-wide" style={{ color: ink.main }}>{slot.time}</p>
                                        <p className="font-display mt-2 text-[18px] leading-snug" style={{ color: INK }}>{slot.title}</p>
                                        <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: INK_SOFT }}>{slot.desc}</p>
                                        <div className="mt-4 flex flex-wrap gap-1.5">
                                            {slot.tools.map((tool) => (
                                                <span key={tool} className="rounded-full px-2.5 py-1 text-[10px] font-bold" style={{ backgroundColor: ink.soft, color: ink.main }}>
                                                    {tool}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* ─── FEATURE SHOWCASE ─── */}
                <section className="relative px-6 py-24">
                    <div className="mx-auto max-w-6xl space-y-24">
                        {/* Row 1: Media Studio */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5" style={{ backgroundColor: INKS.plum.soft }}>
                                    <ImageIcon className="h-3.5 w-3.5" style={{ color: INKS.plum.main }} />
                                    <span className="text-[11px] font-bold" style={{ color: INKS.plum.main }}>Media Studio</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    One brief. A month of branded creatives.
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Type what you need — &ldquo;topper poster for Priya, 96.4%&rdquo; — and Media
                                    Studio designs it in your institute&apos;s logo, colors, and language.
                                    Posters, reels, and banners, social-ready in minutes.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Text to Image", "Text to Video", "Brand Grounding", "Social Ready"].map((tag) => (
                                        <span key={tag} className="rounded-full border px-3 py-1.5 text-[11px] font-semibold" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP, color: INK }}>{tag}</span>
                                    ))}
                                </div>
                            </div>
                            <PhotoFrame
                                src="/landing/feature-media.webp"
                                alt="A designer building an institute poster at a warm studio desk"
                                available={hasPhoto("feature-media.webp")}
                                className="relative aspect-[4/3] rounded-[8px] border shadow-[0_30px_70px_-30px_rgba(23,35,63,0.35)]"
                                fallback={<MediaStudioScene />}
                            />
                        </div>

                        {/* Row 2: Students Hub */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <PhotoFrame
                                src="/landing/feature-students.webp"
                                alt="An institute front desk welcoming a parent and student during admission"
                                available={hasPhoto("feature-students.webp")}
                                className="relative order-2 aspect-[4/3] rounded-[8px] border shadow-[0_30px_70px_-30px_rgba(23,35,63,0.35)] lg:order-1"
                                fallback={<StudentsScene />}
                            />
                            <div className="order-1 lg:order-2">
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5" style={{ backgroundColor: INKS.forest.soft }}>
                                    <GraduationCap className="h-3.5 w-3.5" style={{ color: INKS.forest.main }} />
                                    <span className="text-[11px] font-bold" style={{ color: INKS.forest.main }}>Students Hub</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    Admissions to alumni, one dependable register.
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Every student&apos;s admission, batch, fees, attendance, and ID card lives on
                                    one page — so the front desk answers a parent&apos;s question in seconds, not
                                    after digging through three files.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Admissions", "Fee Tracking", "Batch Groups", "ID Cards", "Attendance"].map((tag) => (
                                        <span key={tag} className="rounded-full border px-3 py-1.5 text-[11px] font-semibold" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP, color: INK }}>{tag}</span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Publish everywhere */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5" style={{ backgroundColor: INKS.peacock.soft }}>
                                    <Instagram className="h-3.5 w-3.5" style={{ color: INKS.peacock.main }} />
                                    <span className="text-[11px] font-bold" style={{ color: INKS.peacock.main }}>Social &amp; Content</span>
                                </div>
                                <h3 className="font-display text-[28px] sm:text-[32px]" style={{ color: INK }}>
                                    Record once. Publish to every channel.
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    YouTube, Instagram, Facebook, X, WhatsApp, Telegram — schedule and publish
                                    from a single desk, with every parent conversation kept on record.
                                </p>
                                <div className="mt-6 flex items-center gap-3">
                                    {[
                                        { Icon: Instagram, ink: INKS.plum.main },
                                        { Icon: Youtube, ink: SEAL },
                                        { Icon: MessageCircle, ink: INKS.forest.main },
                                        { Icon: Send, ink: INKS.peacock.main },
                                        { Icon: Bot, ink: INKS.iris.main },
                                    ].map(({ Icon, ink }, i) => (
                                        <div key={i} className="flex h-10 w-10 items-center justify-center rounded-[6px] text-white shadow-sm transition hover:-translate-y-0.5" style={{ backgroundColor: ink }}>
                                            <Icon className="h-5 w-5" />
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <PhotoFrame
                                src="/landing/feature-publish.webp"
                                alt="A teacher recording a lesson on a phone rig in a small studio corner"
                                available={hasPhoto("feature-publish.webp")}
                                className="relative aspect-[4/3] rounded-[8px] border shadow-[0_30px_70px_-30px_rgba(23,35,63,0.35)]"
                                fallback={<PublishScene />}
                            />
                        </div>
                    </div>
                </section>

                {/* ─── FULL CATALOG ─── */}
                <section id="catalog" className="relative scroll-mt-20 border-t px-6 py-24" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-14 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.24em]" style={{ color: SEAL }}>The Complete Register</p>
                            <h2 className="font-display mt-3 text-[32px] sm:text-[38px]" style={{ color: INK }}>
                                {APP_REGISTRY.length}+ apps. Every desk, accounted for.
                            </h2>
                            <p className="mt-4 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                Academic work, daily operations, and publishing — one platform, one login,
                                everything included from day one.
                            </p>
                        </div>

                        <div className="space-y-12">
                            {APP_LANES.map((lane) => {
                                const ink = INKS[LANE_INK[lane.id]];
                                return (
                                    <div key={lane.id}>
                                        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: PARCHMENT_LINE }}>
                                            <div className="flex items-stretch gap-3">
                                                <span className="w-[4px] shrink-0 rounded-full" style={{ backgroundColor: ink.main }} />
                                                <div>
                                                    <h3 className="font-display text-[19px]" style={{ color: INK }}>{lane.label}</h3>
                                                    <p className="mt-1 text-[13px]" style={{ color: INK_SOFT }}>{lane.description}</p>
                                                </div>
                                            </div>
                                            <span className="rounded-full px-3 py-1 font-mono text-[11px] font-bold" style={{ backgroundColor: ink.soft, color: ink.main }}>
                                                {getAppsByLane(lane.id).length} apps
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                            {getAppsByLane(lane.id).map((app) => (
                                                <div
                                                    key={app.id}
                                                    className="flex items-start gap-3 rounded-[5px] border p-4 transition hover:-translate-y-0.5"
                                                    style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, boxShadow: "0 8px 22px -18px rgba(23,35,63,0.45)" }}
                                                >
                                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[4px]" style={{ backgroundColor: ink.soft, color: ink.main }}>
                                                        <AppIcon appId={app.id} className="h-4 w-4" />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="truncate text-[13px] font-bold" style={{ color: INK }}>{app.name}</p>
                                                            {app.status === "planned" ? (
                                                                <Clock3 className="h-3 w-3 shrink-0" style={{ color: INK_SOFT }} aria-label="Coming soon" />
                                                            ) : (
                                                                <Check className="h-3 w-3 shrink-0" style={{ color: INKS.forest.main }} aria-label="Live" />
                                                            )}
                                                        </div>
                                                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed" style={{ color: INK_SOFT }}>{app.description}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* ─── CTA ─── */}
                <section className="relative overflow-hidden px-6 py-28" style={{ backgroundColor: INK }}>
                    <PhotoFrame
                        src="/landing/cta-evening.webp"
                        alt=""
                        available={hasPhoto("cta-evening.webp")}
                        className="absolute inset-0"
                        imgStyle={{ opacity: 0.28 }}
                        fallback={
                            <div className="pointer-events-none absolute inset-0 opacity-20">
                                <div className="absolute left-1/4 top-0 h-80 w-80 -translate-x-1/2 rounded-full blur-3xl" style={{ backgroundColor: MARIGOLD }} />
                                <div className="absolute bottom-0 right-1/4 h-80 w-80 translate-x-1/2 rounded-full blur-3xl" style={{ backgroundColor: SEAL }} />
                            </div>
                        }
                    />
                    <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(23,35,63,0.55), rgba(23,35,63,0.85))" }} />
                    <div className="relative mx-auto max-w-3xl text-center">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                            <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-white/70">Admission Open</span>
                        </div>
                        <h2 className="font-display text-[34px] leading-[1.15] text-white sm:text-[42px]">
                            Your institute deserves a system this reliable.
                        </h2>
                        <p className="mx-auto mt-4 max-w-md text-[15px] text-white/60">
                            Join institutes already running their entire operation on Nexora — one verified
                            system, not a dozen disconnected tools.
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
                <footer className="border-t px-6 pb-8 pt-14" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT }}>
                    <div className="mx-auto max-w-7xl">
                        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <div className="grid h-8 w-8 place-items-center rounded-[5px]" style={{ backgroundColor: INK }}>
                                        <span className="font-display text-[13px] text-white">N</span>
                                    </div>
                                    <span className="text-[14px] font-bold" style={{ color: INK }}>Nexora</span>
                                    <span className="text-[11px]" style={{ color: INK_SOFT }}>by Sigma Fusion</span>
                                </div>
                                <p className="mt-4 max-w-xs text-[12.5px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    The operating desk for Indian coaching institutes and schools — every
                                    record verified, every desk covered.
                                </p>
                            </div>
                            <div>
                                <p className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: SEAL }}>Product</p>
                                <ul className="mt-3 space-y-2">
                                    {[
                                        { href: "#tools", label: "Field-tested modules" },
                                        { href: "#day", label: "One school day on Nexora" },
                                        { href: "#catalog", label: `Full catalog · ${APP_REGISTRY.length}+ apps` },
                                    ].map((item) => (
                                        <li key={item.href}>
                                            <a href={item.href} className="text-[13px] font-semibold transition hover:opacity-70" style={{ color: INK }}>
                                                {item.label}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div>
                                <p className="font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: SEAL }}>Access</p>
                                <ul className="mt-3 space-y-2">
                                    <li>
                                        <Link href="/auth/signin" className="text-[13px] font-semibold transition hover:opacity-70" style={{ color: INK }}>
                                            Sign in to your institute
                                        </Link>
                                    </li>
                                    <li>
                                        <Link href="/auth/signin" className="text-[13px] font-semibold transition hover:opacity-70" style={{ color: INK }}>
                                            Get started free
                                        </Link>
                                    </li>
                                </ul>
                            </div>
                        </div>
                        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t pt-6" style={{ borderColor: PARCHMENT_LINE }}>
                            <p className="text-[11px]" style={{ color: INK_SOFT }}>© 2026 Sigma Fusion. All rights reserved.</p>
                            <p className="font-mono text-[10px] uppercase tracking-[0.18em]" style={{ color: INK_SOFT }}>Made for Indian institutes</p>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
