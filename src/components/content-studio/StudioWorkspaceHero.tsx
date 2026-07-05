"use client";

import Link from "next/link";

type WorkspaceHeroTheme =
  | "slides"
  | "extractor"
  | "media"
  | "youtube"
  | "whatsapp"
  | "telegram"
  | "instagram"
  | "facebook"
  | "x"
  | "students"
  | "members";

type WorkspaceHeroAction = {
  href: string;
  label: string;
  tone?: "primary" | "secondary" | "ghost";
};

type StudioWorkspaceHeroProps = {
  theme: WorkspaceHeroTheme;
  eyebrow: string;
  title: string;
  description: string;
  highlights: string[];
  actions: WorkspaceHeroAction[];
  compact?: boolean;
  helperText?: string;
};

function WorkspaceArt({
  theme,
  compact = false,
}: {
  theme: WorkspaceHeroTheme;
  compact?: boolean;
}) {
  const baseCard = compact ? "h-[150px] w-[220px]" : "h-[180px] w-[250px]";

  switch (theme) {
    case "slides":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[6deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-cyan-500 to-marigold-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(14,165,233,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Slides
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="col-span-2 h-14 rounded-2xl bg-white/18" />
              <div className="h-14 rounded-2xl bg-white/12" />
              <div className="h-9 rounded-2xl bg-white/18" />
              <div className="col-span-2 h-9 rounded-2xl bg-white/14" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(59,130,246,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Theme Lab
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2">
              <div className="h-8 rounded-2xl bg-cyan-500/20" />
              <div className="h-8 rounded-2xl bg-marigold-500/20" />
              <div className="h-8 rounded-2xl bg-slate-500/20" />
              <div className="h-8 rounded-2xl bg-amber-500/20" />
            </div>
            <div className="mt-3 h-7 rounded-2xl bg-slate-500/20" />
          </div>
        </div>
      );
    case "extractor":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-emerald-500 to-teal-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(13,148,136,0.55)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Extractor
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-2.5 rounded-full bg-white/35" />
              <div className="h-2.5 w-4/5 rounded-full bg-white/25" />
              <div className="h-2.5 w-3/5 rounded-full bg-white/20" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-7 rounded-xl bg-white/16" />
              ))}
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[10deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(5,150,105,0.38)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Review
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-10 rounded-2xl bg-emerald-500/20" />
              <div className="h-10 rounded-2xl bg-teal-500/20" />
              <div className="h-10 rounded-2xl bg-slate-500/20" />
              <div className="h-10 rounded-2xl bg-emerald-500/14" />
            </div>
          </div>
        </div>
      );
    case "media":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[6deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-marigold-400 to-marigold-600 p-4 text-white shadow-[0_30px_70px_-36px_rgba(193,134,31,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Creative
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="h-16 rounded-2xl bg-white/18" />
              <div className="h-16 rounded-2xl bg-white/12" />
              <div className="h-16 rounded-2xl bg-white/18" />
            </div>
            <div className="mt-4 flex gap-2">
              <div className="h-8 flex-1 rounded-2xl bg-white/16" />
              <div className="h-8 flex-1 rounded-2xl bg-white/16" />
            </div>
          </div>
          <div className="absolute right-3 top-4 h-28 w-36 rotate-[9deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(193,134,31,0.32)]">
            <div className="h-full rounded-[20px] bg-gradient-to-br from-marigold-400/20 to-marigold-600/20 p-3">
              <div className="h-10 rounded-2xl bg-gradient-to-r from-fuchsia-500/40 to-marigold-500/40" />
              <div className="mt-3 flex gap-2">
                <div className="h-5 flex-1 rounded-xl bg-white" />
                <div className="h-5 flex-1 rounded-xl bg-white/80" />
              </div>
              <div className="mt-2 h-5 w-3/4 rounded-xl bg-white/75" />
            </div>
          </div>
        </div>
      );
    case "youtube":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-rose-500 to-orange-400 p-4 text-white shadow-[0_30px_70px_-36px_rgba(244,63,94,0.52)] ${baseCard}`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.24em]">
              <span>Broadcast</span>
              <span>YT</span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-[10px] font-bold uppercase tracking-[0.22em]">
                Live
              </div>
              <div className="space-y-2 flex-1">
                <div className="h-2.5 rounded-full bg-white/35" />
                <div className="h-2.5 w-3/4 rounded-full bg-white/20" />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <div className="h-8 flex-1 rounded-2xl bg-white/16" />
              <div className="h-8 flex-1 rounded-2xl bg-white/16" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(249,115,22,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Poll Queue
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-8 rounded-2xl bg-rose-500/20" />
              <div className="h-8 rounded-2xl bg-orange-500/20" />
              <div className="h-8 rounded-2xl bg-amber-500/20" />
            </div>
          </div>
        </div>
      );
    case "whatsapp":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-lime-400 to-emerald-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(16,185,129,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              WhatsApp
            </div>
            <div className="mt-4 space-y-3">
              <div className="ml-auto h-9 w-28 rounded-[18px] bg-white/16" />
              <div className="h-9 w-24 rounded-[18px] bg-white/26" />
              <div className="h-9 w-36 rounded-[18px] bg-white/20" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(5,150,105,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Campaigns
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-lime-500/20" />
              <div className="h-7 rounded-2xl bg-emerald-500/20" />
              <div className="h-7 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
    case "telegram":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-cyan-400 to-blue-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(14,165,233,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Telegram
            </div>
            <div className="mt-4 space-y-3">
              <div className="ml-auto h-9 w-32 rounded-[18px] bg-white/16" />
              <div className="h-9 w-28 rounded-[18px] bg-white/26" />
              <div className="h-9 w-36 rounded-[18px] bg-white/20" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(2,132,199,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Targets
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-cyan-500/20" />
              <div className="h-7 rounded-2xl bg-blue-500/20" />
              <div className="h-7 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
    case "instagram":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-pink-500 to-orange-400 p-4 text-white shadow-[0_30px_70px_-36px_rgba(236,72,153,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Instagram
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-16 rounded-2xl bg-white/18" />
              <div className="h-16 rounded-2xl bg-white/12" />
              <div className="h-10 rounded-2xl bg-white/16" />
              <div className="h-10 rounded-2xl bg-white/18" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(249,115,22,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Feed
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-pink-500/20" />
              <div className="h-7 rounded-2xl bg-orange-500/20" />
              <div className="h-7 rounded-2xl bg-amber-500/14" />
            </div>
          </div>
        </div>
      );
    case "facebook":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-blue-600 to-blue-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(59,130,246,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Facebook
            </div>
            <div className="mt-4 space-y-3">
              <div className="h-10 rounded-[18px] bg-white/18" />
              <div className="h-10 rounded-[18px] bg-white/14" />
              <div className="h-10 w-4/5 rounded-[18px] bg-white/18" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(79,70,229,0.32)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Page Desk
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-10 rounded-2xl bg-blue-500/20" />
              <div className="h-10 rounded-2xl bg-blue-500/20" />
              <div className="col-span-2 h-8 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
    case "x":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[7deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-slate-800 to-zinc-700 p-4 text-white shadow-[0_30px_70px_-36px_rgba(24,24,27,0.48)] ${baseCard}`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.24em]">
              <span>X</span>
              <span>POST</span>
            </div>
            <div className="mt-4 space-y-3">
              <div className="h-3 rounded-full bg-white/30" />
              <div className="h-3 w-4/5 rounded-full bg-white/20" />
              <div className="h-3 w-2/3 rounded-full bg-white/16" />
            </div>
            <div className="mt-4 h-14 rounded-[20px] bg-white/12" />
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(24,24,27,0.22)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Timeline
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-slate-500/20" />
              <div className="h-7 rounded-2xl bg-zinc-500/20" />
              <div className="h-7 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
    case "students":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[6deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-[#3d6b4a] to-[#1a2e1f] p-4 text-white shadow-[0_30px_70px_-36px_rgba(38,67,47,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Students
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/20" />
                <div className="flex-1 space-y-1">
                  <div className="h-2 rounded-full bg-white/35" />
                  <div className="h-2 w-3/4 rounded-full bg-white/20" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/16" />
                <div className="flex-1 space-y-1">
                  <div className="h-2 rounded-full bg-white/30" />
                  <div className="h-2 w-2/3 rounded-full bg-white/18" />
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              <div className="h-6 rounded-xl bg-white/16 text-center text-[8px] leading-6 font-bold">LEAD</div>
              <div className="h-6 rounded-xl bg-white/22 text-center text-[8px] leading-6 font-bold">ACTIVE</div>
              <div className="h-6 rounded-xl bg-white/14 text-center text-[8px] leading-6 font-bold">ALUMNI</div>
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(38,67,47,0.34)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Pipeline
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-[#3d6b4a]/20" />
              <div className="h-7 rounded-2xl bg-[#1a2e1f]/20" />
              <div className="h-7 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
    case "members":
      return (
        <div className="relative h-full min-h-[180px]">
          <div
            className={`absolute left-6 top-6 -rotate-[6deg] rounded-[28px] border border-white/80 bg-gradient-to-br from-amber-500 to-orange-500 p-4 text-white shadow-[0_30px_70px_-36px_rgba(245,158,11,0.52)] ${baseCard}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.24em]">
              Members
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/20" />
                <div className="flex-1 space-y-1">
                  <div className="h-2 rounded-full bg-white/35" />
                  <div className="h-2 w-4/5 rounded-full bg-white/20" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/16" />
                <div className="flex-1 space-y-1">
                  <div className="h-2 rounded-full bg-white/28" />
                  <div className="h-2 w-3/5 rounded-full bg-white/16" />
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="h-7 rounded-2xl bg-white/18" />
              <div className="h-7 rounded-2xl bg-white/14" />
            </div>
          </div>
          <div className="absolute right-3 top-5 h-28 w-36 rotate-[8deg] rounded-[26px] border border-white/10 bg-[rgba(8,16,34,0.88)] p-4 shadow-[0_25px_60px_-36px_rgba(234,88,12,0.32)]">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-300">
              Staff Desk
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-7 rounded-2xl bg-amber-500/20" />
              <div className="h-7 rounded-2xl bg-orange-500/20" />
              <div className="h-7 rounded-2xl bg-slate-500/20" />
            </div>
          </div>
        </div>
      );
  }
}

function buttonToneClass(tone: WorkspaceHeroAction["tone"]) {
  if (tone === "primary") return "btn btn-primary text-xs";
  if (tone === "secondary") return "btn btn-secondary text-xs";
  return "btn btn-ghost text-xs";
}

export function StudioWorkspaceHero({
  theme,
  eyebrow,
  title,
  description,
  highlights,
  actions,
  compact = false,
  helperText,
}: StudioWorkspaceHeroProps) {
  return (
    <section
      className={`workspace-hero-shell !p-6 ${compact ? "is-compact" : ""}`}
      data-theme={theme}
    >
      <div className={`workspace-hero-grid ${compact ? "is-compact" : ""}`}>
        <div className="workspace-hero-copy">
          <p className="suite-kicker">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>

          <div className="workspace-hero-highlights">
            {highlights.map((highlight) => (
              <span key={`${theme}-${highlight}`}>{highlight}</span>
            ))}
          </div>

          <div className="workspace-hero-actions">
            {actions.map((action) => (
              <Link
                key={`${theme}-${action.href}-${action.label}`}
                href={action.href}
                className={buttonToneClass(action.tone)}
              >
                {action.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="workspace-hero-art" aria-hidden="true">
          <WorkspaceArt theme={theme} compact={compact} />
        </div>
      </div>
    </section>
  );
}
