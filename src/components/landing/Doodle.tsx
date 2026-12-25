import type { CSSProperties } from "react";

// Pen-and-ink margin drawings, like the ones in the back of a school register.
// Each stroke draws itself when the drawing scrolls into view.
const DRAWINGS = {
    atom: {
        box: "0 0 120 120",
        strokes: [
            "M60 22c12 0 20 17 20 38s-8 38-20 38-20-17-20-38 8-38 20-38Z",
            "M27 41c6-10 25-9 43 1s29 27 23 37-25 9-43-1-29-27-23-37Z",
            "M93 41c-6-10-25-9-43 1S21 69 27 79s25 9 43-1 29-27 23-37Z",
            "M60 55a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z",
        ],
    },
    book: {
        box: "0 0 150 110",
        strokes: [
            "M75 30C62 18 36 15 12 20v66c24-5 50-2 63 10 13-12 39-15 63-10V20c-24-5-50-2-63 10Z",
            "M75 30v66",
            "M26 36c12-2 25-1 36 4M26 50c12-2 25-1 36 4M26 64c12-2 25-1 36 4",
            "M124 36c-12-2-25-1-36 4M124 50c-12-2-25-1-36 4",
            "M92 72c6-10 12-10 16 0s10 6 16-4",
        ],
    },
    flask: {
        box: "0 0 110 130",
        strokes: [
            "M42 14h26M46 14v36L16 106c-4 8 0 14 9 14h60c9 0 13-6 9-14L64 50V14",
            "M29 84c10-6 18 5 28 0s16-5 26 0",
            "M46 100a4 4 0 1 0 .1 0M66 94a3 3 0 1 0 .1 0M58 68a2.5 2.5 0 1 0 .1 0",
        ],
    },
    bell: {
        box: "0 0 120 130",
        strokes: [
            "M60 12v12M60 24c-22 0-30 18-30 38 0 16-6 24-12 30h84c-6-6-12-14-12-30 0-20-8-38-30-38Z",
            "M50 92c0 8 4 14 10 14s10-6 10-14",
            "M14 46c-5 8-6 18-3 28M106 46c5 8 6 18 3 28",
        ],
    },
} as const;

export function Doodle({ name, className, color = "#17233F" }: { name: keyof typeof DRAWINGS; className?: string; color?: string }) {
    const drawing = DRAWINGS[name];
    return (
        <svg data-reveal viewBox={drawing.box} className={`ld-doodle ${className || ""}`} aria-hidden="true">
            {drawing.strokes.map((stroke, index) => (
                <path key={stroke} d={stroke} pathLength={1} stroke={color} style={{ "--i": index } as CSSProperties} />
            ))}
        </svg>
    );
}
