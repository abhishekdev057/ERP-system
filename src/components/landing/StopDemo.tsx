import type { ComponentType, CSSProperties, ReactNode } from "react";
import { FileText } from "lucide-react";

export type DemoId = "omr" | "desk" | "parents";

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

function ParentsDemo() {
    return (
        <Panel title="WhatsApp" meta="Sent to parents">
            <div className="ld-chat">
                <p className="ld-step" style={step(0)}>
                    <span className="ld-file"><FileText className="h-4 w-4" /> Unit test 3 results.pdf</span>
                    Unit test 3 results are out. The next test is on Monday.
                </p>
                <p className="ld-step" data-from="parent" style={step(9)} lang="hi">
                    धन्यवाद सर, रिज़ल्ट मिल गया।
                </p>
            </div>
        </Panel>
    );
}

const DEMOS: Record<DemoId, ComponentType> = {
    omr: OmrDemo,
    desk: DeskDemo,
    parents: ParentsDemo,
};

export function StopDemo({ id }: { id: DemoId }) {
    const Demo = DEMOS[id];
    return <Demo />;
}
