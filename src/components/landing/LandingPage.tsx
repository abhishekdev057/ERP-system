"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
    BookOpen,
    Bot,
    Brain,
    Calendar,
    Check,
    Clapperboard,
    ClipboardList,
    Clock3,
    FileText,
    GraduationCap,
    ImageIcon,
    Instagram,
    LayoutDashboard,
    MessageCircle,
    Presentation,
    Send,
    Sparkles,
    Users,
    Youtube,
    Zap,
} from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { APP_LANES, APP_REGISTRY, getAppsByLane } from "@/lib/app-registry";

const TOOLS = [
    {
        icon: ImageIcon,
        label: "Media Studio",
        desc: "AI image & video generation",
        color: "from-sky-500 to-blue-600",
        bg: "bg-sky-50",
        ring: "ring-sky-200",
        text: "text-sky-700",
        mockup: "media",
    },
    {
        icon: Presentation,
        label: "Slides & Content",
        desc: "AI-powered presentations",
        color: "from-violet-500 to-purple-600",
        bg: "bg-violet-50",
        ring: "ring-violet-200",
        text: "text-violet-700",
        mockup: "slides",
    },
    {
        icon: GraduationCap,
        label: "Students Hub",
        desc: "Complete student management",
        color: "from-emerald-500 to-teal-600",
        bg: "bg-emerald-50",
        ring: "ring-emerald-200",
        text: "text-emerald-700",
        mockup: "students",
    },
    {
        icon: Brain,
        label: "Question Extractor",
        desc: "AI-extracted question banks",
        color: "from-amber-500 to-orange-600",
        bg: "bg-amber-50",
        ring: "ring-amber-200",
        text: "text-amber-700",
        mockup: "questions",
    },
    {
        icon: BookOpen,
        label: "Books & Library",
        desc: "Digital book management",
        color: "from-rose-500 to-pink-600",
        bg: "bg-rose-50",
        ring: "ring-rose-200",
        text: "text-rose-700",
        mockup: "books",
    },
    {
        icon: Calendar,
        label: "Scheduler",
        desc: "Media & content calendar",
        color: "from-indigo-500 to-blue-600",
        bg: "bg-indigo-50",
        ring: "ring-indigo-200",
        text: "text-indigo-700",
        mockup: "scheduler",
    },
    {
        icon: MessageCircle,
        label: "WhatsApp CRM",
        desc: "Broadcast & engage",
        color: "from-green-500 to-emerald-600",
        bg: "bg-green-50",
        ring: "ring-green-200",
        text: "text-green-700",
        mockup: "whatsapp",
    },
    {
        icon: Youtube,
        label: "YouTube Studio",
        desc: "Comments, polls & analytics",
        color: "from-red-500 to-rose-600",
        bg: "bg-red-50",
        ring: "ring-red-200",
        text: "text-red-700",
        mockup: "youtube",
    },
    {
        icon: Instagram,
        label: "Social Publishing",
        desc: "Multi-platform posting",
        color: "from-fuchsia-500 to-pink-600",
        bg: "bg-fuchsia-50",
        ring: "ring-fuchsia-200",
        text: "text-fuchsia-700",
        mockup: "social",
    },
    {
        icon: FileText,
        label: "Documents",
        desc: "Smart document library",
        color: "from-cyan-500 to-sky-600",
        bg: "bg-cyan-50",
        ring: "ring-cyan-200",
        text: "text-cyan-700",
        mockup: "docs",
    },
    {
        icon: ClipboardList,
        label: "Whiteboard",
        desc: "Visual collaboration boards",
        color: "from-teal-500 to-cyan-600",
        bg: "bg-teal-50",
        ring: "ring-teal-200",
        text: "text-teal-700",
        mockup: "whiteboard",
    },
    {
        icon: Send,
        label: "Telegram",
        desc: "Channels & broadcast",
        color: "from-blue-400 to-sky-600",
        bg: "bg-blue-50",
        ring: "ring-blue-200",
        text: "text-blue-700",
        mockup: "telegram",
    },
];

const STATS = [
    { value: `${APP_REGISTRY.length}+`, label: "Apps In The Suite" },
    { value: `${APP_LANES.length}`, label: "Roles Covered" },
    { value: "AI", label: "Powered Generation" },
    { value: "1", label: "Login For Everything" },
];

function FloatingCard({ tool, delay, className }: { tool: typeof TOOLS[0]; delay: number; className?: string }) {
    const Icon = tool.icon;
    return (
        <div
            className={`group relative overflow-hidden rounded-[22px] border border-white/60 bg-white/80 shadow-[0_8px_32px_-8px_rgba(15,23,42,0.18)] backdrop-blur-sm transition-all duration-700 hover:scale-[1.04] hover:shadow-[0_20px_60px_-16px_rgba(15,23,42,0.28)] ${className}`}
            style={{ animationDelay: `${delay}ms` }}
        >
            <div className={`absolute inset-0 bg-gradient-to-br ${tool.color} opacity-0 transition-opacity duration-500 group-hover:opacity-5`} />
            <div className="p-4">
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.color} shadow-sm`}>
                    <Icon className="h-5 w-5 text-white" />
                </div>
                <p className="text-[13px] font-bold text-slate-900">{tool.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{tool.desc}</p>
            </div>
            {/* Mini mockup visualization */}
            <div className={`mx-3 mb-3 h-16 overflow-hidden rounded-xl ${tool.bg} ${tool.ring} ring-1`}>
                <MockupViz type={tool.mockup} color={tool.color} textColor={tool.text} />
            </div>
        </div>
    );
}

function MockupViz({ type, color, textColor }: { type: string; color: string; textColor: string }) {
    return (
        <div className="flex h-full flex-col items-start justify-start gap-1 overflow-hidden p-2">
            {type === "media" && (
                <>
                    <div className={`h-2 w-3/4 rounded-full bg-gradient-to-r ${color} opacity-80`} />
                    <div className="flex gap-1">
                        <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${color} opacity-70`} />
                        <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${color} opacity-40`} />
                        <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${color} opacity-20`} />
                    </div>
                </>
            )}
            {type === "slides" && (
                <>
                    <div className={`h-2 w-1/2 rounded-full bg-gradient-to-r ${color} opacity-70`} />
                    <div className={`h-8 w-full rounded-lg bg-gradient-to-br ${color} opacity-30`} />
                    <div className="flex gap-1">
                        {[1, 2, 3, 4].map((i) => <div key={i} className={`h-1 rounded-full bg-gradient-to-r ${color} opacity-50`} style={{ width: `${12 + i * 6}px` }} />)}
                    </div>
                </>
            )}
            {type === "students" && (
                <>
                    {[0.9, 0.6, 0.75].map((op, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                            <div className={`h-4 w-4 rounded-full bg-gradient-to-br ${color}`} style={{ opacity: op }} />
                            <div className={`h-1.5 rounded-full bg-gradient-to-r ${color} opacity-40`} style={{ width: `${30 + i * 12}px` }} />
                        </div>
                    ))}
                </>
            )}
            {(type === "questions" || type === "docs" || type === "whiteboard") && (
                <div className="space-y-1">
                    {[0.8, 0.5, 0.65, 0.4].map((op, i) => (
                        <div key={i} className={`h-1.5 rounded-full bg-gradient-to-r ${color}`} style={{ opacity: op, width: `${40 + i * 10}px` }} />
                    ))}
                </div>
            )}
            {(type === "books" || type === "scheduler") && (
                <div className="flex gap-1 pt-1">
                    {[0.9, 0.5, 0.7, 0.4, 0.6].map((op, i) => (
                        <div key={i} className={`h-10 w-3 rounded-md bg-gradient-to-b ${color}`} style={{ opacity: op }} />
                    ))}
                </div>
            )}
            {(type === "whatsapp" || type === "telegram" || type === "social" || type === "youtube") && (
                <>
                    <div className={`ml-auto h-4 w-20 rounded-full bg-gradient-to-r ${color} opacity-70`} />
                    <div className={`h-4 w-16 rounded-full bg-gradient-to-r from-slate-200 to-slate-300 opacity-80`} />
                    <div className={`ml-auto h-4 w-14 rounded-full bg-gradient-to-r ${color} opacity-50`} />
                </>
            )}
        </div>
    );
}

function HeroVisual() {
    return (
        <div className="relative mx-auto mt-16 h-[420px] w-full max-w-3xl">
            {/* Central glow */}
            <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="absolute left-1/3 top-1/4 h-48 w-48 rounded-full bg-violet-400/15 blur-3xl" />
            <div className="absolute right-1/4 bottom-1/4 h-40 w-40 rounded-full bg-emerald-400/15 blur-3xl" />

            {/* Center: main workspace mockup */}
            <div className="absolute left-1/2 top-1/2 w-72 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[28px] border border-white/80 bg-white/90 shadow-[0_32px_80px_-20px_rgba(15,23,42,0.32)] backdrop-blur-md"
                style={{ animation: "float 6s ease-in-out infinite" }}>
                {/* Header strip */}
                <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-900 to-slate-800 px-4 py-3">
                    <div className="flex gap-1.5">
                        <div className="h-2.5 w-2.5 rounded-full bg-red-400" />
                        <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                        <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </div>
                    <div className="mx-auto flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                        <Sparkles className="h-3 w-3 text-sky-400" />
                        <span className="text-[10px] font-semibold text-white/80">Nexora AI Studio</span>
                    </div>
                </div>
                {/* Sidebar + content */}
                <div className="flex h-48 gap-0">
                    <div className="w-16 border-r border-slate-100 bg-slate-50 py-3">
                        {[LayoutDashboard, GraduationCap, ImageIcon, Presentation, BookOpen].map((Icon, i) => (
                            <div key={i} className={`mx-auto mb-2.5 flex h-8 w-8 items-center justify-center rounded-xl ${i === 2 ? "bg-sky-100 text-sky-600" : "text-slate-400"}`}>
                                <Icon className="h-4 w-4" />
                            </div>
                        ))}
                    </div>
                    <div className="flex-1 p-3">
                        <div className="mb-2 h-2 w-24 rounded-full bg-slate-200" />
                        <div className="grid grid-cols-2 gap-2">
                            {["Media Studio", "Slides", "Students", "WhatsApp"].map((name, i) => (
                                <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-2">
                                    <div className={`mb-1 h-1.5 w-12 rounded-full bg-gradient-to-r ${["from-sky-400 to-blue-500", "from-violet-400 to-purple-500", "from-emerald-400 to-teal-500", "from-green-400 to-emerald-500"][i]}`} />
                                    <p className="text-[9px] font-semibold text-slate-700">{name}</p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3 py-2">
                            <p className="text-[9px] font-bold text-white">AI Ready · Institute context loaded</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Left floating card: Generated image */}
            <div className="absolute left-0 top-16 w-40 overflow-hidden rounded-[20px] border border-white/80 bg-white/90 p-3 shadow-[0_16px_48px_-12px_rgba(15,23,42,0.24)] backdrop-blur-sm"
                style={{ animation: "float 7s ease-in-out infinite", animationDelay: "1s" }}>
                <div className="h-20 w-full overflow-hidden rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-violet-500">
                    <div className="flex h-full flex-col items-center justify-center gap-1">
                        <div className="h-8 w-20 rounded-lg bg-white/30" />
                        <div className="h-1.5 w-16 rounded-full bg-white/60" />
                        <div className="h-1.5 w-12 rounded-full bg-white/40" />
                    </div>
                </div>
                <div className="mt-2 flex items-center gap-1">
                    <div className="h-1.5 w-4 rounded-full bg-sky-400" />
                    <p className="text-[9px] font-semibold text-slate-600">AI Generated · 2s</p>
                </div>
            </div>

            {/* Right floating card: Student data */}
            <div className="absolute right-0 top-12 w-44 overflow-hidden rounded-[20px] border border-white/80 bg-white/90 p-3 shadow-[0_16px_48px_-12px_rgba(15,23,42,0.24)] backdrop-blur-sm"
                style={{ animation: "float 8s ease-in-out infinite", animationDelay: "2s" }}>
                <div className="mb-2 flex items-center gap-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                        <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-800">Students Hub</p>
                </div>
                {[["Rahul Sharma", "Class 12"], ["Priya Gupta", "Class 11"], ["Amit Singh", "Class 10"]].map(([name, cls], i) => (
                    <div key={i} className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                            <div className={`h-4 w-4 rounded-full bg-gradient-to-br ${["from-emerald-400 to-teal-500", "from-violet-400 to-purple-500", "from-amber-400 to-orange-500"][i]}`} />
                            <p className="text-[9px] font-semibold text-slate-700">{name}</p>
                        </div>
                        <p className="text-[8px] text-slate-400">{cls}</p>
                    </div>
                ))}
            </div>

            {/* Bottom left: slides */}
            <div className="absolute bottom-8 left-8 w-36 overflow-hidden rounded-[18px] border border-white/80 bg-white/90 p-2.5 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.22)] backdrop-blur-sm"
                style={{ animation: "float 9s ease-in-out infinite", animationDelay: "0.5s" }}>
                <p className="mb-1.5 text-[9px] font-bold text-violet-700">Slides · AI</p>
                <div className="h-16 w-full overflow-hidden rounded-lg bg-gradient-to-br from-violet-900 to-indigo-900">
                    <div className="flex h-full flex-col items-center justify-center gap-1 px-2">
                        <div className="h-1.5 w-20 rounded-full bg-amber-400/80" />
                        <div className="h-1 w-16 rounded-full bg-white/60" />
                        <div className="h-1 w-12 rounded-full bg-white/40" />
                    </div>
                </div>
            </div>

            {/* Bottom right: social */}
            <div className="absolute bottom-4 right-4 w-36 overflow-hidden rounded-[18px] border border-white/80 bg-white/90 p-2.5 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.22)] backdrop-blur-sm"
                style={{ animation: "float 7.5s ease-in-out infinite", animationDelay: "3s" }}>
                <p className="mb-1.5 text-[9px] font-bold text-fuchsia-700">Social · Published</p>
                <div className="flex gap-1.5">
                    {[{ Icon: Instagram, c: "bg-pink-500" }, { Icon: Youtube, c: "bg-red-500" }, { Icon: MessageCircle, c: "bg-green-500" }, { Icon: Send, c: "bg-sky-500" }].map(({ Icon, c }, i) => (
                        <div key={i} className={`flex h-7 w-7 items-center justify-center rounded-xl ${c}`}>
                            <Icon className="h-3.5 w-3.5 text-white" />
                        </div>
                    ))}
                </div>
                <div className="mt-2 flex items-center gap-1">
                    <div className="h-1 w-full rounded-full bg-slate-100">
                        <div className="h-1 w-3/4 rounded-full bg-gradient-to-r from-fuchsia-500 to-pink-500" />
                    </div>
                </div>
            </div>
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
        <>
            <style>{`
                @keyframes float {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-12px); }
                }
                @keyframes gradientShift {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                @keyframes slideUp {
                    from { opacity: 0; transform: translateY(24px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .animate-slide-up { animation: slideUp 0.7s ease forwards; }
                .animate-fade-in { animation: fadeIn 0.6s ease forwards; }
                .animate-float { animation: float 6s ease-in-out infinite; }
            `}</style>

            <div className="relative min-h-screen overflow-x-hidden bg-[radial-gradient(ellipse_at_0%_0%,rgba(186,230,255,0.3)_0%,transparent_50%),radial-gradient(ellipse_at_100%_100%,rgba(196,181,253,0.25)_0%,transparent_50%),linear-gradient(180deg,#f0f7ff_0%,#ffffff_40%,#faf8ff_100%)]">

                {/* ─── NAV ─── */}
                <nav className={`fixed top-0 z-50 w-full transition-all duration-300 ${scrolled ? "border-b border-white/80 bg-white/80 backdrop-blur-xl shadow-sm" : ""}`}>
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-sm">
                                <span className="text-[15px] font-black text-white">N</span>
                            </div>
                            <div>
                                <p className="text-[15px] font-black tracking-tight text-slate-900">Nexora</p>
                                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-400">by Sigma Fusion</p>
                            </div>
                        </div>
                        <Link href="/auth/signin"
                            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg transition hover:bg-slate-800 hover:shadow-xl">
                            Sign In
                        </Link>
                    </div>
                </nav>

                {/* ─── HERO ─── */}
                <section ref={heroRef} className="relative flex min-h-screen flex-col items-center justify-center px-6 pt-24 pb-12 text-center">
                    {/* Background noise/texture */}
                    <div className="pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuNjUiIG51bU9jdGF2ZXM9IjMiIHN0aXRjaFRpbGVzPSJzdGl0Y2giLz48ZmVDb2xvck1hdHJpeCB0eXBlPSJzYXR1cmF0ZSIgdmFsdWVzPSIwIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI25vaXNlKSIgb3BhY2l0eT0iMC4wMyIvPjwvc3ZnPg==')] opacity-60" />

                    {/* Badge */}
                    <div className="mb-6 inline-flex animate-slide-up items-center gap-2 rounded-full border border-sky-200/80 bg-sky-50/80 px-4 py-2 backdrop-blur-sm" style={{ animationDelay: "0.1s", opacity: 0 }}>
                        <Zap className="h-3.5 w-3.5 text-sky-600" />
                        <span className="text-[11px] font-bold text-sky-700">Complete Institute Operating System</span>
                    </div>

                    {/* Headline */}
                    <h1 className="animate-slide-up max-w-4xl text-[52px] font-black leading-[1.08] tracking-[-0.03em] text-slate-900 lg:text-[72px]"
                        style={{ animationDelay: "0.2s", opacity: 0 }}>
                        Manage, Create &{" "}
                        <span className="relative inline-block">
                            <span className="relative z-10 bg-gradient-to-r from-sky-500 via-violet-500 to-fuchsia-500 bg-clip-text text-transparent"
                                style={{ backgroundSize: "200% 200%", animation: "gradientShift 4s ease infinite" }}>
                                Grow
                            </span>
                        </span>
                        {" "}Your Institute
                    </h1>

                    <p className="animate-slide-up mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-slate-500"
                        style={{ animationDelay: "0.35s", opacity: 0 }}>
                        Students, content, media, social — all in one AI-powered platform built exclusively for institutes.
                    </p>

                    <div className="animate-slide-up mt-8 flex flex-wrap items-center justify-center gap-3"
                        style={{ animationDelay: "0.5s", opacity: 0 }}>
                        <Link href="/auth/signin"
                            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 px-7 py-3.5 text-[14px] font-bold text-white shadow-[0_8px_32px_-8px_rgba(14,165,233,0.6)] transition hover:shadow-[0_12px_40px_-8px_rgba(14,165,233,0.75)] hover:scale-[1.02]">
                            <Sparkles className="h-4 w-4" />
                            Get Started Free
                        </Link>
                        <Link href="/auth/signin"
                            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3.5 text-[14px] font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:shadow-md">
                            Sign In to Dashboard
                        </Link>
                    </div>

                    {/* Hero Visual */}
                    <div className="animate-fade-in w-full" style={{ animationDelay: "0.6s", opacity: 0 }}>
                        <HeroVisual />
                    </div>
                </section>

                {/* ─── STATS ─── */}
                <section className="relative border-y border-slate-100/80 bg-white/60 py-10 backdrop-blur-sm">
                    <div className="mx-auto max-w-5xl px-6">
                        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                            {STATS.map((stat, i) => (
                                <div key={i} className="text-center">
                                    <p className="text-[40px] font-black tracking-tight text-slate-900">{stat.value}</p>
                                    <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.18em] text-slate-400">{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── TOOLS GRID (spotlight) ─── */}
                <section className="relative py-24 px-6">
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-14 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-sky-600">Fan Favorites</p>
                            <h2 className="mt-3 text-[38px] font-black tracking-tight text-slate-900">
                                A Taste of What&apos;s Inside
                            </h2>
                        </div>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                            {TOOLS.map((tool, i) => (
                                <FloatingCard key={tool.label} tool={tool} delay={i * 80} />
                            ))}
                        </div>
                    </div>
                </section>

                {/* ─── FULL CATALOG ─── */}
                <section className="relative py-24 px-6">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-50/80 to-transparent" />
                    <div className="relative mx-auto max-w-7xl">
                        <div className="mb-14 text-center">
                            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-sky-600">The Complete Suite</p>
                            <h2 className="mt-3 text-[38px] font-black tracking-tight text-slate-900">
                                {APP_REGISTRY.length}+ Apps. Every Role Covered.
                            </h2>
                            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-500">
                                Institute operations, teacher workflows, parent &amp; student access, and content publishing —
                                one platform, one login, everything included from day one.
                            </p>
                        </div>

                        <div className="space-y-14">
                            {APP_LANES.map((lane) => (
                                <div key={lane.id}>
                                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/80 pb-3">
                                        <div>
                                            <h3 className="text-[19px] font-black tracking-tight text-slate-900">{lane.label}</h3>
                                            <p className="mt-1 text-[13px] text-slate-500">{lane.description}</p>
                                        </div>
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500">
                                            {getAppsByLane(lane.id).length} apps
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                        {getAppsByLane(lane.id).map((app) => (
                                            <div
                                                key={app.id}
                                                className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.2)] transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-[0_16px_40px_-16px_rgba(14,165,233,0.3)]"
                                            >
                                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-50 to-blue-50 text-sky-600">
                                                    <AppIcon appId={app.id} className="h-4 w-4" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="truncate text-[13px] font-bold text-slate-900">{app.name}</p>
                                                        {app.status === "planned" ? (
                                                            <Clock3 className="h-3 w-3 shrink-0 text-slate-400" aria-label="Coming soon" />
                                                        ) : (
                                                            <Check className="h-3 w-3 shrink-0 text-emerald-500" aria-label="Live" />
                                                        )}
                                                    </div>
                                                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{app.description}</p>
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
                <section className="relative overflow-hidden py-24 px-6">
                    {/* BG */}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-50/80 to-transparent" />

                    <div className="relative mx-auto max-w-6xl space-y-20">
                        {/* Row 1: Media Studio */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5">
                                    <ImageIcon className="h-3.5 w-3.5 text-sky-600" />
                                    <span className="text-[11px] font-bold text-sky-700">Media Studio</span>
                                </div>
                                <h3 className="text-[32px] font-black tracking-tight text-slate-900">
                                    AI creatives from<br />a single brief
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed text-slate-500">
                                    Generate posters, reels, and banners grounded in your institute&apos;s identity — logo, colors, and context included automatically.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Text to Image", "Text to Video", "Brand Context", "Social Ready"].map((tag) => (
                                        <span key={tag} className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-700">{tag}</span>
                                    ))}
                                </div>
                            </div>
                            <div className="relative">
                                <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_32px_80px_-24px_rgba(15,23,42,0.2)]">
                                    <div className="bg-slate-900 px-4 py-3 flex items-center gap-2">
                                        <div className="flex gap-1.5">
                                            <div className="h-2 w-2 rounded-full bg-red-400" />
                                            <div className="h-2 w-2 rounded-full bg-amber-400" />
                                            <div className="h-2 w-2 rounded-full bg-emerald-400" />
                                        </div>
                                        <span className="ml-2 text-[10px] text-white/50">Media Studio · AI Generation</span>
                                    </div>
                                    <div className="grid grid-cols-[1fr_2fr] gap-0">
                                        <div className="border-r border-slate-100 p-3 space-y-2">
                                            {["Campaign 1", "Banner Set", "Reel Draft"].map((t, i) => (
                                                <div key={i} className={`rounded-xl p-2 ${i === 0 ? "bg-sky-50 ring-1 ring-sky-200" : "bg-slate-50"}`}>
                                                    <div className={`h-1.5 w-16 rounded-full ${i === 0 ? "bg-sky-400" : "bg-slate-300"}`} />
                                                    <p className="mt-1 text-[9px] text-slate-500">{t}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="p-4">
                                            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-violet-600">
                                                <div className="flex h-full flex-col items-center justify-center gap-2 p-4">
                                                    <div className="h-8 w-32 rounded-2xl bg-white/25" />
                                                    <div className="h-2 w-24 rounded-full bg-white/60" />
                                                    <div className="h-2 w-20 rounded-full bg-white/40" />
                                                    <div className="mt-1 rounded-full bg-amber-400 px-4 py-1">
                                                        <div className="h-1.5 w-16 rounded-full bg-white/80" />
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="mt-3 flex items-center gap-2">
                                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-sky-500 to-blue-600" />
                                                <div className="h-1.5 w-28 rounded-full bg-slate-200" />
                                                <div className="ml-auto h-6 w-16 rounded-full bg-sky-100" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Row 2: Students Hub */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div className="order-2 lg:order-1">
                                <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_32px_80px_-24px_rgba(15,23,42,0.2)]">
                                    <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between">
                                        <span className="text-[11px] font-bold text-slate-700">Students Hub</span>
                                        <div className="flex gap-1.5">
                                            <div className="h-6 w-16 rounded-full bg-emerald-100" />
                                            <div className="h-6 w-12 rounded-full bg-slate-100" />
                                        </div>
                                    </div>
                                    <div className="p-4 space-y-2">
                                        {[
                                            { name: "Rahul Sharma", cls: "Class 12 · Science", fee: "₹45,000", color: "from-emerald-400 to-teal-500" },
                                            { name: "Priya Gupta", cls: "Class 11 · Commerce", fee: "₹38,000", color: "from-violet-400 to-purple-500" },
                                            { name: "Amit Singh", cls: "Class 10 · Math", fee: "₹32,000", color: "from-amber-400 to-orange-500" },
                                            { name: "Neha Verma", cls: "Class 12 · Arts", fee: "₹28,000", color: "from-rose-400 to-pink-500" },
                                        ].map((s, i) => (
                                            <div key={i} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-2.5">
                                                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${s.color} text-[10px] font-black text-white`}>
                                                    {s.name[0]}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-[11px] font-bold text-slate-800">{s.name}</p>
                                                    <p className="text-[9px] text-slate-400">{s.cls}</p>
                                                </div>
                                                <span className="text-[10px] font-bold text-emerald-600">{s.fee}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="order-1 lg:order-2">
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                                    <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                                    <span className="text-[11px] font-bold text-emerald-700">Students Hub</span>
                                </div>
                                <h3 className="text-[32px] font-black tracking-tight text-slate-900">
                                    Every student,<br />perfectly organized
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed text-slate-500">
                                    Admissions, fees, batches, ID cards — manage your entire student lifecycle from a single, beautiful dashboard.
                                </p>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {["Admissions", "Fee Tracking", "Batch Groups", "ID Cards", "Attendance"].map((tag) => (
                                        <span key={tag} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">{tag}</span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Social + Content */}
                        <div className="grid items-center gap-12 lg:grid-cols-2">
                            <div>
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-fuchsia-200 bg-fuchsia-50 px-3 py-1.5">
                                    <Instagram className="h-3.5 w-3.5 text-fuchsia-600" />
                                    <span className="text-[11px] font-bold text-fuchsia-700">Social & Content</span>
                                </div>
                                <h3 className="text-[32px] font-black tracking-tight text-slate-900">
                                    Publish everywhere,<br />from one desk
                                </h3>
                                <p className="mt-4 text-[15px] leading-relaxed text-slate-500">
                                    Instagram, YouTube, WhatsApp, Telegram — schedule, publish, and track all your institute communications in one place.
                                </p>
                                <div className="mt-6 flex items-center gap-3">
                                    {[
                                        { Icon: Instagram, c: "bg-gradient-to-br from-fuchsia-500 to-pink-500" },
                                        { Icon: Youtube, c: "bg-gradient-to-br from-red-500 to-rose-600" },
                                        { Icon: MessageCircle, c: "bg-gradient-to-br from-green-500 to-emerald-600" },
                                        { Icon: Send, c: "bg-gradient-to-br from-sky-400 to-blue-600" },
                                        { Icon: Bot, c: "bg-gradient-to-br from-violet-500 to-purple-600" },
                                    ].map(({ Icon, c }, i) => (
                                        <div key={i} className={`flex h-10 w-10 items-center justify-center rounded-2xl ${c} shadow-sm transition hover:scale-110`}>
                                            <Icon className="h-5 w-5 text-white" />
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_32px_80px_-24px_rgba(15,23,42,0.2)]">
                                <div className="border-b border-slate-100 px-4 py-3">
                                    <span className="text-[11px] font-bold text-slate-700">Content Calendar</span>
                                </div>
                                <div className="p-4">
                                    <div className="grid grid-cols-7 gap-1 mb-3">
                                        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                                            <div key={i} className="text-center text-[9px] font-bold text-slate-400">{d}</div>
                                        ))}
                                        {Array.from({ length: 28 }).map((_, i) => (
                                            <div key={i} className={`aspect-square rounded-lg flex items-center justify-center text-[9px] font-semibold ${
                                                [2, 5, 9, 14, 17, 21].includes(i)
                                                    ? "bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white"
                                                    : [3, 10, 18].includes(i)
                                                        ? "bg-sky-100 text-sky-700"
                                                        : "text-slate-500"
                                            }`}>
                                                {i + 1}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="space-y-2">
                                        {["Instagram Post · 9:00 AM", "YouTube Short · 6:00 PM", "WhatsApp Broadcast"].map((item, i) => (
                                            <div key={i} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                                                <div className={`h-2 w-2 rounded-full ${["bg-fuchsia-500", "bg-red-500", "bg-green-500"][i]}`} />
                                                <p className="text-[10px] font-semibold text-slate-700">{item}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ─── CTA ─── */}
                <section className="relative overflow-hidden py-24 px-6">
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800" />
                    <div className="pointer-events-none absolute inset-0 opacity-30">
                        <div className="absolute left-1/4 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-sky-500/30 blur-3xl" />
                        <div className="absolute right-1/4 bottom-0 h-80 w-80 translate-x-1/2 rounded-full bg-violet-500/30 blur-3xl" />
                    </div>
                    <div className="relative mx-auto max-w-3xl text-center">
                        <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-[24px] bg-gradient-to-br from-sky-400 to-blue-600 shadow-[0_0_40px_rgba(14,165,233,0.4)]">
                            <span className="text-[28px] font-black text-white">N</span>
                        </div>
                        <h2 className="text-[42px] font-black tracking-tight text-white">
                            Your institute deserves<br />the best tools.
                        </h2>
                        <p className="mx-auto mt-4 max-w-md text-[15px] text-white/60">
                            Join institutes already running on Nexora — the complete, AI-native institute platform.
                        </p>
                        <div className="mt-10 flex flex-wrap justify-center gap-4">
                            <Link href="/auth/signin"
                                className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-[14px] font-bold text-slate-900 shadow-xl transition hover:scale-[1.03] hover:shadow-2xl">
                                <Sparkles className="h-4 w-4 text-sky-600" />
                                Start for Free
                            </Link>
                        </div>
                    </div>
                </section>

                {/* ─── FOOTER ─── */}
                <footer className="border-t border-slate-200 bg-white px-6 py-8">
                    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600">
                                <span className="text-[12px] font-black text-white">N</span>
                            </div>
                            <span className="text-[13px] font-bold text-slate-700">Nexora</span>
                            <span className="text-[11px] text-slate-400">by Sigma Fusion</span>
                        </div>
                        <p className="text-[11px] text-slate-400">© 2026 Sigma Fusion. All rights reserved.</p>
                        <Link href="/auth/signin" className="text-[12px] font-semibold text-sky-600 transition hover:text-sky-700">Sign In →</Link>
                    </div>
                </footer>
            </div>
        </>
    );
}
