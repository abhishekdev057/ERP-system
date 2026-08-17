"use client";

import Link from "next/link";
import { Fraunces } from "next/font/google";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
    ArrowRight,
    BookOpen,
    BrainCircuit,
    Building2,
    CalendarCheck,
    CheckCircle2,
    ClipboardCheck,
    Command,
    Globe2,
    GraduationCap,
    MessageCircle,
    MonitorSmartphone,
    Network,
    PhoneCall,
    ScanLine,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Users,
    WandSparkles,
    Zap,
    type LucideIcon,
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

type SystemNode = {
    id: string;
    label: string;
    eyebrow: string;
    description: string;
    icon: LucideIcon;
    ink: InkName;
    signals: string[];
};

const SYSTEM_NODES: SystemNode[] = [
    {
        id: "records",
        label: "Institute records",
        eyebrow: "The trusted core",
        description: "Students, members, batches, fees, attendance, documents, and tasks stay attached to the same institute context.",
        icon: Building2,
        ink: "forest",
        signals: ["Students", "People", "Academics"],
    },
    {
        id: "teacher",
        label: "Teacher app",
        eyebrow: "The faculty surface",
        description: "The day plan, class material, attendance, whiteboards, and follow-ups travel with every teacher.",
        icon: GraduationCap,
        ink: "iris",
        signals: ["Classes", "Content", "Follow-ups"],
    },
    {
        id: "parent",
        label: "Parent & student app",
        eyebrow: "The family window",
        description: "Updates, learning material, attendance, results, fee context, and conversations arrive with one student identity.",
        icon: Smartphone,
        ink: "marigold",
        signals: ["Updates", "Results", "Conversations"],
    },
    {
        id: "website",
        label: "Institute website",
        eyebrow: "The public front door",
        description: "Programs, achievements, admissions, and published stories can reflect the same information your team manages inside.",
        icon: Globe2,
        ink: "peacock",
        signals: ["Admissions", "Programs", "Stories"],
    },
    {
        id: "omr",
        label: "OMR scanner",
        eyebrow: "The evaluation bridge",
        description: "Answer sheets move from physical capture to reviewed marks, result records, and student-facing communication.",
        icon: ScanLine,
        ink: "seal",
        signals: ["Scan", "Evaluate", "Share"],
    },
    {
        id: "calls",
        label: "Call analysis",
        eyebrow: "The conversation memory",
        description: "Every important call can become a structured timeline, summary, ownership trail, and next action.",
        icon: PhoneCall,
        ink: "plum",
        signals: ["Understand", "Assign", "Follow up"],
    },
    {
        id: "content",
        label: "Content network",
        eyebrow: "The publishing engine",
        description: "A lesson, result, notice, or campaign becomes reusable media for apps, the website, and every communication channel.",
        icon: WandSparkles,
        ink: "peacock",
        signals: ["Create", "Schedule", "Publish"],
    },
];

const OPERATING_LOOPS = [
    {
        number: "01",
        ink: "forest" as InkName,
        eyebrow: "Operate",
        title: "One student record keeps the front desk, faculty, and family aligned.",
        body: "An admission becomes a student identity. That identity carries the batch, fee context, attendance, documents, conversations, and assigned work—so nobody has to rebuild the story in another file.",
        steps: ["Enquiry & admission", "Student record", "Batch, fees & attendance", "Parent communication"],
        photo: "connected-campus.webp" as LandingPhotoFile,
        alt: "An Indian institute front desk helping a parent and student with connected digital records",
        icon: Users,
    },
    {
        number: "02",
        ink: "seal" as InkName,
        eyebrow: "Teach & evaluate",
        title: "A classroom action can become material, evidence, a result, and the next intervention.",
        body: "Slides, books, extracted questions, whiteboards, OMR evaluation, and call follow-ups sit in one teaching loop. Faculty can move from lesson planning to measurable student action without losing context.",
        steps: ["Prepare & teach", "Capture the work", "Scan & review", "Assign the next action"],
        photo: "omr-call-operations.webp" as LandingPhotoFile,
        alt: "Institute staff scanning OMR answer sheets while a teammate handles a parent follow-up call",
        icon: ClipboardCheck,
    },
    {
        number: "03",
        ink: "plum" as InkName,
        eyebrow: "Create & reach",
        title: "The same institute story can reach every audience without being recreated channel by channel.",
        body: "Turn classes, notices, results, and achievements into branded media. Reuse the asset in the gallery, schedule the release, and carry it into apps, the institute website, and social conversations.",
        steps: ["Start with institute context", "Create the asset", "Review & schedule", "Reach every audience"],
        photo: "content-network.webp" as LandingPhotoFile,
        alt: "A teacher and content coordinator turning one lesson into reusable digital content",
        icon: Sparkles,
    },
];

const DAY_FLOW = [
    {
        time: "07:45",
        title: "The day opens with one shared plan",
        body: "Timetables, staff responsibilities, transport, tasks, and attendance exceptions are visible before the first bell.",
        icon: CalendarCheck,
        ink: "forest" as InkName,
    },
    {
        time: "11:30",
        title: "Teaching creates reusable knowledge",
        body: "Books, slides, extracted questions, and whiteboards support the class and remain available for the next learning surface.",
        icon: BookOpen,
        ink: "iris" as InkName,
    },
    {
        time: "16:00",
        title: "Results trigger the right response",
        body: "OMR outcomes, attendance, calls, and conversations turn into clear follow-ups for staff, students, and families.",
        icon: BrainCircuit,
        ink: "seal" as InkName,
    },
    {
        time: "20:15",
        title: "The institute closes with its story intact",
        body: "Documents, media, messages, and completed actions return to the Command Center as tomorrow’s context.",
        icon: ShieldCheck,
        ink: "marigold" as InkName,
    },
];

const LANDING_CSS = [
    ".nexora-landing .font-display{font-family:var(--font-landing-display),Georgia,serif}",
    ".nexora-landing{scroll-behavior:smooth}",
    ".landing-paper{background-image:linear-gradient(rgba(228,214,184,.38) 1px,transparent 1px);background-size:100% 44px}",
    ".landing-grain{background-image:radial-gradient(circle at 20% 20%,rgba(23,35,63,.2) 0,.35px,transparent .6px),radial-gradient(circle at 80% 60%,rgba(166,57,44,.16) 0,.3px,transparent .55px);background-size:7px 7px,11px 11px;mix-blend-mode:multiply}",
    ".landing-reveal{opacity:0;transform:translateY(28px);transition:opacity .75s ease,transform .75s cubic-bezier(.2,.8,.2,1)}",
    ".landing-reveal.is-visible{opacity:1;transform:translateY(0)}",
    ".landing-flow-line{stroke-dasharray:7 10;animation:landingFlow 12s linear infinite}",
    ".landing-orbit{animation:landingOrbit 22s linear infinite;transform-origin:center}",
    ".landing-orbit-reverse{animation:landingOrbitReverse 28s linear infinite;transform-origin:center}",
    ".landing-float{animation:landingFloat 6s ease-in-out infinite}",
    ".landing-float-delay{animation:landingFloat 7s ease-in-out -2.4s infinite}",
    ".landing-pulse{animation:landingPulse 2.8s ease-in-out infinite}",
    ".landing-photo img{transform:scale(1.025);transition:transform 1.2s cubic-bezier(.2,.8,.2,1)}",
    ".landing-photo:hover img{transform:scale(1.065)}",
    ".landing-map-button[data-active='true']{transform:translateY(-3px);box-shadow:0 18px 34px -25px rgba(23,35,63,.7)}",
    "@keyframes landingFlow{to{stroke-dashoffset:-180}}",
    "@keyframes landingOrbit{to{transform:rotate(360deg)}}",
    "@keyframes landingOrbitReverse{to{transform:rotate(-360deg)}}",
    "@keyframes landingFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}",
    "@keyframes landingPulse{0%,100%{opacity:.4;transform:scale(.92)}50%{opacity:1;transform:scale(1.08)}}",
    "@media (prefers-reduced-motion:reduce){.landing-reveal{opacity:1;transform:none;transition:none}.landing-flow-line,.landing-orbit,.landing-orbit-reverse,.landing-float,.landing-float-delay,.landing-pulse{animation:none!important}.landing-photo img{transition:none}}",
].join("\n");

function PhotoFrame({
    src,
    alt,
    available,
    className = "",
    imgStyle,
    eager = false,
    fallback,
}: {
    src: string;
    alt: string;
    available: boolean;
    className?: string;
    imgStyle?: CSSProperties;
    eager?: boolean;
    fallback?: ReactNode;
}) {
    const [photo, setPhoto] = useState<"pending" | "ready" | "missing">(available ? "pending" : "missing");
    const imgRef = useRef<HTMLImageElement>(null);

    useEffect(() => {
        const element = imgRef.current;
        if (element?.complete) setPhoto(element.naturalWidth > 0 ? "ready" : "missing");
    }, []);

    return (
        <div className={["landing-photo overflow-hidden", className].join(" ")}>
            {photo !== "ready" && (
                <div className="absolute inset-0 grid place-items-center" style={{ background: "linear-gradient(135deg,#F1E7D2,#E8EAF5)" }}>
                    {fallback || <Network className="h-12 w-12 opacity-30" style={{ color: INK }} />}
                </div>
            )}
            {photo !== "missing" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    ref={imgRef}
                    src={src}
                    alt={photo === "ready" ? alt : ""}
                    loading={eager ? "eager" : "lazy"}
                    onLoad={() => setPhoto("ready")}
                    onError={() => setPhoto("missing")}
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ opacity: photo === "ready" ? 1 : 0, ...imgStyle }}
                />
            )}
        </div>
    );
}

function SectionSignal({ ink = "marigold", reverse = false }: { ink?: InkName; reverse?: boolean }) {
    const color = INKS[ink].main;
    return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <svg className="absolute inset-0 h-full w-full opacity-[0.16]" viewBox="0 0 1440 500" preserveAspectRatio="none">
                <path
                    d={reverse ? "M-80 390 C 260 100, 520 540, 900 190 S 1320 80, 1520 300" : "M-80 110 C 260 400, 520 -40, 900 310 S 1320 420, 1520 180"}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    className="landing-flow-line"
                />
            </svg>
            <span className="landing-pulse absolute right-[8%] top-[18%] h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
            <span className="landing-pulse absolute bottom-[16%] left-[7%] h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color, animationDelay: "-1.2s" }} />
        </div>
    );
}

function BrandMark() {
    return (
        <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-[8px] shadow-sm" style={{ backgroundColor: INK }}>
                <span className="font-display text-[17px] text-white">N</span>
            </div>
            <div>
                <p className="text-[15px] font-extrabold leading-none tracking-tight" style={{ color: INK }}>Nexora</p>
                <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.2em]" style={{ color: INK_SOFT }}>by Sigma Fusion</p>
            </div>
        </div>
    );
}

function SystemMap({
    selected,
    onSelect,
}: {
    selected: SystemNode;
    onSelect: (node: SystemNode) => void;
}) {
    const SelectedIcon = selected.icon;
    const selectedInk = INKS[selected.ink];
    const selectedIndex = SYSTEM_NODES.findIndex((node) => node.id === selected.id);

    return (
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_.85fr]">
            <div className="relative mx-auto aspect-square w-full max-w-[690px]">
                <div className="absolute inset-[15%] rounded-full border" style={{ borderColor: PARCHMENT_LINE }} />
                <div className="landing-orbit absolute inset-[20%] rounded-full border border-dashed" style={{ borderColor: "rgba(193,134,31,.45)" }} />
                <div className="landing-orbit-reverse absolute inset-[27%] rounded-full border border-dotted" style={{ borderColor: "rgba(65,80,143,.4)" }} />

                <svg className="absolute inset-[12%] h-[76%] w-[76%]" viewBox="0 0 100 100" aria-hidden="true">
                    {[
                        [50, 50, 50, 5],
                        [50, 50, 84, 24],
                        [50, 50, 92, 62],
                        [50, 50, 70, 94],
                        [50, 50, 28, 94],
                        [50, 50, 8, 62],
                        [50, 50, 16, 24],
                    ].map((line, index) => (
                        <line
                            key={index}
                            x1={line[0]}
                            y1={line[1]}
                            x2={line[2]}
                            y2={line[3]}
                            stroke={index === selectedIndex ? selectedInk.main : PARCHMENT_LINE}
                            strokeWidth={index === selectedIndex ? "1.3" : ".7"}
                            className="landing-flow-line"
                        />
                    ))}
                </svg>

                <div className="absolute left-1/2 top-1/2 z-10 flex h-36 w-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 text-center shadow-[0_28px_55px_-30px_rgba(23,35,63,.7)] sm:h-44 sm:w-44" style={{ borderColor: CARD, backgroundColor: INK }}>
                    <Command className="h-7 w-7 text-white" />
                    <p className="font-display mt-2 text-[17px] text-white sm:text-[20px]">Command Center</p>
                    <p className="mt-1 font-mono text-[8px] uppercase tracking-[.2em] text-white/55">One shared context</p>
                </div>

                {SYSTEM_NODES.map((node, index) => {
                    const Icon = node.icon;
                    const ink = INKS[node.ink];
                    const positions = [
                        "left-1/2 top-0 -translate-x-1/2",
                        "right-[3%] top-[16%]",
                        "right-0 top-1/2 -translate-y-1/2",
                        "bottom-[4%] right-[13%]",
                        "bottom-[4%] left-[13%]",
                        "left-0 top-1/2 -translate-y-1/2",
                        "left-[3%] top-[16%]",
                    ];
                    return (
                        <button
                            key={node.id}
                            type="button"
                            onClick={() => onSelect(node)}
                            data-active={selected.id === node.id}
                            aria-pressed={selected.id === node.id}
                            className={["landing-map-button absolute z-20 flex w-[104px] flex-col items-center gap-1.5 rounded-[8px] border px-2 py-2.5 text-center transition duration-300 sm:w-[140px] sm:py-3", positions[index]].join(" ")}
                            style={{ borderColor: selected.id === node.id ? ink.main : PARCHMENT_LINE, backgroundColor: CARD }}
                        >
                            <span className="grid h-8 w-8 place-items-center rounded-[6px]" style={{ backgroundColor: ink.soft, color: ink.main }}>
                                <Icon className="h-4 w-4" />
                            </span>
                            <span className="text-[9.5px] font-bold leading-tight sm:text-[12px]" style={{ color: INK }}>{node.label}</span>
                        </button>
                    );
                })}
            </div>

            <div className="relative overflow-hidden rounded-[10px] border p-6 shadow-[0_26px_60px_-42px_rgba(23,35,63,.65)] sm:p-8" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: selectedInk.main }} />
                <div className="flex items-start justify-between gap-4">
                    <span className="grid h-12 w-12 place-items-center rounded-[8px]" style={{ backgroundColor: selectedInk.soft, color: selectedInk.main }}>
                        <SelectedIcon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-[.22em]" style={{ color: selectedInk.main }}>{selected.eyebrow}</span>
                </div>
                <h3 className="font-display mt-7 text-[28px] leading-tight" style={{ color: INK }}>{selected.label}</h3>
                <p className="mt-4 text-[14px] leading-relaxed" style={{ color: INK_SOFT }}>{selected.description}</p>
                <div className="mt-7 space-y-2.5">
                    {selected.signals.map((signal, index) => (
                        <div key={signal} className="flex items-center gap-3 rounded-[6px] px-3 py-2.5" style={{ backgroundColor: selectedInk.soft }}>
                            <span className="grid h-5 w-5 place-items-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: selectedInk.main }}>{index + 1}</span>
                            <span className="text-[12px] font-bold" style={{ color: INK }}>{signal}</span>
                            {index < selected.signals.length - 1 && <ArrowRight className="ml-auto h-3.5 w-3.5" style={{ color: selectedInk.main }} />}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function LandingPage({ availablePhotos = [] }: { availablePhotos?: string[] }) {
    const [scrolled, setScrolled] = useState(false);
    const [selectedNode, setSelectedNode] = useState(SYSTEM_NODES[0]);
    const [selectedLane, setSelectedLane] = useState<AppLaneId>(APP_LANES[0].id);
    const hasPhoto = (file: LandingPhotoFile) => availablePhotos.includes(file);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 32);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });

        const observer = new IntersectionObserver(
            (entries) => entries.forEach((entry) => {
                if (entry.isIntersecting) entry.target.classList.add("is-visible");
            }),
            { threshold: 0.12 }
        );
        const items = document.querySelectorAll("[data-reveal]");
        items.forEach((item) => observer.observe(item));

        return () => {
            window.removeEventListener("scroll", onScroll);
            observer.disconnect();
        };
    }, []);

    const currentLane = APP_LANES.find((lane) => lane.id === selectedLane) || APP_LANES[0];
    const currentLaneInk = INKS[LANE_INK[currentLane.id]];

    return (
        <div className={["nexora-landing", display.variable].join(" ")}>
            <style suppressHydrationWarning>{LANDING_CSS}</style>
            <div className="relative min-h-screen overflow-x-hidden" style={{ backgroundColor: PARCHMENT }}>
                <div className="landing-grain pointer-events-none fixed inset-0 z-0 opacity-[.18]" aria-hidden="true" />

                <nav
                    className="fixed top-0 z-50 w-full border-b transition-all duration-300"
                    style={{
                        borderColor: scrolled ? PARCHMENT_LINE : "transparent",
                        backgroundColor: scrolled ? "rgba(250,245,233,.92)" : "rgba(250,245,233,.2)",
                        backdropFilter: scrolled ? "blur(14px)" : "blur(0)",
                        boxShadow: scrolled ? "0 12px 34px -32px rgba(23,35,63,.55)" : "none",
                    }}
                >
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-6">
                        <BrandMark />
                        <div className="hidden items-center gap-7 lg:flex">
                            {[
                                ["#system", "System"],
                                ["#workflows", "Workflows"],
                                ["#day", "A day on Nexora"],
                                ["#ecosystem", "Ecosystem"],
                            ].map(([href, label]) => (
                                <a key={href} href={href} className="font-mono text-[10px] uppercase tracking-[.18em] transition hover:opacity-60" style={{ color: INK_SOFT }}>
                                    {label}
                                </a>
                            ))}
                        </div>
                        <Link href="/auth/signin" className="inline-flex items-center gap-2 rounded-[5px] px-4 py-2.5 text-[12px] font-bold text-white shadow-sm transition hover:-translate-y-0.5 sm:px-5" style={{ backgroundColor: INK }}>
                            Enter Nexora
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                </nav>

                <main className="relative z-10">
                    <section className="landing-paper relative overflow-hidden px-5 pb-24 pt-32 sm:px-6 sm:pt-40 lg:pb-32">
                        <SectionSignal ink="marigold" />
                        <div className="relative mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-[1.02fr_.98fr]">
                            <div className="landing-reveal is-visible text-center lg:text-left">
                                <div className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                    <span className="landing-pulse h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MARIGOLD }} />
                                    <span className="font-mono text-[9.5px] uppercase tracking-[.2em]" style={{ color: INK_SOFT }}>The connected operating system for education</span>
                                </div>
                                <h1 className="font-display mx-auto mt-7 max-w-[720px] text-[43px] leading-[1.03] tracking-[-.025em] sm:text-[58px] lg:mx-0 lg:text-[68px]" style={{ color: INK }}>
                                    One command center.
                                    <br />
                                    <em className="italic" style={{ color: SEAL }}>Every moving part in sync.</em>
                                </h1>
                                <p className="mx-auto mt-7 max-w-xl text-[16px] leading-[1.8] lg:mx-0" style={{ color: INK_SOFT }}>
                                    Nexora connects institute operations, teaching, evaluation, content, conversations, apps, and your public website around one shared record—so every team and every audience receives the right next action.
                                </p>
                                <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                                    <Link href="/auth/signin" className="inline-flex w-full items-center justify-center gap-2 rounded-[5px] px-7 py-3.5 text-[13px] font-bold text-white shadow-[0_18px_34px_-18px_rgba(23,35,63,.8)] transition hover:-translate-y-0.5 sm:w-auto" style={{ backgroundColor: INK }}>
                                        Open Command Center
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                    <a href="#system" className="inline-flex w-full items-center justify-center gap-2 rounded-[5px] border px-7 py-3.5 text-[13px] font-bold transition hover:bg-white/60 sm:w-auto" style={{ borderColor: PARCHMENT_LINE, color: INK }}>
                                        See the connections
                                        <Network className="h-4 w-4" />
                                    </a>
                                </div>
                                <div className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 lg:justify-start">
                                    {["One institute record", "Role-aware workspaces", "Web, app & device surfaces"].map((item) => (
                                        <span key={item} className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: INK_SOFT }}>
                                            <CheckCircle2 className="h-3.5 w-3.5" style={{ color: INKS.forest.main }} />
                                            {item}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="landing-reveal is-visible relative mx-auto w-full max-w-[560px]" style={{ transitionDelay: ".16s" }}>
                                <div className="absolute -inset-8 rounded-full border border-dashed opacity-40 landing-orbit" style={{ borderColor: MARIGOLD }} />
                                <PhotoFrame
                                    src="/landing/hero-command-center.webp"
                                    alt="An Indian institute administrator coordinating from a command desk beside an active classroom"
                                    available={hasPhoto("hero-command-center.webp")}
                                    eager
                                    className="relative aspect-[4/5] rounded-[14px] border shadow-[0_45px_90px_-45px_rgba(23,35,63,.72)]"
                                />
                                <div className="landing-float absolute -left-3 top-[12%] rounded-[8px] border px-3 py-2.5 shadow-xl sm:-left-10" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                    <p className="font-mono text-[8px] uppercase tracking-[.18em]" style={{ color: SEAL }}>Command Center</p>
                                    <p className="mt-1 text-[11px] font-bold" style={{ color: INK }}>Today’s institute pulse</p>
                                </div>
                                <div className="landing-float-delay absolute -right-3 top-[42%] rounded-[8px] border px-3 py-2.5 shadow-xl sm:-right-12" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                    <div className="flex items-center gap-2">
                                        <ScanLine className="h-4 w-4" style={{ color: SEAL }} />
                                        <div>
                                            <p className="font-mono text-[8px] uppercase tracking-[.16em]" style={{ color: SEAL }}>OMR to record</p>
                                            <p className="mt-1 text-[11px] font-bold" style={{ color: INK }}>Result context connected</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="landing-float absolute -bottom-5 left-[8%] right-[8%] flex items-center justify-between rounded-[9px] border px-4 py-3 shadow-xl" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, animationDelay: "-1.5s" }}>
                                    <div className="flex items-center gap-2">
                                        <MonitorSmartphone className="h-4 w-4" style={{ color: INKS.peacock.main }} />
                                        <span className="text-[11px] font-bold" style={{ color: INK }}>Apps</span>
                                    </div>
                                    <ArrowRight className="h-3.5 w-3.5" style={{ color: MARIGOLD }} />
                                    <div className="flex items-center gap-2">
                                        <Globe2 className="h-4 w-4" style={{ color: INKS.plum.main }} />
                                        <span className="text-[11px] font-bold" style={{ color: INK }}>Website</span>
                                    </div>
                                    <ArrowRight className="h-3.5 w-3.5" style={{ color: MARIGOLD }} />
                                    <div className="flex items-center gap-2">
                                        <MessageCircle className="h-4 w-4" style={{ color: INKS.forest.main }} />
                                        <span className="text-[11px] font-bold" style={{ color: INK }}>People</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="relative border-y" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x px-5 sm:px-6 lg:grid-cols-4" style={{ borderColor: PARCHMENT_LINE }}>
                            {[
                                [String(APP_REGISTRY.length), "Purpose-built workspaces"],
                                [String(APP_LANES.length), "Operating lanes"],
                                ["1", "Shared institute context"],
                                ["360°", "System-wide visibility"],
                            ].map(([value, label]) => (
                                <div key={label} className="px-3 py-7 text-center sm:py-9">
                                    <p className="font-display text-[30px] sm:text-[38px]" style={{ color: INK }}>{value}</p>
                                    <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[.16em] sm:text-[10px]" style={{ color: INK_SOFT }}>{label}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section id="system" className="relative scroll-mt-20 overflow-hidden px-5 py-24 sm:px-6 lg:py-32">
                        <SectionSignal ink="iris" reverse />
                        <div className="relative mx-auto max-w-7xl">
                            <div className="landing-reveal mx-auto mb-14 max-w-3xl text-center" data-reveal>
                                <p className="font-mono text-[10px] uppercase tracking-[.24em]" style={{ color: INKS.iris.main }}>The connected architecture</p>
                                <h2 className="font-display mt-4 text-[36px] leading-tight sm:text-[48px]" style={{ color: INK }}>The Command Center is the source. Every surface becomes a trusted extension.</h2>
                                <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Select any surface to see what it receives from the system and what it returns. The value is not another app—it is the continuity between them.
                                </p>
                            </div>
                            <div className="landing-reveal" data-reveal>
                                <SystemMap selected={selectedNode} onSelect={setSelectedNode} />
                            </div>
                        </div>
                    </section>

                    <section id="workflows" className="relative scroll-mt-20 border-y py-24 lg:py-32" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                        <div className="mx-auto max-w-7xl px-5 sm:px-6">
                            <div className="landing-reveal mb-16 max-w-3xl" data-reveal>
                                <p className="font-mono text-[10px] uppercase tracking-[.24em]" style={{ color: SEAL }}>Three connected loops</p>
                                <h2 className="font-display mt-4 text-[36px] leading-tight sm:text-[48px]" style={{ color: INK }}>Each workflow finishes where the next one needs to begin.</h2>
                                <p className="mt-5 max-w-2xl text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Nexora keeps operational facts, teaching activity, evaluation, and communication moving as one institute story—not as isolated software screens.
                                </p>
                            </div>

                            <div className="space-y-24 lg:space-y-32">
                                {OPERATING_LOOPS.map((loop, index) => {
                                    const ink = INKS[loop.ink];
                                    const Icon = loop.icon;
                                    return (
                                        <article key={loop.number} className="landing-reveal grid items-center gap-12 lg:grid-cols-2" data-reveal>
                                            <div className={index % 2 ? "lg:order-2" : ""}>
                                                <div className="flex items-center gap-3">
                                                    <span className="font-mono text-[10px] font-bold" style={{ color: ink.main }}>{loop.number}</span>
                                                    <span className="h-px w-9" style={{ backgroundColor: ink.main }} />
                                                    <span className="font-mono text-[10px] uppercase tracking-[.2em]" style={{ color: ink.main }}>{loop.eyebrow}</span>
                                                </div>
                                                <h3 className="font-display mt-5 text-[31px] leading-tight sm:text-[40px]" style={{ color: INK }}>{loop.title}</h3>
                                                <p className="mt-5 text-[15px] leading-[1.8]" style={{ color: INK_SOFT }}>{loop.body}</p>
                                                <div className="mt-8 grid gap-2 sm:grid-cols-2">
                                                    {loop.steps.map((step, stepIndex) => (
                                                        <div key={step} className="flex items-center gap-3 rounded-[7px] border px-3.5 py-3" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: ink.main }}>{stepIndex + 1}</span>
                                                            <span className="text-[11px] font-bold" style={{ color: INK }}>{step}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className={["relative", index % 2 ? "lg:order-1" : ""].join(" ")}>
                                                <div className="absolute -inset-4 rotate-2 rounded-[14px] border" style={{ borderColor: ink.main, opacity: .18 }} />
                                                <PhotoFrame
                                                    src={"/landing/" + loop.photo}
                                                    alt={loop.alt}
                                                    available={hasPhoto(loop.photo)}
                                                    className="relative aspect-[4/3] rounded-[12px] border shadow-[0_34px_70px_-40px_rgba(23,35,63,.65)]"
                                                />
                                                <div className="absolute -bottom-5 -right-2 flex items-center gap-2 rounded-[8px] border px-4 py-3 shadow-lg sm:-right-6" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                                    <span className="grid h-8 w-8 place-items-center rounded-[6px]" style={{ backgroundColor: ink.soft, color: ink.main }}>
                                                        <Icon className="h-4 w-4" />
                                                    </span>
                                                    <div>
                                                        <p className="font-mono text-[8px] uppercase tracking-[.16em]" style={{ color: ink.main }}>Context returns</p>
                                                        <p className="mt-0.5 text-[11px] font-bold" style={{ color: INK }}>Command Center updated</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    <section id="day" className="landing-paper relative scroll-mt-20 overflow-hidden px-5 py-24 sm:px-6 lg:py-32">
                        <SectionSignal ink="forest" />
                        <div className="relative mx-auto max-w-7xl">
                            <div className="landing-reveal grid gap-8 lg:grid-cols-[.75fr_1.25fr]" data-reveal>
                                <div className="lg:sticky lg:top-28 lg:self-start">
                                    <p className="font-mono text-[10px] uppercase tracking-[.24em]" style={{ color: INKS.forest.main }}>A day on Nexora</p>
                                    <h2 className="font-display mt-4 text-[36px] leading-tight sm:text-[46px]" style={{ color: INK }}>The system keeps the thread from first bell to final follow-up.</h2>
                                    <p className="mt-5 text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>
                                        Every desk sees its own work. Leadership sees how the work connects.
                                    </p>
                                </div>
                                <div className="relative space-y-4 before:absolute before:bottom-8 before:left-[27px] before:top-8 before:w-px before:bg-[#E4D6B8] sm:before:left-[35px]">
                                    {DAY_FLOW.map((slot) => {
                                        const ink = INKS[slot.ink];
                                        const Icon = slot.icon;
                                        return (
                                            <div key={slot.time} className="group relative flex gap-4 rounded-[9px] border p-4 transition duration-300 hover:-translate-y-1 sm:gap-6 sm:p-5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                                <div className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-white sm:h-9 sm:w-9" style={{ backgroundColor: ink.main }}>
                                                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                                </div>
                                                <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[84px_1fr] sm:gap-4">
                                                    <p className="font-mono text-[11px] font-bold" style={{ color: ink.main }}>{slot.time}</p>
                                                    <div>
                                                        <h3 className="font-display text-[19px] leading-snug sm:text-[22px]" style={{ color: INK }}>{slot.title}</h3>
                                                        <p className="mt-2 text-[13px] leading-relaxed" style={{ color: INK_SOFT }}>{slot.body}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section id="ecosystem" className="relative scroll-mt-20 overflow-hidden border-t px-5 py-24 sm:px-6 lg:py-32" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                        <SectionSignal ink="plum" reverse />
                        <div className="relative mx-auto max-w-7xl">
                            <div className="landing-reveal flex flex-col justify-between gap-8 lg:flex-row lg:items-end" data-reveal>
                                <div className="max-w-3xl">
                                    <p className="font-mono text-[10px] uppercase tracking-[.24em]" style={{ color: INKS.plum.main }}>The complete ecosystem</p>
                                    <h2 className="font-display mt-4 text-[36px] leading-tight sm:text-[48px]" style={{ color: INK }}>A focused workspace for every responsibility—inside one operating model.</h2>
                                </div>
                                <p className="max-w-md text-[14px] leading-relaxed" style={{ color: INK_SOFT }}>
                                    Choose a lane to explore its complete set of workspaces. Each one is designed to exchange context with the rest of the institute.
                                </p>
                            </div>

                            <div className="landing-reveal mt-12" data-reveal>
                                <div className="flex flex-col gap-2 rounded-[9px] border p-2 sm:flex-row" role="tablist" aria-label="Nexora workspace lanes" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                    {APP_LANES.map((lane) => {
                                        const ink = INKS[LANE_INK[lane.id]];
                                        const active = lane.id === selectedLane;
                                        return (
                                            <button
                                                key={lane.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                onClick={() => setSelectedLane(lane.id)}
                                                className="flex flex-1 items-center justify-between rounded-[7px] px-4 py-3 text-left transition"
                                                style={{ backgroundColor: active ? ink.soft : "transparent", color: active ? ink.main : INK_SOFT }}
                                            >
                                                <span>
                                                    <span className="block text-[12px] font-extrabold" style={{ color: active ? INK : INK_SOFT }}>{lane.label}</span>
                                                    <span className="mt-0.5 block text-[10px]">{getAppsByLane(lane.id).length} connected workspaces</span>
                                                </span>
                                                <ArrowRight className={["h-4 w-4 transition", active ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0"].join(" ")} />
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="mt-5 rounded-[11px] border p-5 sm:p-7" role="tabpanel" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                                    <div className="mb-7 flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-end" style={{ borderColor: PARCHMENT_LINE }}>
                                        <div>
                                            <p className="font-display text-[24px]" style={{ color: INK }}>{currentLane.label}</p>
                                            <p className="mt-1 text-[13px]" style={{ color: INK_SOFT }}>{currentLane.description}</p>
                                        </div>
                                        <span className="rounded-full px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[.16em]" style={{ backgroundColor: currentLaneInk.soft, color: currentLaneInk.main }}>
                                            Shared institute context
                                        </span>
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {getAppsByLane(currentLane.id).map((app) => (
                                            <div key={app.id} className="group flex items-start gap-3 rounded-[8px] border p-4 transition duration-300 hover:-translate-y-0.5" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT }}>
                                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px]" style={{ backgroundColor: currentLaneInk.soft, color: currentLaneInk.main }}>
                                                    <AppIcon appId={app.id} className="h-[18px] w-[18px]" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-[12.5px] font-extrabold" style={{ color: INK }}>{app.name}</p>
                                                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed" style={{ color: INK_SOFT }}>{app.description}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="relative overflow-hidden px-5 py-28 sm:px-6 lg:py-36" style={{ backgroundColor: INK }}>
                        <PhotoFrame
                            src="/landing/campus-blue-hour.webp"
                            alt=""
                            available={hasPhoto("campus-blue-hour.webp")}
                            className="absolute inset-0"
                            imgStyle={{ opacity: .42 }}
                        />
                        <div className="absolute inset-0" style={{ background: "linear-gradient(90deg,rgba(23,35,63,.96) 0%,rgba(23,35,63,.74) 52%,rgba(23,35,63,.86) 100%)" }} />
                        <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden="true">
                            <path d="M-40 330 C 250 90, 550 390, 850 150 S 1250 100, 1490 270" fill="none" stroke={MARIGOLD} strokeWidth="2" className="landing-flow-line" />
                        </svg>
                        <div className="landing-reveal relative mx-auto max-w-7xl" data-reveal>
                            <div className="max-w-3xl">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 backdrop-blur">
                                    <Zap className="h-3.5 w-3.5" style={{ color: MARIGOLD }} />
                                    <span className="font-mono text-[9.5px] uppercase tracking-[.2em] text-white/75">Your institute, connected end to end</span>
                                </div>
                                <h2 className="font-display mt-6 text-[38px] leading-[1.1] text-white sm:text-[54px]">Give every team the right workspace—and the whole institute one direction.</h2>
                                <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/68">
                                    Start from the Command Center and let every record, classroom, app, device, conversation, and public touchpoint work as one system.
                                </p>
                                <Link href="/auth/signin" className="mt-9 inline-flex items-center gap-2 rounded-[5px] px-7 py-3.5 text-[13px] font-bold shadow-xl transition hover:-translate-y-0.5" style={{ backgroundColor: MARIGOLD, color: INK }}>
                                    Enter Nexora
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="relative z-10 border-t px-5 py-12 sm:px-6" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT }}>
                    <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-end">
                        <div>
                            <BrandMark />
                            <p className="mt-4 max-w-md text-[12.5px] leading-relaxed" style={{ color: INK_SOFT }}>
                                The connected operating system for institutes, schools, teachers, students, parents, and the teams that bring them together.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-x-6 gap-y-3">
                            {[
                                ["#system", "System"],
                                ["#workflows", "Workflows"],
                                ["#ecosystem", "Ecosystem"],
                            ].map(([href, label]) => (
                                <a key={href} href={href} className="text-[11px] font-bold transition hover:opacity-60" style={{ color: INK }}>{label}</a>
                            ))}
                            <Link href="/auth/signin" className="text-[11px] font-bold" style={{ color: SEAL }}>Sign in</Link>
                        </div>
                    </div>
                    <div className="mx-auto mt-10 flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t pt-5" style={{ borderColor: PARCHMENT_LINE }}>
                        <p className="text-[10.5px]" style={{ color: INK_SOFT }}>© 2026 Sigma Fusion. All rights reserved.</p>
                        <p className="font-mono text-[9px] uppercase tracking-[.18em]" style={{ color: INK_SOFT }}>Built for connected education</p>
                    </div>
                </footer>
            </div>
        </div>
    );
}
