import type { ComponentType, CSSProperties, ReactNode } from "react";
import { Check, FileText, Instagram, Facebook, Youtube, Bus } from "lucide-react";
import type { DayStopId } from "@/components/landing/day-stops";

// Small working-looking samples of each tool. They are illustrations, so the
// whole block is hidden from assistive tech; the text beside them says it all.
// `--i` staggers the entrance of each row (see landing.css).
const step = (index: number) => ({ "--i": index }) as CSSProperties;

function Panel({ title, meta, children }: { title: string; meta?: ReactNode; children: ReactNode }) {
    return (
        <div className="ld-demo" aria-hidden="true">
            <div className="ld-demo-head">
                <span>{title}</span>
                {meta && <span className="ld-demo-meta">{meta}</span>}
            </div>
            {children}
        </div>
    );
}

function BusDemo() {
    const stops = ["Station Road", "Gandhi Chowk", "Civil Lines", "Campus"];
    return (
        <Panel title="Route 2, morning" meta={<><Bus className="h-3.5 w-3.5" /> 16 riders</>}>
            <div className="ld-route">
                <span className="ld-route-line"><span /></span>
                {stops.map((stop, index) => (
                    <span key={stop} className="ld-route-stop ld-step" style={step(index * 3)}>
                        <i />
                        {stop}
                    </span>
                ))}
            </div>
        </Panel>
    );
}

const MARKS: Record<number, "A" | "L"> = { 6: "A", 13: "L", 17: "A" };

function AttendanceDemo() {
    return (
        <Panel title="Batch A, 24 students" meta="21 present, 2 absent, 1 late">
            <div className="ld-roll">
                {Array.from({ length: 24 }, (_, index) => {
                    const mark = MARKS[index] || "P";
                    return (
                        <span key={index} data-mark={mark} className="ld-step" style={step(index * 0.5)}>
                            <small>{index + 1}</small>
                            {mark}
                        </span>
                    );
                })}
            </div>
        </Panel>
    );
}

function BoardDemo() {
    return (
        <Panel title="Board 4: Projectile motion" meta="Saved">
            <svg viewBox="0 0 400 150" className="ld-board">
                <path pathLength={1} className="ld-draw" style={step(0)} d="M34 128 H372 M34 128 V18" stroke="#17233F" />
                <path pathLength={1} className="ld-draw" style={step(4)} d="M34 128 C 110 2, 232 2, 312 128" stroke="#A6392C" strokeWidth="3.5" />
                <path pathLength={1} className="ld-draw" style={step(9)} d="M34 128 L88 58 M88 58 l-13 6 M88 58 l-3 14" stroke="#41508F" />
                <path pathLength={1} className="ld-draw" style={step(12)} d="M173 38 V128" stroke="#C1861F" strokeDasharray="none" />
                <g className="ld-step" style={step(14)} fontFamily="var(--font-display), Georgia, serif" fontStyle="italic" fontSize="17" fill="#17233F">
                    <text x="62" y="52">u</text>
                    <text x="62" y="122">θ</text>
                    <text x="182" y="88">H</text>
                    <text x="268" y="34">R = u² sin 2θ / g</text>
                </g>
            </svg>
        </Panel>
    );
}

function PaperDemo() {
    const rows = [
        ["Q1", "Which gas is released during photosynthesis?"],
        ["Q2", "प्रकाश संश्लेषण में कौन-सी गैस निकलती है?"],
        ["Q3", "Name the green pigment found in leaves."],
    ];
    return (
        <Panel title="Chapter 6.pdf" meta="3 questions found">
            <ul className="ld-rows">
                {rows.map(([label, text], index) => (
                    <li key={label} className="ld-step" style={step(index * 4)}>
                        <b>{label}</b>
                        <span lang={index === 1 ? "hi" : undefined}>{text}</span>
                        <Check className="h-4 w-4 text-forest" />
                    </li>
                ))}
            </ul>
            <div className="ld-chips ld-step" style={step(13)}>
                <span><FileText className="h-3.5 w-3.5" /> Word</span>
                <span><FileText className="h-3.5 w-3.5" /> PDF</span>
            </div>
        </Panel>
    );
}

function OmrDemo() {
    // [filled option, correct option] for eight questions
    const answers = [[1, 1], [3, 3], [0, 0], [2, 1], [2, 2], [0, 0], [3, 3], [1, 1]];
    return (
        <Panel title="Sheet 12 of 40" meta="7 of 8 correct">
            <div className="ld-omr">
                {answers.map(([filled, correct], row) => (
                    <div key={row}>
                        <b>{row + 1}</b>
                        {["A", "B", "C", "D"].map((option, index) => (
                            <span
                                key={option}
                                className={index === filled || index === correct ? "ld-step" : undefined}
                                style={step(row * 1.6)}
                                data-state={index === filled ? (filled === correct ? "right" : "wrong") : index === correct ? "key" : undefined}
                            >
                                {option}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </Panel>
    );
}

function DeskDemo() {
    return (
        <Panel title="Student record" meta="Class 11, Batch A">
            <div className="ld-fee">
                <span>Fees received</span>
                <b>₹30,000 of ₹40,000</b>
                <i><em /></i>
            </div>
            <ul className="ld-rows">
                {[
                    ["12 Dec", "Parent called about the winter timetable"],
                    ["18 Dec", "Transfer certificate added to documents"],
                    ["Today", "Remind about the last instalment"],
                ].map(([when, text], index) => (
                    <li key={when} className="ld-step" style={step(4 + index * 4)}>
                        <b className="!w-14">{when}</b>
                        <span>{text}</span>
                    </li>
                ))}
            </ul>
        </Panel>
    );
}

function PublishDemo() {
    return (
        <Panel title="This week" meta="3 posts planned">
            <ul className="ld-rows">
                {[
                    { icon: Youtube, name: "Motion in one shot", when: "Fri, 6:00 pm" },
                    { icon: Instagram, name: "Topper announcement", when: "Sat, 11:00 am" },
                    { icon: Facebook, name: "New batch admission", when: "Sun, 9:00 am" },
                ].map(({ icon: Icon, name, when }, index) => (
                    <li key={name} className="ld-step" style={step(index * 4)}>
                        <Icon className="h-4 w-4 shrink-0 text-ink" />
                        <span>{name}</span>
                        <em>{when}</em>
                    </li>
                ))}
            </ul>
        </Panel>
    );
}

function ParentsDemo() {
    return (
        <Panel title="WhatsApp" meta="Sent to Batch A parents">
            <div className="ld-chat">
                <p className="ld-step" style={step(0)}>
                    <span className="ld-file"><FileText className="h-4 w-4" /> Unit test 3 results.pdf</span>
                    Unit test 3 results are out. The next test is on Monday.
                </p>
                <p className="ld-step" data-from="parent" style={step(9)} lang="hi">
                    धन्यवाद सर, मिल गया।
                </p>
            </div>
        </Panel>
    );
}

const DEMOS: Record<DayStopId, ComponentType> = {
    bus: BusDemo,
    attendance: AttendanceDemo,
    teach: BoardDemo,
    paper: PaperDemo,
    omr: OmrDemo,
    desk: DeskDemo,
    publish: PublishDemo,
    parents: ParentsDemo,
};

export function StopDemo({ id }: { id: DayStopId }) {
    const Demo = DEMOS[id];
    return <Demo />;
}
