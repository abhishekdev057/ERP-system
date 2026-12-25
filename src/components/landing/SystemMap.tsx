"use client";

import { useEffect, useRef, useState } from "react";
import { Command } from "lucide-react";
import { Photo } from "@/components/landing/Photo";
import type { LandingPhotoId } from "@/components/landing/landing-photos";
import { CARD, INK, INKS, INK_SOFT, PARCHMENT_LINE, type InkName } from "@/components/landing/inks";

type SystemNode = {
    id: string;
    label: string;
    description: string;
    ink: InkName;
    photo: LandingPhotoId;
    position?: string;
    gives: string[];
    /** Made for an institute when it asks, rather than ready on day one. */
    onRequest?: boolean;
};

const SYSTEM_NODES: SystemNode[] = [
    { id: "records", label: "Student records", description: "Batch, fees, attendance, documents and conversations stay attached to one student, so nobody rebuilds the story in another file.", ink: "forest", photo: "frontDesk", position: "36% 45%", gives: ["Fees and documents", "Attendance history", "Past conversations"] },
    { id: "teaching", label: "Teaching", description: "Slides, books and the smart whiteboard open from one place, and the board is saved when class ends.", ink: "iris", photo: "smartClass", position: "36% 70%", gives: ["Smart Whiteboard", "Slides", "Books"] },
    { id: "omr", label: "OMR results", description: "Photograph the answer sheets, check the bubbles Nexora is unsure about, and publish the marks.", ink: "seal", photo: "omr", position: "26% 50%", gives: ["Read the sheets", "Review doubtful answers", "Publish marks"] },
    { id: "content", label: "Media", description: "A lesson, result or notice becomes a poster or video with your logo, ready for every channel.", ink: "plum", photo: "studio", position: "46% 40%", gives: ["Create", "Schedule", "Publish"] },
    { id: "parents", label: "Parent messages", description: "Notices and files go out on WhatsApp and Telegram, and WhatsApp replies come back to one inbox.", ink: "marigold", photo: "parent", position: "50% 40%", gives: ["Notices and files", "Campaigns", "Replies in one inbox"] },
    { id: "website", label: "Institute website", description: "Programs, admissions and contact details on your own public site, built from your institute profile.", ink: "peacock", photo: "university", position: "50% 38%", gives: ["Admissions", "Programs", "Contact"], onRequest: true },
    { id: "apps", label: "Teacher and parent apps", description: "Mobile apps that use the same records your office already keeps in Nexora.", ink: "iris", photo: "teacher", position: "62% 30%", gives: ["Timetable and tasks", "Attendance", "Updates for parents"], onRequest: true },
];

// Node centres on a circle, starting at the top, in percent of the square.
const POINTS = SYSTEM_NODES.map((_, index) => {
    const angle = (index / SYSTEM_NODES.length) * Math.PI * 2 - Math.PI / 2;
    return { x: Number((50 + 39 * Math.cos(angle)).toFixed(2)), y: Number((50 + 39 * Math.sin(angle)).toFixed(2)) };
});

export function SystemMap() {
    const [index, setIndex] = useState(0);
    const [auto, setAuto] = useState(false);
    const picked = useRef(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const node = SYSTEM_NODES[index];
    const ink = INKS[node.ink];

    useEffect(() => {
        const root = rootRef.current;
        if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (!picked.current) setAuto(entry.isIntersecting);
        }, { threshold: 0.3 });
        observer.observe(root);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!auto) return;
        const timer = window.setInterval(() => setIndex((current) => (current + 1) % SYSTEM_NODES.length), 3400);
        return () => window.clearInterval(timer);
    }, [auto]);

    return (
        <div ref={rootRef} className="grid items-center gap-10 lg:grid-cols-[1.15fr_.85fr]">
            <div className="ld-map">
                <div className="ld-map-ring ld-orbit" />
                <div className="ld-map-ring ld-map-ring-inner ld-orbit-back" />
                <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
                    {POINTS.map((point, pointIndex) => {
                        const active = pointIndex === index;
                        const path = `M${point.x} ${point.y} L50 50`;
                        return (
                            <g key={SYSTEM_NODES[pointIndex].id}>
                                <path d={path} stroke={active ? ink.main : PARCHMENT_LINE} strokeWidth={active ? 0.7 : 0.4} className="ld-flow" />
                                <circle r={active ? 1.1 : 0.7} fill={INKS[SYSTEM_NODES[pointIndex].ink].main} className="ld-signal" style={{ offsetPath: `path("${path}")`, animationDelay: `${pointIndex * -0.45}s` }} />
                            </g>
                        );
                    })}
                </svg>

                <div className="ld-map-core">
                    <Command className="h-7 w-7" />
                    <p className="font-display mt-2 text-[17px] sm:text-[21px]">Command Center</p>
                </div>

                {SYSTEM_NODES.map((item, itemIndex) => (
                    <button
                        key={item.id}
                        type="button"
                        aria-pressed={itemIndex === index}
                        onClick={() => {
                            picked.current = true;
                            setAuto(false);
                            setIndex(itemIndex);
                        }}
                        className="ld-map-node"
                        style={{ left: `${POINTS[itemIndex].x}%`, top: `${POINTS[itemIndex].y}%`, "--node": INKS[item.ink].main } as React.CSSProperties}
                    >
                        <span><Photo id={item.photo} sizes="260px" position={item.position} decorative /></span>
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="overflow-hidden rounded-[12px] border shadow-[0_30px_70px_-42px_rgba(23,35,63,.65)]" style={{ borderColor: PARCHMENT_LINE, backgroundColor: CARD }}>
                <div className="relative aspect-[16/9] overflow-hidden">
                    {SYSTEM_NODES.map((item, itemIndex) => (
                        <div key={item.id} className="ld-map-photo" data-active={itemIndex === index} aria-hidden={itemIndex !== index}>
                            <Photo id={item.photo} sizes="(min-width: 1024px) 520px, 100vw" position={item.position} decorative={itemIndex !== index} />
                        </div>
                    ))}
                </div>
                <div className="p-6 sm:p-8">
                    <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-display text-[28px] font-semibold leading-tight" style={{ color: INK }}>{node.label}</h3>
                        {node.onRequest && <span className="rounded-full px-3 py-1 text-[12px] font-bold" style={{ backgroundColor: ink.soft, color: ink.main }}>Built on request</span>}
                    </div>
                    <p className="mt-3 min-h-[78px] text-[15px] leading-relaxed" style={{ color: INK_SOFT }}>{node.description}</p>
                    <ul className="mt-5 flex flex-wrap gap-2">
                        {node.gives.map((item) => (
                            <li key={item} className="rounded-[6px] px-3 py-2 text-[13px] font-bold" style={{ backgroundColor: ink.soft, color: INK }}>{item}</li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}
