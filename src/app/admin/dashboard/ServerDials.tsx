import type { AdminTone } from "@/components/admin/AdminUI";

const TONE_COLOR: Record<AdminTone, string> = {
  neutral: "#5F5843",
  brand: "#C1861F",
  ok: "#2C5E3F",
  warn: "#C1861F",
  danger: "#A6392C",
  info: "#41508F",
};

// The dial covers three quarters of a circle.
const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SWEEP = CIRCUMFERENCE * 0.75;

export type Dial = {
  label: string;
  value: string;
  unit?: string;
  percent: number;
  tone: AdminTone;
  note: string;
  title?: string;
  /** Percent readings since the page was opened, oldest first. */
  history?: number[];
};

function Sparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 3) return null;
  const path = points
    .map((value, index) => `${index ? "L" : "M"}${((index / (points.length - 1)) * 100).toFixed(1)} ${(26 - Math.min(100, value) * 0.24).toFixed(1)}`)
    .join(" ");
  return (
    <svg className="adm-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <path d={path} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function ServerDials({ dials }: { dials: Dial[] }) {
  return (
    <div className="adm-dials">
      {dials.map((dial) => {
        const color = TONE_COLOR[dial.tone];
        const filled = (Math.max(0, Math.min(100, dial.percent)) / 100) * SWEEP;
        return (
          <div key={dial.label} className="adm-dial" title={dial.title}>
            <div className="adm-dial-face">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r={RADIUS} stroke="#EFE4CC" strokeDasharray={`${SWEEP} ${CIRCUMFERENCE}`} />
                <circle cx="50" cy="50" r={RADIUS} stroke={color} strokeDasharray={`${filled} ${CIRCUMFERENCE}`} opacity={filled > 0 ? 1 : 0} />
              </svg>
              <p>
                {dial.value}
                {dial.unit ? <small>{dial.unit}</small> : null}
              </p>
            </div>
            <strong>{dial.label}</strong>
            <span>{dial.note}</span>
            {dial.history ? <Sparkline points={dial.history} color={color} /> : null}
          </div>
        );
      })}
    </div>
  );
}

