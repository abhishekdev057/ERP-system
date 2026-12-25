import { getServerSession } from "next-auth";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  FileText,
  MapPin,
  Sparkles,
  User2,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageSection, PageShell } from "@/components/ui/PageShell";
import {
  getToolLabel,
  normalizeToolIds,
  TOOL_IDS,
} from "@/lib/tool-registry";
import { humanize } from "@/lib/utils";

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCurrency(value: number | null): string {
  if (!Number.isFinite(value || NaN)) return "Not set";
  return `₹${Number(value).toLocaleString("en-IN")}/month`;
}

function formatRole(role: string) {
  if (role === "ORG_ADMIN") return "Institute admin";
  if (role === "SYSTEM_ADMIN") return "System Admin";
  return role;
}

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;

  if (!userId) {
    redirect("/auth/signin");
  }

  let user: any = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        designation: true,
        image: true,
        location: true,
        salaryMonthly: true,
        dateOfJoining: true,
        allowedTools: true,
        organization: {
          select: {
            name: true,
            id: true,
            allowedTools: true,
          },
        },
      },
    });
  } catch (err) {
    console.warn("[profile] Database unreachable:", (err as Error).message ?? err);
    return (
      <PageShell>
        <PageSection padding="lg" tone="premium">
          <div className="flex flex-col items-start gap-4 max-w-md py-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
              <User2 className="h-6 w-6 text-slate-400" />
            </div>
            <div>
              <span className="eyebrow">Profile</span>
              <h1 className="heading-xl mt-4">We can&apos;t load your profile right now</h1>
              <p className="text-sm text-muted mt-3 leading-relaxed">
                Please try again in a moment.
              </p>
            </div>
            <a href="/profile" className="btn btn-secondary text-xs">Try again</a>
          </div>
        </PageSection>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell>
        <PageSection padding="lg" tone="premium">
          <span className="eyebrow">Profile</span>
          <h1 className="heading-xl mt-4">Profile not found</h1>
        </PageSection>
      </PageShell>
    );
  }

  if (user.role === "ORG_ADMIN") {
    redirect("/org/profile");
  }

  const orgAllowedTools = normalizeToolIds(
    user.organization?.allowedTools || [],
  );
  const explicitUserTools = normalizeToolIds(user.allowedTools);
  const effectiveTools =
    user.role === "SYSTEM_ADMIN"
      ? TOOL_IDS
      : explicitUserTools.filter((toolId) => orgAllowedTools.includes(toolId));
  const initials = String(user.name || user.email || "N")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  return (
    <PageShell>
      <section className="dashboard-hero surface-premium fade-in-up !flex !flex-col gap-6">
        <div>
          <div className="dashboard-hero-copy">

            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
              {user.image ? (
                <Image
                  src={user.image}
                  alt={user.name || "User avatar"}
                  width={64}
                  height={64}
                  className="rounded-2xl border border-slate-200 bg-white object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-marigold-50/60 text-2xl font-extrabold text-marigold-700">
                  {initials || "N"}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {user.name || "Profile Details"}
                </h1>
                <p className="text-sm font-semibold text-marigold-700 mt-1">
                  {formatRole(user.role)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.designation ? (
                    <span className="pill pill-active">
                      <Briefcase className="h-3.5 w-3.5" />
                      {humanize(user.designation)}
                    </span>
                  ) : null}
                  {user.location ? (
                    <span className="pill">
                      <MapPin className="h-3.5 w-3.5" />
                      {user.location}
                    </span>
                  ) : null}
                  <span className="pill">
                    <Building2 className="h-3.5 w-3.5" />
                    {user.organization?.name || "No institute"}
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-5 max-w-xl leading-relaxed">
                  Your details, your role and the apps you can open.
                </p>
              </div>
            </div>

          </div>
        </div>

        <div className="border-t border-slate-200/60 pt-6 flex flex-col md:flex-row md:items-center justify-between gap-4 z-10">
          <div className="flex items-center gap-3">
            <div className="text-2xl font-black text-slate-800 leading-none">
              {effectiveTools.length}
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Apps you can open.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {effectiveTools.map((toolId) => (
              <span
                key={toolId}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600"
              >
                {getToolLabel(toolId)}
              </span>
            ))}
          </div>
        </div>

        <div className="dashboard-hero-orb dashboard-hero-orb-a" />
        <div className="dashboard-hero-orb dashboard-hero-orb-b" />
      </section>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <article className="surface surface-premium p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-marigold-50 text-marigold-700">
              <User2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Identity</p>
              <p className="text-xs text-slate-500">
                Your name and sign-in details
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
              <p className="text-xs font-semibold text-slate-500">
                Full Name
              </p>
              <p className="text-base font-semibold text-slate-900 mt-2">
                {user.name || "Not set"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
              <p className="text-xs font-semibold text-slate-500">
                Role
              </p>
              <p className="text-base font-semibold text-slate-900 mt-2">
                {formatRole(user.role)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
              <p className="text-xs font-semibold text-slate-500">
                Email
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-2 break-all">
                {user.email || "Not set"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
              <p className="text-xs font-semibold text-slate-500">
                Username
              </p>
              <p className="text-base font-semibold text-slate-900 mt-2">
                {user.username || "Not set"}
              </p>
            </div>
          </div>
        </article>

        <article className="surface surface-premium p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Institute
              </p>
              <p className="text-xs text-slate-500">
                Where you work
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <BadgeCheck className="h-4 w-4 text-marigold-700" />
              {user.organization?.name || "Not linked to an institute"}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Institute ID: {user.organization?.id || "N/A"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {orgAllowedTools.map((toolId) => (
                <span
                  key={toolId}
                  className="status-badge border-marigold-100 bg-marigold-50 text-marigold-700"
                >
                  {getToolLabel(toolId)}
                </span>
              ))}
            </div>
          </div>
        </article>
      </section>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] mt-4">
        <article className="surface surface-premium p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Your job
              </p>
              <p className="text-xs text-slate-500">
                Role, joining date and salary
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="kpi-card surface-premium">
              <p className="kpi-label">Designation</p>
              <p className="kpi-value text-[1.45rem]">
                {user.designation || "Not set"}
              </p>
              <p className="kpi-footnote">
                Your role here.
              </p>
            </div>
            <div className="kpi-card surface-premium">
              <p className="kpi-label">Joining Date</p>
              <p className="kpi-value text-[1.45rem]">
                {formatDate(user.dateOfJoining)}
              </p>
              <p className="kpi-footnote">
                When you joined.
              </p>
            </div>
            <div className="kpi-card surface-premium">
              <p className="kpi-label">Salary</p>
              <p className="kpi-value text-[1.2rem]">
                {formatCurrency(user.salaryMonthly)}
              </p>
              <p className="kpi-footnote">
                Per month.
              </p>
            </div>
          </div>
        </article>

        <article className="surface surface-premium p-5">
          <p className="text-xs font-semibold text-slate-500">
            Go to
          </p>
          <div className="mt-4 space-y-3">
            {effectiveTools.includes("pdf-to-pdf") && (
              <Link
                href="/content-studio/extractor"
                className="dashboard-quick-card min-h-0 items-start"
              >
                <div className="dashboard-quick-icon">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="dashboard-quick-copy">
                  <span className="dashboard-quick-kicker">Extractor</span>
                  <strong>Question extractor</strong>
                  <span>
                    Open your saved papers and keep checking questions.
                  </span>
                </div>
                <ArrowRight className="dashboard-quick-arrow h-4 w-4" />
              </Link>
            )}
            {effectiveTools.includes("library") && (
              <Link
                href="/books"
                className="dashboard-quick-card min-h-0 items-start"
              >
                <div className="dashboard-quick-icon">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="dashboard-quick-copy">
                  <span className="dashboard-quick-kicker">Library</span>
                  <strong>Books</strong>
                  <span>
                    Read the books and notes your institute shares.
                  </span>
                </div>
                <ArrowRight className="dashboard-quick-arrow h-4 w-4" />
              </Link>
            )}
            {effectiveTools.includes("whiteboard") && (
              <Link
                href="/whiteboard"
                className="dashboard-quick-card min-h-0 items-start"
              >
                <div className="dashboard-quick-icon">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="dashboard-quick-copy">
                  <span className="dashboard-quick-kicker">Whiteboard</span>
                  <strong>Whiteboard</strong>
                  <span>
                    Open a saved board or start a new one.
                  </span>
                </div>
                <ArrowRight className="dashboard-quick-arrow h-4 w-4" />
              </Link>
            )}
          </div>
        </article>
      </section>
    </PageShell>
  );
}
