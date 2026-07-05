"use client";

import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Eye,
  EyeOff,
  IdCard,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

type SignInProvider = "google" | "credentials";

function GoogleMark() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function AccessCard() {
  return (
    <div className="relative w-full max-w-xs rounded-[10px] border border-parchment-line bg-parchment-card p-5 shadow-[0_30px_70px_-30px_rgba(23,35,63,0.4)]" style={{ animation: "cardIn 0.8s cubic-bezier(.2,.8,.2,1) both" }}>
      <div className="flex items-center justify-between border-b border-dashed border-parchment-line pb-3">
        <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-seal">Access Card</p>
        <IdCard className="h-4 w-4 text-ink-soft" />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-parchment-deep font-display text-lg text-ink">N</div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-ink">Your Institute</p>
          <p className="font-mono text-[10px] text-ink-soft">Role · detected on sign-in</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between rounded-[6px] bg-parchment-deep px-3 py-2">
        <span className="font-mono text-[10px] text-ink-soft">Status</span>
        <span className="rounded-full bg-[#E7EFE3] px-2 py-0.5 text-[10px] font-bold text-forest">Ready to verify</span>
      </div>
    </div>
  );
}

function SignInContent() {
  const searchParams = useSearchParams();
  const [organizationId, setOrganizationId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<SignInProvider | null>(null);
  const isBusy = loadingProvider !== null;

  useEffect(() => {
    const error = searchParams.get("error");
    if (error === "AccessDenied") {
      toast.error("This account has not been invited to Nexora. Contact your administrator.");
    } else if (error === "OAuthAccountNotLinked") {
      toast.error("Use your organization credentials or ask an admin to link this account.");
    } else if (error === "Callback") {
      toast.error("Sign-in could not complete. Please retry in a moment.");
    }
  }, [searchParams]);

  const handleGoogleSignIn = async () => {
    setLoadingProvider("google");
    try {
      await signIn("google", { callbackUrl: "/" });
    } catch {
      toast.error("Google sign-in could not start. Please try again.");
      setLoadingProvider(null);
    }
  };

  const handleCredentialsSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoadingProvider("credentials");

    try {
      const response = await signIn("credentials", {
        redirect: false,
        organizationId,
        username,
        password,
        callbackUrl: "/",
      });

      if (response?.error) {
        toast.error(response.error);
        setLoadingProvider(null);
      } else if (response?.url) {
        window.location.href = response.url;
      } else {
        setLoadingProvider(null);
      }
    } catch {
      toast.error("An unexpected error occurred.");
      setLoadingProvider(null);
    }
  };

  return (
    <main className="nexora-signin min-h-screen bg-parchment text-ink lg:grid lg:grid-cols-[0.92fr_1.08fr]">
      <style>{`
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(18px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }
        }
      `}</style>

      <section className="relative hidden min-h-screen overflow-hidden bg-parchment-deep lg:block">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: "linear-gradient(#E4D6B8 1px, transparent 1px)",
            backgroundSize: "100% 40px",
            maskImage: "linear-gradient(to bottom, black, transparent 88%)",
          }}
        />
        <div className="relative z-10 flex min-h-screen flex-col justify-between p-12 xl:p-16">
          <div className="flex items-center gap-3 text-ink">
            <span className="grid h-12 w-12 place-items-center rounded-[8px] bg-ink font-display text-xl text-white">
              N
            </span>
            <span>
              <strong className="block font-display text-lg">Nexora by Sigma Fusion</strong>
              <small className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-seal">
                Institute management
              </small>
            </span>
          </div>

          <AccessCard />

          <div className="max-w-xl">
            <h1 className="font-display text-4xl leading-tight tracking-tight text-ink xl:text-5xl">
              One login. The right workspace opens <em className="italic text-seal">automatically.</em>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-ink-soft">
              Nexora reads the role and permissions already saved on your account, then takes you directly to the correct workspace.
            </p>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center overflow-y-auto px-5 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-lg">
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-[8px] bg-ink font-display text-white">N</span>
            <span>
              <strong className="block font-display text-sm">Nexora by Sigma Fusion</strong>
              <small className="font-mono text-[10px] text-ink-soft">Institute management</small>
            </span>
          </div>

          <h2 className="font-display text-3xl tracking-tight text-ink sm:text-4xl">Welcome back</h2>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Sign in with the credentials provided by your institute.
          </p>

          <form onSubmit={handleCredentialsSignIn} className="mt-8 space-y-4 rounded-[10px] border border-parchment-line bg-parchment-card p-5 shadow-sm sm:p-6">
            <div>
              <label htmlFor="organizationId" className="mb-1.5 block text-sm font-bold text-ink">
                Organization ID
              </label>
              <div className="relative">
                <Building2 className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                <input
                  id="organizationId"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  required
                  autoComplete="organization"
                  autoFocus
                  placeholder="e.g. 482931"
                  className="w-full rounded-[6px] border border-parchment-line bg-parchment-deep py-3.5 pl-12 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-marigold focus:bg-white focus:ring-2 focus:ring-marigold/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-bold text-ink">
                Username or email
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                <input
                  id="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                  autoComplete="username"
                  placeholder="name@institute.com"
                  className="w-full rounded-[6px] border border-parchment-line bg-parchment-deep py-3.5 pl-12 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-marigold focus:bg-white focus:ring-2 focus:ring-marigold/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-bold text-ink">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full rounded-[6px] border border-parchment-line bg-parchment-deep py-3.5 pl-12 pr-12 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-marigold focus:bg-white focus:ring-2 focus:ring-marigold/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center pr-4 text-ink-soft hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-ink px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
            >
              {loadingProvider === "credentials" ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              {loadingProvider === "credentials" ? "Signing in…" : "Sign in to Nexora"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-parchment-line" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">or</span>
            <span className="h-px flex-1 bg-parchment-line" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-3 rounded-[6px] border border-parchment-line bg-parchment-card px-4 py-3.5 text-sm font-bold text-ink shadow-sm transition hover:bg-parchment-deep disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
          >
            {loadingProvider === "google" ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleMark />}
            {loadingProvider === "google" ? "Opening Google…" : "Continue with Google"}
          </button>

          <p className="mt-6 text-center text-xs leading-5 text-ink-soft">
            Access is invite-only. Your role and permissions are detected automatically after sign-in.
          </p>
        </div>
      </section>
    </main>
  );
}

function SignInFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-parchment">
      <Loader2 className="h-8 w-8 animate-spin text-ink" />
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<SignInFallback />}>
      <SignInContent />
    </Suspense>
  );
}
