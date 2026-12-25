"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ClipboardCheck, Sparkles, Users } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { DayTour } from "@/components/landing/DayTour";
import { DeviceShowcase } from "@/components/landing/DeviceShowcase";
import { Doodle } from "@/components/landing/Doodle";
import { HeroScene } from "@/components/landing/HeroScene";
import { Photo } from "@/components/landing/Photo";
import { PhotoRibbon } from "@/components/landing/PhotoRibbon";
import { StopDemo } from "@/components/landing/StopDemo";
import { SystemMap } from "@/components/landing/SystemMap";
import type { DayStopId } from "@/components/landing/day-stops";
import { CARD, INK, INKS, INK_SOFT, LANE_INK, PARCHMENT, PARCHMENT_DEEP, PARCHMENT_LINE, SEAL, type InkName } from "@/components/landing/inks";
import type { LandingPhotoId } from "@/components/landing/landing-photos";
import { useLandingMotion } from "@/components/landing/use-landing-motion";
import { APP_LANES, APP_REGISTRY, type AppLaneId } from "@/lib/app-registry";
import "./landing.css";

const WORKFLOWS: Array<{
    ink: InkName;
    label: string;
    title: string;
    body: string;
    steps: string[];
    photo: LandingPhotoId;
    position?: string;
    demo: DayStopId;
    icon: typeof Users;
}> = [
    {
        ink: "forest",
        label: "Run the office",
        title: "One student record keeps the front desk, faculty and family on the same page.",
        body: "An admission becomes a student record. Batch, fees, attendance, documents and conversations collect there, so whoever picks up the phone already knows the story.",
        steps: ["Enquiry and admission", "Batch and fees", "Attendance", "Parent conversations"],
        photo: "counsellor",
        position: "60% 40%",
        demo: "desk",
        icon: Users,
    },
    {
        ink: "seal",
        label: "Teach and test",
        title: "From the lesson to the test to the marks, without changing software.",
        body: "Prepare with slides and books, pull questions out of old papers, then photograph the OMR sheets. Nexora reads the bubbles and shows you the ones it is unsure about.",
        steps: ["Prepare and teach", "Make the paper", "Read OMR sheets", "Publish marks"],
        photo: "blazers",
        position: "50% 40%",
        demo: "omr",
        icon: ClipboardCheck,
    },
    {
        ink: "plum",
        label: "Create and publish",
        title: "One result or lesson becomes a post for every channel.",
        body: "Make posters and videos that carry your institute’s logo, keep them in one gallery, and schedule them for YouTube, Instagram, Facebook and X.",
        steps: ["Pick the topic", "Create the asset", "Review", "Schedule and publish"],
        photo: "studio",
        position: "40% 40%",
        demo: "publish",
        icon: Sparkles,
    },
];

// YouTube comments and polls are part of the YouTube Workspace, so they are not listed on their own.
const LISTED_APPS = APP_REGISTRY.filter((app) => app.parentAppId !== "youtube");
const listedInLane = (lane: AppLaneId) => LISTED_APPS.filter((app) => app.lane === lane);

const LANE_PHOTO: Record<AppLaneId, { id: LandingPhotoId; position: string }> = {
    academic: { id: "trio", position: "50% 38%" },
    operations: { id: "attendance", position: "50% 60%" },
    "create-publish": { id: "studio", position: "50% 40%" },
};

const STATS: Array<[number, string]> = [
    [LISTED_APPS.length, "Tools in one system"],
    [APP_LANES.length, "Clear work areas"],
    [6, "Channels to publish on"],
    [1, "Record per student"],
];

function BrandMark() {
    return (
        <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-[8px]" style={{ backgroundColor: INK }}>
                <span className="font-display text-[18px] font-semibold text-white">N</span>
            </div>
            <div>
                <p className="text-[16px] font-extrabold leading-none tracking-tight" style={{ color: INK }}>Nexora</p>
                <p className="mt-1 text-[11.5px] font-medium leading-none" style={{ color: INK_SOFT }}>by Sigma Fusion</p>
            </div>
        </div>
    );
}

export function LandingPage() {
    const rootRef = useRef<HTMLDivElement>(null);
    const [selectedLane, setSelectedLane] = useState<AppLaneId>(APP_LANES[0].id);
    useLandingMotion(rootRef);

    const lane = APP_LANES.find((item) => item.id === selectedLane) || APP_LANES[0];
    const laneInk = INKS[LANE_INK[lane.id]];

    return (
        <div ref={rootRef} className="ld">
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-ink focus:px-4 focus:py-3 focus:text-white">Skip to content</a>

            <header className="ld-nav">
                <div className="mx-auto flex h-[68px] max-w-[1328px] items-center justify-between px-5 sm:px-6">
                    <Link href="/" aria-label="Nexora home"><BrandMark /></Link>
                    <nav className="flex items-center" aria-label="Main">
                        {[["#inside", "Look inside"], ["#system", "How it connects"], ["#day", "A day on Nexora"], ["#tools", "All tools"]].map(([href, label]) => (
                            <a key={href} href={href} className="hidden px-4 py-3 text-[14px] font-semibold transition hover:text-seal lg:block" style={{ color: INK }}>{label}</a>
                        ))}
                        <Link href="/auth/signin" className="ld-btn ld-btn-ink ml-3">Enter Nexora <ArrowRight className="h-4 w-4" /></Link>
                    </nav>
                </div>
            </header>

            <main id="main">
                <section className="ld-paper relative overflow-hidden px-5 pb-20 pt-28 sm:px-6 sm:pt-32 lg:pb-24">
                    <Doodle name="atom" className="absolute left-[45%] top-[112px] hidden w-[120px] opacity-70 lg:block" color={INKS.iris.main} />
                    <div className="relative mx-auto grid max-w-7xl items-center gap-x-14 gap-y-14 lg:grid-cols-[1.04fr_.96fr]">
                        <div>
                            <h1 className="font-display text-[46px] font-semibold leading-[1.02] tracking-[-.028em] sm:text-[64px] lg:text-[74px]" style={{ color: INK }}>
                                One command center.
                                <br />
                                <em style={{ color: SEAL }}>Every moving part in sync.</em>
                            </h1>
                            <p className="mt-7 max-w-[34rem] text-[18px] leading-[1.7]" style={{ color: INK_SOFT }}>
                                Attendance, timetable, question papers, OMR results, student records and parent messages. One system for coaching institutes and schools.
                            </p>
                            <div className="mt-9 flex flex-wrap gap-3">
                                <Link href="/auth/signin" className="ld-btn ld-btn-ink ld-btn-lg">Open Command Center <ArrowRight className="h-[18px] w-[18px]" /></Link>
                                <a href="#inside" className="ld-btn ld-btn-line ld-btn-lg">Look inside</a>
                            </div>
                        </div>
                        <HeroScene />
                    </div>
                </section>

                <section className="border-y" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <dl className="mx-auto grid max-w-7xl grid-cols-2 px-5 pt-10 sm:px-6 lg:grid-cols-4">
                        {STATS.map(([value, label]) => (
                            <div key={label} className="flex flex-col-reverse px-3 pb-6 text-center">
                                <dt className="mt-1 text-[14px] font-medium" style={{ color: INK_SOFT }}>{label}</dt>
                                <dd className="font-display text-[44px] font-semibold leading-none tabular-nums sm:text-[54px]" style={{ color: INK }} data-count={value}>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <PhotoRibbon />
                </section>

                <DeviceShowcase />

                <section id="system" className="ld-paper relative scroll-mt-16 overflow-hidden px-5 py-24 sm:px-6 lg:py-32">
                    <Doodle name="book" className="absolute left-[4%] top-20 hidden w-[170px] opacity-70 xl:block" color={INKS.seal.main} />
                    <Doodle name="flask" className="absolute right-[5%] top-16 hidden w-[112px] opacity-70 xl:block" color={INKS.peacock.main} />
                    <div className="relative mx-auto max-w-7xl">
                        <div data-reveal className="mx-auto mb-14 max-w-3xl text-center">
                            <h2 className="font-display text-balance text-[36px] font-semibold leading-tight sm:text-[52px]" style={{ color: INK }}>Everything reports to <em style={{ color: SEAL }}>one Command Center</em></h2>
                            <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed" style={{ color: INK_SOFT }}>Tap any part of the institute to see what it shares with the rest.</p>
                        </div>
                        <div data-reveal><SystemMap /></div>
                    </div>
                </section>

                <section id="workflows" className="relative scroll-mt-16 overflow-hidden border-y py-24 lg:py-32" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-[1328px] px-5 sm:px-6">
                        <h2 data-reveal className="font-display mb-16 max-w-3xl text-balance text-[36px] font-semibold leading-tight sm:text-[52px]" style={{ color: INK }}>Each job finishes where the next one begins</h2>
                        <div className="space-y-24 lg:space-y-32">
                            {WORKFLOWS.map((flow, index) => {
                                const ink = INKS[flow.ink];
                                const Icon = flow.icon;
                                const flip = index % 2 === 1;
                                return (
                                    <article key={flow.label} className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-2">
                                        <div data-reveal className={flip ? "lg:order-2" : ""}>
                                            <p className="flex items-center gap-3 text-[15px] font-bold" style={{ color: ink.main }}>
                                                <span className="grid h-10 w-10 place-items-center rounded-[8px] text-white" style={{ backgroundColor: ink.main }}><Icon className="h-5 w-5" /></span>
                                                {flow.label}
                                            </p>
                                            <h3 className="font-display mt-5 text-balance text-[30px] font-semibold leading-[1.15] sm:text-[40px]" style={{ color: INK }}>{flow.title}</h3>
                                            <p className="mt-5 max-w-[34rem] text-[17px] leading-[1.75]" style={{ color: INK_SOFT }}>{flow.body}</p>
                                            <ol className="mt-7 grid gap-2.5 sm:grid-cols-2">
                                                {flow.steps.map((step, stepIndex) => (
                                                    <li key={step} className="flex items-center gap-3 rounded-[8px] border px-4 py-3 text-[14px] font-bold" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD, color: INK }}>
                                                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] text-white" style={{ backgroundColor: ink.main }}>{stepIndex + 1}</span>
                                                        {step}
                                                    </li>
                                                ))}
                                            </ol>
                                        </div>
                                        <div data-reveal className={`ld-shot ${flip ? "lg:order-1" : ""}`} data-flip={flip}>
                                            <div className="ld-shot-photo"><Photo id={flow.photo} sizes="(min-width: 1024px) 780px, 130vw" position={flow.position} /></div>
                                            <StopDemo id={flow.demo} />
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section id="day" className="ld-paper relative scroll-mt-16 pt-24 lg:pt-32">
                    <Doodle name="bell" className="absolute right-[8%] top-24 hidden w-[132px] opacity-80 lg:block" color={INKS.marigold.main} />
                    <div className="mx-auto max-w-[1328px] px-5 sm:px-6">
                        <div data-reveal>
                            <h2 className="font-display max-w-2xl text-balance text-[36px] font-semibold leading-tight sm:text-[52px]" style={{ color: INK }}>A day on Nexora, <em style={{ color: SEAL }}>from first bus to last message</em></h2>
                            <p className="mt-4 max-w-xl text-[17px] leading-relaxed" style={{ color: INK_SOFT }}>Scroll and watch the clock.</p>
                        </div>
                    </div>
                    <DayTour />
                </section>

                <section id="tools" className="relative scroll-mt-16 border-t px-5 py-24 sm:px-6 lg:py-32" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT_DEEP }}>
                    <div className="mx-auto max-w-7xl">
                        <h2 data-reveal className="font-display max-w-3xl text-balance text-[36px] font-semibold leading-tight sm:text-[52px]" style={{ color: INK }}>A workspace for every responsibility</h2>

                        <div className="mt-10 flex flex-col gap-2 rounded-[10px] border p-2 sm:flex-row" role="group" aria-label="Choose a work area" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                            {APP_LANES.map((item) => {
                                const ink = INKS[LANE_INK[item.id]];
                                const active = item.id === selectedLane;
                                return (
                                    <button key={item.id} type="button" aria-pressed={active} onClick={() => setSelectedLane(item.id)} className="flex min-h-[56px] flex-1 items-center justify-between rounded-[7px] px-5 py-3 text-left transition" style={{ backgroundColor: active ? ink.main : "transparent", color: active ? "#fff" : INK }}>
                                        <span className="text-[15px] font-bold">{item.label}</span>
                                        <span className="text-[13px] font-medium opacity-80">{listedInLane(item.id).length} tools</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-4 overflow-hidden rounded-[14px] border" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                            <div className="relative h-[200px] overflow-hidden sm:h-[250px]">
                                {APP_LANES.map((item) => (
                                    <div key={item.id} className="ld-map-photo" data-active={item.id === selectedLane}>
                                        <Photo id={LANE_PHOTO[item.id].id} sizes="(min-width: 1280px) 1280px, 100vw" position={LANE_PHOTO[item.id].position} decorative />
                                    </div>
                                ))}
                                <div className="absolute inset-0" style={{ background: "linear-gradient(90deg,rgba(17,27,50,.9),rgba(17,27,50,.55) 45%,rgba(17,27,50,.05))" }} />
                                <div className="absolute bottom-0 left-0 max-w-md p-6 text-white sm:p-8">
                                    <p className="font-display text-[28px] font-semibold leading-tight">{lane.label}</p>
                                    <p className="mt-1.5 text-[15px] leading-relaxed text-white/90">{lane.description}</p>
                                </div>
                            </div>
                            <ul key={lane.id} className="grid gap-3 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-3">
                                {listedInLane(lane.id).map((app) => (
                                    <li key={app.id} className="flex items-start gap-3.5 rounded-[10px] border p-4 transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_40px_-28px_rgba(23,35,63,.6)]" style={{ borderColor: PARCHMENT_LINE, backgroundColor: PARCHMENT }}>
                                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px]" style={{ backgroundColor: laneInk.soft, color: laneInk.main }}><AppIcon appId={app.id} className="h-5 w-5" /></span>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-bold" style={{ color: INK }}>{app.name}</p>
                                            {app.status === "planned" && <p className="mt-0.5 text-[12.5px] font-bold" style={{ color: laneInk.main }}>Built on request</p>}
                                            <p className="mt-1 text-[13.5px] leading-relaxed" style={{ color: INK_SOFT }}>{app.description}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </section>

                <section className="ld-close px-5 pt-24 sm:px-6 md:py-32 lg:py-44">
                    <div className="ld-close-photo"><Photo id="misty" sizes="100vw" position="62% 60%" /></div>
                    <div data-reveal className="relative mx-auto max-w-7xl text-white">
                        <h2 className="font-display max-w-[13ch] text-[42px] font-semibold leading-[1.05] tracking-[-.02em] sm:text-[66px]">They walk in to learn. <em className="text-[#F0C462]">Nexora handles the rest.</em></h2>
                        <p className="mt-6 max-w-md text-[17px] leading-relaxed text-white/90">Sign in with the account your institute gave you, or continue with Google.</p>
                        <Link href="/auth/signin" className="ld-btn ld-btn-gold ld-btn-lg mt-8">Enter Nexora <ArrowRight className="h-[18px] w-[18px]" /></Link>
                    </div>
                </section>
            </main>

            <footer className="px-5 py-10 sm:px-6" style={{ backgroundColor: PARCHMENT }}>
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6">
                    <BrandMark />
                    <p className="text-[13.5px]" style={{ color: INK_SOFT }}>© 2026 Sigma Fusion. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
