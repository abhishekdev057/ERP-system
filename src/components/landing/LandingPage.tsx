import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { AppIcon } from "@/components/apps/AppIcon";
import { DayTour } from "@/components/landing/DayTour";
import { Photo } from "@/components/landing/Photo";
import { ToolDirectory } from "@/components/landing/ToolDirectory";
import { APP_REGISTRY } from "@/lib/app-registry";
import "./landing.css";

const BUILT_ON_REQUEST = APP_REGISTRY.filter((app) => app.status === "planned");

function Brand({ light = false }: { light?: boolean }) {
    return (
        <span className="flex items-center gap-2.5">
            <span className={`grid h-9 w-9 place-items-center rounded-lg font-display text-[18px] font-semibold ${light ? "bg-white text-ink" : "bg-ink text-white"}`}>N</span>
            <span className={`text-[18px] font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}>Nexora</span>
        </span>
    );
}

export function LandingPage() {
    return (
        <div className="ld bg-white text-ink">
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
                Skip to content
            </a>

            <header className="ld-nav">
                <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between px-5 sm:px-8">
                    <Link href="/" aria-label="Nexora home"><Brand /></Link>
                    <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
                        <a href="#day" className="hidden px-4 py-3 text-[15px] font-medium text-ink/75 hover:text-ink md:block">A day on Nexora</a>
                        <a href="#tools" className="hidden px-4 py-3 text-[15px] font-medium text-ink/75 hover:text-ink md:block">All tools</a>
                        <Link href="/auth/signin" className="ld-btn ld-btn-ink">Sign in</Link>
                    </nav>
                </div>
            </header>

            <main id="main">
                <section className="pt-[68px]">
                    <div className="mx-auto grid max-w-[1320px] items-end gap-x-16 gap-y-7 px-5 pb-10 pt-12 sm:px-8 sm:pb-12 sm:pt-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                        <h1 className="text-balance font-display text-[44px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[64px] lg:text-[76px]">
                            Run your whole institute from one place
                        </h1>
                        <div className="lg:pb-2">
                            <p className="max-w-[46ch] text-[18px] leading-[1.6] text-ink/75">
                                Attendance, timetable, question papers, OMR results, student records and parent messages, for coaching institutes and schools.
                            </p>
                            <div className="mt-6 flex flex-wrap items-center gap-3">
                                <Link href="/auth/signin" className="ld-btn ld-btn-ink ld-btn-lg">
                                    Sign in to Nexora <ArrowRight className="h-[18px] w-[18px]" />
                                </Link>
                                <a href="#day" className="ld-btn ld-btn-line ld-btn-lg">
                                    See a day on it <ArrowDown className="h-[18px] w-[18px]" />
                                </a>
                            </div>
                        </div>
                    </div>
                    <div className="ld-hero-photo">
                        <Photo id="hero" sizes="100vw" position="66% 62%" priority />
                    </div>
                </section>

                <section id="day" className="scroll-mt-16 pt-24 lg:pt-36">
                    <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
                        <h2 className="max-w-[17ch] text-balance font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.025em] sm:text-[56px]">
                            One working day, from first bus to last message
                        </h2>
                        <p className="mt-5 max-w-[56ch] text-[18px] leading-[1.6] text-ink/75">
                            Follow the clock to see which part of Nexora your staff would have open, and what it does for them.
                        </p>
                    </div>
                    <DayTour />
                </section>

                <section id="tools" className="scroll-mt-16 bg-marigold-50 py-24 lg:py-32">
                    <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
                        <h2 className="max-w-[20ch] text-balance font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.025em] sm:text-[56px]">
                            Give each person only the tools they need
                        </h2>
                        <p className="mb-9 mt-5 max-w-[58ch] text-[18px] leading-[1.6] text-ink/75">
                            The admin decides who can open what. Pick a role to see an example.
                        </p>
                        <ToolDirectory />

                        <div className="mt-20 grid gap-x-16 gap-y-8 border-t border-ink/20 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                            <div>
                                <h3 className="font-display text-[26px] font-semibold leading-tight">Built for you on request</h3>
                                <p className="mt-3 max-w-[40ch] text-[16px] leading-[1.6] text-ink/75">
                                    Ask for any of these from inside Nexora. Our team makes it for your institute and connects it to your account.
                                </p>
                            </div>
                            <ul className="grid gap-x-12 sm:grid-cols-2">
                                {BUILT_ON_REQUEST.map((app) => (
                                    <li key={app.id} className="flex items-center gap-3.5 border-b border-ink/15 py-4 text-[16px] font-semibold">
                                        <AppIcon appId={app.id} className="h-5 w-5 shrink-0 text-marigold-600" />
                                        {app.name}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </section>

                <section className="bg-ink text-white">
                    <div className="mx-auto grid max-w-[1320px] items-center gap-x-16 gap-y-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:py-28">
                        <div>
                            <h2 className="text-balance font-display text-[38px] font-semibold leading-[1.06] tracking-[-0.025em] sm:text-[54px]">
                                Less time on registers, more time with students
                            </h2>
                            <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.6] text-white/80">
                                Sign in with the account your institute gave you, or continue with Google.
                            </p>
                            <Link href="/auth/signin" className="ld-btn ld-btn-gold ld-btn-lg mt-8">
                                Sign in to Nexora <ArrowRight className="h-[18px] w-[18px]" />
                            </Link>
                        </div>
                        <div className="overflow-hidden rounded-2xl">
                            <Photo id="closing" sizes="(min-width: 1024px) 700px, 100vw" className="block h-auto w-full" />
                        </div>
                    </div>
                    <footer className="border-t border-white/15">
                        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-10 gap-y-5 px-5 py-8 sm:px-8">
                            <Brand light />
                            <p className="text-[14px] text-white/70">© 2026 Sigma Fusion</p>
                        </div>
                    </footer>
                </section>
            </main>
        </div>
    );
}
