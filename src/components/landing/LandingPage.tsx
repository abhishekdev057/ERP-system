"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ClipboardCheck, MessageSquare, Users } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { HeroStage } from "@/components/landing/HeroStage";
import { Photo } from "@/components/landing/Photo";
import { StartSection } from "@/components/landing/StartSection";
import { StopDemo, type DemoId } from "@/components/landing/StopDemo";
import { SystemMap } from "@/components/landing/SystemMap";
import { TrustSection } from "@/components/landing/TrustSection";
import { CARD, INK, INKS, INK_SOFT, LANE_INK, PARCHMENT, PARCHMENT_LINE, type InkName } from "@/components/landing/inks";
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
    demo: DemoId;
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
        ink: "marigold",
        label: "Keep parents informed",
        title: "Results and notices reach parents where they already look.",
        body: "Send a notice, a result or a file on WhatsApp and Telegram. When a parent replies on WhatsApp, the message lands in one inbox that your whole office can answer from.",
        steps: ["Write the notice", "Add the numbers", "Send", "Answer replies"],
        photo: "parent",
        position: "50% 32%",
        demo: "parents",
        icon: MessageSquare,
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

const NAV_LINKS = [["#trust", "Safety"], ["#workflows", "How it works"], ["#tools", "All tools"], ["#start", "Getting started"]];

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
                <div className="ld-wrap flex h-[72px] items-center justify-between">
                    <Link href="/" aria-label="Nexora home"><BrandMark /></Link>
                    <nav className="flex items-center" aria-label="Main">
                        {NAV_LINKS.map(([href, label]) => (
                            <a key={href} href={href} className="ld-nav-link">{label}</a>
                        ))}
                        <Link href="/auth/signin" className="ld-btn ld-btn-ink ml-4">Sign in</Link>
                    </nav>
                </div>
            </header>

            <main id="main">
                <section className="ld-hero">
                    <div className="ld-wrap ld-hero-copy">
                        <h1>Run your whole institute from one place.</h1>
                        <div>
                            <p>Attendance, timetables, question papers, OMR results, fees and parent messages, kept together for schools, colleges and coaching institutes.</p>
                            <div className="mt-7 flex flex-wrap gap-3">
                                <Link href="/auth/signin" className="ld-btn ld-btn-ink ld-btn-lg">Sign in to Nexora <ArrowRight className="h-[18px] w-[18px]" /></Link>
                                <a href="#trust" className="ld-btn ld-btn-line ld-btn-lg">How your data is kept safe</a>
                            </div>
                        </div>
                    </div>
                    <HeroStage />
                </section>

                <TrustSection />

                <section id="workflows" className="ld-section ld-section-deep">
                    <div className="ld-wrap">
                        <h2 data-reveal className="ld-h2 mb-14 max-w-3xl">Each job finishes where the next one begins</h2>
                        <div className="space-y-20 lg:space-y-28">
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
                                            <ol className="ld-flow-steps" style={{ "--ink": ink.main } as CSSProperties}>
                                                {flow.steps.map((step) => <li key={step}>{step}</li>)}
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

                <section id="system" className="ld-section">
                    <div className="ld-wrap">
                        <div data-reveal className="mx-auto mb-14 max-w-3xl text-center">
                            <h2 className="ld-h2">Everything reports to one Command Center</h2>
                            <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed" style={{ color: INK_SOFT }}>Tap any part of the institute to see what it shares with the rest.</p>
                        </div>
                        <div data-reveal><SystemMap /></div>
                    </div>
                </section>

                <section id="tools" className="ld-section !pt-0">
                    <div className="ld-wrap">
                        <h2 data-reveal className="ld-h2 max-w-3xl">A workspace for every responsibility</h2>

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

                <StartSection />

                <section className="ld-close">
                    <div className="ld-close-photo"><Photo id="reader" sizes="100vw" position="60% 34%" /></div>
                    <div data-reveal className="ld-wrap">
                        <h2>Take tomorrow’s roll call in Nexora.</h2>
                        <p>Sign in with the account your institute gave you, or continue with Google.</p>
                        <Link href="/auth/signin" className="ld-btn ld-btn-gold ld-btn-lg mt-8">Sign in to Nexora <ArrowRight className="h-[18px] w-[18px]" /></Link>
                    </div>
                </section>
            </main>

            <footer className="ld-footer">
                <div className="ld-wrap">
                    <BrandMark />
                    <nav aria-label="Footer">
                        {NAV_LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
                        <Link href="/auth/signin">Sign in</Link>
                    </nav>
                    <p className="ld-legal">© 2026 Sigma Fusion. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
