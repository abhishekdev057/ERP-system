import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Shared building blocks for the System Admin screens.
 *
 * Everything here is server-safe (no hooks), so both server pages
 * (institutes, users) and client pages (dashboard, app requests) render the
 * same header, panels, pills and stat tiles in the ink/parchment/marigold
 * ledger palette instead of each page hand-rolling slate/emerald/rose styles.
 */

export type AdminTone = "neutral" | "brand" | "ok" | "warn" | "danger" | "info";

const PILL_TONES: Record<AdminTone, string> = {
    neutral: "border-parchment-line bg-parchment-card text-ink-soft",
    brand: "border-marigold-200 bg-marigold-50 text-marigold-700",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warn: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-seal-200 bg-seal-50 text-seal-700",
    info: "border-iris/20 bg-iris-soft text-iris",
};

const ICON_TONES: Record<AdminTone, string> = {
    neutral: "bg-parchment-deep text-ink",
    brand: "bg-marigold-50 text-marigold-700",
    ok: "bg-emerald-50 text-emerald-700",
    warn: "bg-amber-50 text-amber-700",
    danger: "bg-seal-50 text-seal-600",
    info: "bg-iris-soft text-iris",
};

const ACCENTS: Record<AdminTone, string> = {
    neutral: "#E4D6B8",
    brand: "#C1861F",
    ok: "#059669",
    warn: "#D97706",
    danger: "#A6392C",
    info: "#41508F",
};

const METER_TONES: Record<AdminTone, string> = {
    neutral: "bg-ink-soft",
    brand: "bg-marigold-500",
    ok: "bg-emerald-500",
    warn: "bg-amber-500",
    danger: "bg-seal-500",
    info: "bg-iris",
};

export function AdminHeader({
    icon: Icon,
    eyebrow = "System administration",
    title,
    description,
    meta,
    actions,
}: {
    icon: LucideIcon;
    eyebrow?: string;
    title: string;
    description?: ReactNode;
    meta?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <header className="page-header">
            <div className="min-w-0">
                <span className="eyebrow inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {eyebrow}
                </span>
                <h1 className="heading-xl mt-2">{title}</h1>
                {description ? <p className="max-w-3xl">{description}</p> : null}
                {meta ? <div className="mt-4 flex flex-wrap items-center gap-2">{meta}</div> : null}
            </div>
            {actions ? <div>{actions}</div> : null}
        </header>
    );
}

const BANNER_PHOTOS = {
    "marine-drive": "50% 52%",
    university: "50% 34%",
    "city-roads": "50% 62%",
    "csmt-square": "50% 40%",
};

/** Photo header for the system-admin pages (styles in app/admin/admin.css). */
export function AdminBanner({
    photo,
    title,
    description,
    actions,
    stats = [],
}: {
    photo: keyof typeof BANNER_PHOTOS;
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    stats?: Array<{ label: string; value: ReactNode }>;
}) {
    return (
        <header className="adm-banner">
            {/* eslint-disable-next-line @next/next/no-img-element -- already-resized local webp */}
            <img
                src={`/admin/${photo}-900.webp`}
                srcSet={`/admin/${photo}-900.webp 900w, /admin/${photo}-1800.webp 1800w`}
                sizes="(min-width: 1024px) 1480px, 180vw"
                alt=""
                style={{ objectPosition: BANNER_PHOTOS[photo] }}
            />
            <div className="adm-banner-top">
                <div className="min-w-0">
                    <h1>{title}</h1>
                    {description ? <p className="adm-banner-text">{description}</p> : null}
                </div>
                {actions ? <div className="adm-banner-actions">{actions}</div> : null}
            </div>
            {stats.length > 0 ? (
                <dl>
                    {stats.map((stat) => (
                        <div key={stat.label}>
                            <dt>{stat.label}</dt>
                            <dd>{stat.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
        </header>
    );
}

export function Pill({
    tone = "neutral",
    icon: Icon,
    children,
    className,
    title,
}: {
    tone?: AdminTone;
    icon?: LucideIcon;
    children: ReactNode;
    className?: string;
    title?: string;
}) {
    return (
        <span
            title={title}
            className={cn(
                "inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold leading-none",
                PILL_TONES[tone],
                className
            )}
        >
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
            <span className="truncate">{children}</span>
        </span>
    );
}

export function StatusDot({ tone }: { tone: AdminTone }) {
    return (
        <span
            aria-hidden="true"
            className={cn("inline-block h-2 w-2 shrink-0 rounded-full", METER_TONES[tone])}
        />
    );
}

export function StatTile({
    label,
    value,
    hint,
    icon: Icon,
    tone = "brand",
    className,
}: {
    label: string;
    value: ReactNode;
    hint?: ReactNode;
    icon: LucideIcon;
    tone?: AdminTone;
    className?: string;
}) {
    return (
        <div
            className={cn("surface stat-accent-card flex min-w-0 flex-col gap-3 p-4 sm:p-5", className)}
            style={{ "--card-accent": ACCENTS[tone] } as CSSProperties}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] font-semibold leading-5 text-ink-soft">
                    {label}
                </p>
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", ICON_TONES[tone])}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
            </div>
            <div className="min-w-0">
                <p className="truncate font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    {value}
                </p>
                {hint ? <p className="mt-1 truncate text-xs font-medium text-ink-soft">{hint}</p> : null}
            </div>
        </div>
    );
}

export function Panel({
    title,
    description,
    icon: Icon,
    aside,
    children,
    className,
    bodyClassName,
    as: Component = "section",
}: {
    title: ReactNode;
    description?: ReactNode;
    icon?: LucideIcon;
    aside?: ReactNode;
    children: ReactNode;
    className?: string;
    bodyClassName?: string;
    as?: "section" | "article" | "div";
}) {
    return (
        <Component className={cn("surface flex min-w-0 flex-col", className)}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-parchment-line px-4 py-4 sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                    {Icon ? (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-parchment-line bg-parchment text-ink">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                    ) : null}
                    <div className="min-w-0">
                        <h2 className="text-base font-bold leading-tight text-ink">{title}</h2>
                        {description ? (
                            <p className="mt-1 text-xs leading-5 text-ink-soft">{description}</p>
                        ) : null}
                    </div>
                </div>
                {aside ? <div className="flex flex-wrap items-center gap-2">{aside}</div> : null}
            </div>
            <div className={cn("flex-1 p-4 sm:p-5", bodyClassName)}>{children}</div>
        </Component>
    );
}

/** Inset tile used inside panels for a single metric. */
export function MetricCard({
    label,
    icon: Icon,
    value,
    sub,
    children,
    className,
}: {
    label: string;
    icon?: LucideIcon;
    value: ReactNode;
    sub?: ReactNode;
    children?: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("flex min-w-0 flex-col rounded-xl border border-parchment-line bg-parchment/60 p-4", className)}>
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
                {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                {label}
            </p>
            <p className="mt-2 truncate text-xl font-bold leading-tight text-ink">{value}</p>
            {sub ? <div className="mt-1 text-xs text-ink-soft">{sub}</div> : null}
            {children}
        </div>
    );
}

export function Meter({
    percent,
    tone = "brand",
    label,
}: {
    percent: number;
    tone?: AdminTone;
    label?: string;
}) {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
    return (
        <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-parchment-deep"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clamped)}
            aria-label={label}
        >
            <div
                className={cn("h-full rounded-full transition-[width] duration-500", METER_TONES[tone])}
                style={{ width: `${clamped}%` }}
            />
        </div>
    );
}

/** Compact label/value list; collapses to one column on very small screens. */
export function KeyValueGrid({
    items,
    columns = 2,
}: {
    items: Array<{ label: string; value: ReactNode }>;
    columns?: 2 | 3 | 4;
}) {
    return (
        <dl
            className={cn(
                "grid grid-cols-2 gap-x-4 gap-y-3",
                columns === 3 && "sm:grid-cols-3",
                columns === 4 && "sm:grid-cols-4"
            )}
        >
            {items.map((item) => (
                <div key={item.label} className="min-w-0">
                    <dt className="truncate text-[13px] text-ink-soft">
                        {item.label}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-bold text-ink">{item.value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] font-semibold text-ink-soft">{children}</p>
            {aside}
        </div>
    );
}

export function AdminEmpty({
    icon: Icon,
    title,
    description,
    children,
}: {
    icon: LucideIcon;
    title: string;
    description?: string;
    children?: ReactNode;
}) {
    return (
        <div className="grid place-items-center rounded-2xl border border-dashed border-parchment-line bg-parchment-card px-6 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-parchment-deep text-ink-soft">
                <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-bold text-ink">{title}</p>
            {description ? (
                <p className="mt-1 max-w-sm text-xs leading-5 text-ink-soft">{description}</p>
            ) : null}
            {children ? <div className="mt-4">{children}</div> : null}
        </div>
    );
}

export function DatabaseUnavailable({ retryHref }: { retryHref: string }) {
    return (
        <div className="surface flex max-w-lg flex-col items-start gap-4 p-6">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-seal-50 text-seal-600">
                <WifiOff className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
                <p className="text-base font-bold text-ink">Database unreachable</p>
                <p className="mt-1.5 text-sm leading-6 text-ink-soft">
                    The server could not connect to the database right now. This is usually a temporary
                    network issue — refresh in a moment.
                </p>
            </div>
            <a href={retryHref} className="btn btn-secondary">
                Try again
            </a>
        </div>
    );
}

/** Shared form-field primitives so every admin form uses one label/input rhythm. */
export function Field({
    label,
    hint,
    children,
    className,
    htmlFor,
}: {
    label: string;
    hint?: ReactNode;
    children: ReactNode;
    className?: string;
    htmlFor?: string;
}) {
    return (
        <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
            <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink">
                {label}
            </label>
            {children}
            {hint ? <p className="text-xs leading-5 text-ink-soft">{hint}</p> : null}
        </div>
    );
}

// Deliberately NOT using the global `.input` class: globals.css defines its
// padding outside any cascade layer, so it overrides Tailwind padding
// utilities (icons overlapped placeholders, select text was clipped).
export const adminInputClass =
    "h-10 w-full rounded-[10px] border border-parchment-line bg-white px-3 text-sm text-ink outline-none";

export function formatAdminDate(value: string | Date) {
    const date = typeof value === "string" ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
