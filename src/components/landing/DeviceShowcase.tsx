"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, CalendarCheck2, CalendarDays, FileSearch, GraduationCap, MessageSquare, ScanLine, Sparkles } from "lucide-react";
import { Photo } from "@/components/landing/Photo";
import { StopDemo } from "@/components/landing/StopDemo";
import type { DayStopId } from "@/components/landing/day-stops";

const SCREENS: Array<{ id: DayStopId; tab: string; title: string; note: string }> = [
    { id: "attendance", tab: "Attendance", title: "Attendance", note: "Mark who is missing, then mark the rest present in one tap." },
    { id: "paper", tab: "Question papers", title: "Question Extractor", note: "Questions picked out of a PDF, in both languages." },
    { id: "omr", tab: "OMR results", title: "OMR Evaluation", note: "Wrong answers and the correct key, side by side." },
    { id: "desk", tab: "Student record", title: "Students Hub", note: "Fees and past conversations in one place." },
];

const SIDEBAR = [
    { icon: CalendarCheck2, label: "Attendance", screen: "attendance" },
    { icon: CalendarDays, label: "Timetable" },
    { icon: GraduationCap, label: "Students", screen: "desk" },
    { icon: ScanLine, label: "OMR", screen: "omr" },
    { icon: FileSearch, label: "Extractor", screen: "paper" },
    { icon: BookOpen, label: "Books" },
    { icon: Sparkles, label: "Media Studio" },
    { icon: MessageSquare, label: "WhatsApp" },
];

const PERIODS = [
    ["8:00", "Physics", "Room 2"],
    ["9:00", "Chemistry", "Room 2"],
    ["10:15", "Biology", "Lab"],
    ["11:15", "Hindi", "Room 5"],
];

export function DeviceShowcase() {
    const [active, setActive] = useState(0);
    const [auto, setAuto] = useState(false);
    const sectionRef = useRef<HTMLElement>(null);
    const screen = SCREENS[active];

    // Rotate through the screens while the section is visible, until someone picks one.
    useEffect(() => {
        const section = sectionRef.current;
        if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (section.dataset.picked !== "true") setAuto(entry.isIntersecting);
        }, { threshold: 0.35 });
        observer.observe(section);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!auto) return;
        const timer = window.setInterval(() => setActive((index) => (index + 1) % SCREENS.length), 4600);
        return () => window.clearInterval(timer);
    }, [auto]);

    const pick = (index: number) => {
        if (sectionRef.current) sectionRef.current.dataset.picked = "true";
        setAuto(false);
        setActive(index);
    };

    return (
        <section id="inside" ref={sectionRef} className="ld-devices">
            <div className="ld-devices-bg">
                <Photo id="brickLibrary" sizes="100vw" position="50% 40%" decorative />
            </div>

            <div className="relative mx-auto max-w-[1328px] px-5 sm:px-6">
                <div data-reveal className="mx-auto max-w-3xl text-center text-white">
                    <h2 className="font-display text-balance text-[36px] font-semibold leading-tight sm:text-[52px]">Open the laptop. <em className="text-[#F0C462]">The whole institute is there.</em></h2>
                    <p className="mx-auto mt-4 max-w-xl text-[16px] leading-relaxed text-white/85">The office works on a computer, parents read it on a phone. Pick a screen to look inside.</p>
                </div>

                <div className="ld-tabs" role="group" aria-label="Choose a screen">
                    {SCREENS.map((item, index) => (
                        <button key={item.id} type="button" aria-pressed={index === active} onClick={() => pick(index)}>{item.tab}</button>
                    ))}
                </div>

                <div className="ld-stand">
                    <div className="ld-laptop" aria-hidden="true">
                        <div className="ld-lid">
                            <i className="ld-camera" />
                            <div className="ld-screen">
                                <aside>
                                    <p><b>N</b> Nexora</p>
                                    {SIDEBAR.map(({ icon: Icon, label, screen: target }) => (
                                        <span key={label} data-active={target === screen.id}><Icon className="h-[15px] w-[15px]" />{label}</span>
                                    ))}
                                </aside>
                                <div className="ld-window">
                                    <header>
                                        <div>
                                            <strong>{screen.title}</strong>
                                            <small>{screen.note}</small>
                                        </div>
                                        <em>Sample data</em>
                                    </header>
                                    <div key={screen.id} className="ld-window-body" data-autoplay>
                                        <StopDemo id={screen.id} />
                                    </div>
                                </div>
                                <div className="ld-rail">
                                    <strong>Today</strong>
                                    {PERIODS.map(([time, subject, room], index) => (
                                        <p key={time} data-now={index === 1}><b>{time}</b><span>{subject}<small>{room}</small></span></p>
                                    ))}
                                </div>
                                <div className="ld-glare" />
                            </div>
                        </div>
                        <div className="ld-base"><i /></div>
                    </div>

                    <div className="ld-phone" aria-hidden="true">
                        <div className="ld-phone-screen">
                            <div className="ld-phone-bar"><span>8:04</span><i /><span>4G</span></div>
                            <div className="hidden md:block">
                                <div className="ld-phone-head"><b>B</b> Batch A parents</div>
                                <StopDemo id="parents" />
                            </div>
                            <div className="md:hidden" key={screen.id} data-autoplay>
                                <div className="ld-phone-head"><b>N</b> {screen.title}</div>
                                <StopDemo id={screen.id} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
