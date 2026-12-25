import { Check, FileText } from "lucide-react";
import { Photo } from "@/components/landing/Photo";

function Stamp() {
    return (
        <svg viewBox="0 0 140 140" className="ld-stamp" aria-hidden="true">
            <defs>
                <path id="ld-stamp-ring" d="M70 70m-49 0a49 49 0 1 1 98 0a49 49 0 1 1 -98 0" />
            </defs>
            <g fill="none" stroke="#A6392C">
                <circle cx="70" cy="70" r="65" strokeWidth="3.5" />
                <circle cx="70" cy="70" r="38" strokeWidth="1.8" />
            </g>
            <text fill="#A6392C" fontSize="13.5" fontWeight="700" letterSpacing="2.6" fontFamily="var(--font-mono), monospace">
                <textPath href="#ld-stamp-ring">ATTENDANCE TAKEN • NEXORA •</textPath>
            </text>
            <text x="70" y="67" textAnchor="middle" fill="#A6392C" fontSize="19" fontWeight="700" fontFamily="var(--font-display), Georgia, serif">8:07</text>
            <text x="70" y="84" textAnchor="middle" fill="#A6392C" fontSize="11" fontWeight="700" fontFamily="var(--font-mono), monospace">AM</text>
        </svg>
    );
}

/** Real photographs laid out like prints on a desk, with live slips of paper on top. */
export function HeroScene() {
    return (
        <div className="ld-hero">
            <div className="ld-layer ld-hero-main" style={{ "--depth": 5 } as React.CSSProperties}>
                <Photo id="hero" sizes="(min-width: 1024px) 900px, 150vw" position="82% 60%" priority />
            </div>

            <div className="ld-layer ld-print ld-print-omr" style={{ "--depth": 16 } as React.CSSProperties}>
                <Photo id="omr" sizes="240px" position="30% 50%" priority />
            </div>
            <div className="ld-layer ld-print ld-print-parent" style={{ "--depth": 22 } as React.CSSProperties}>
                <Photo id="parent" sizes="220px" position="50% 30%" priority />
            </div>

            <div className="ld-layer ld-slip ld-slip-roll" style={{ "--depth": 30 } as React.CSSProperties} aria-hidden="true">
                <p>Batch A <span>21 of 24 present</span></p>
                <div>
                    {"PPPPPPAPPPPP".split("").map((mark, index) => (
                        <i key={index} data-mark={mark} style={{ animationDelay: `${0.7 + index * 0.09}s` }}>{mark}</i>
                    ))}
                </div>
            </div>

            <div className="ld-layer ld-slip ld-slip-msg" style={{ "--depth": 26 } as React.CSSProperties} aria-hidden="true">
                <FileText className="h-5 w-5 shrink-0" />
                <p>Unit test 3 results.pdf<span>Sent on WhatsApp</span></p>
                <Check className="h-4 w-4 shrink-0" />
            </div>

            <Stamp />
        </div>
    );
}
