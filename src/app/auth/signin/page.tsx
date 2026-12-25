"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Suspense, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Building2, CircleAlert, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { LibraryRoom } from "./LibraryRoom";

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

// Messages the sign-in service sends that people can act on. Anything else is technical.
const SIGN_IN_ERRORS: Record<string, string> = {
  "Invalid Organization ID": "We could not find that Organization ID. Check it with your institute.",
  "Invalid username or password": "That username or password is not right. Please try again.",
};

const REDIRECT_ERRORS: Record<string, string> = {
  AccessDenied: "This account has not been invited to Nexora. Contact your administrator.",
  OAuthAccountNotLinked: "Use your organization credentials or ask an admin to link this account.",
  Callback: "Sign-in could not complete. Please retry in a moment.",
};

function SignInContent() {
  const searchParams = useSearchParams();
  const organizationRef = useRef<HTMLInputElement>(null);
  const [organizationId, setOrganizationId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(REDIRECT_ERRORS[searchParams.get("error") || ""] || null);
  const [verified, setVerified] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<SignInProvider | null>(null);
  const isBusy = loadingProvider !== null;

  useEffect(() => {
    // On phones this would open the keyboard over the page.
    if (window.matchMedia("(pointer: fine)").matches) organizationRef.current?.focus();
  }, []);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoadingProvider("google");
    try {
      await signIn("google", { callbackUrl: "/" });
    } catch {
      setError("Google sign-in could not start. Please try again.");
      setLoadingProvider(null);
    }
  };

  const handleCredentialsSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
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
        setError(SIGN_IN_ERRORS[response.error] || "Sign-in did not work. Please try again in a moment.");
        setLoadingProvider(null);
      } else if (response?.url) {
        setVerified(true);
        window.location.href = response.url;
      } else {
        setLoadingProvider(null);
      }
    } catch {
      setError("Could not reach Nexora. Check your internet connection and try again.");
      setLoadingProvider(null);
    }
  };

  const filled = { organization: organizationId.trim() !== "", username: username.trim() !== "", password: password !== "" };

  return (
    <main className="nexora-signin min-h-screen">
      <section className="si-photo">
        <LibraryRoom
          lights={{
            left: filled.organization || isBusy,
            right: filled.username || isBusy,
            all: (filled.organization && filled.username && filled.password) || isBusy,
          }}
        />
        <Link href="/" className="si-brand" aria-label="Nexora home">
          <b className="font-display">N</b>
          <span>
            <strong>Nexora</strong>
            <span>by Sigma Fusion</span>
          </span>
        </Link>
        <div className="si-words">
          <h1 className="font-display">
            One login. The right workspace opens <em>automatically.</em>
          </h1>
          <p>Admin, teacher or staff: Nexora already knows your role and takes you straight to your work.</p>
        </div>
      </section>

      <section className="si-desk">
        <div className="si-hang">
          <span className="si-strap" aria-hidden="true" />
          <div className="si-card" data-shake={error !== null}>
            <div className="si-slot" aria-hidden="true" />
            {verified && <p className="si-stamp font-display" role="status">Verified</p>}
            <div className="si-body">
              <h2 className="si-title font-display">Welcome back</h2>
              <p className="si-lead">Sign in with the details your institute gave you.</p>

              {error && (
                <p className="si-error" role="alert">
                  <CircleAlert aria-hidden="true" />
                  {error}
                </p>
              )}

              <form onSubmit={handleCredentialsSignIn} className="si-form">
                <div className="si-field" data-filled={filled.organization}>
                  <label htmlFor="organizationId">Organization ID</label>
                  <div>
                    <Building2 aria-hidden="true" />
                    <input
                      ref={organizationRef}
                      id="organizationId"
                      value={organizationId}
                      onChange={(event) => setOrganizationId(event.target.value)}
                      required
                      autoComplete="organization"
                      placeholder="e.g. 482931"
                    />
                  </div>
                </div>

                <div className="si-field" data-filled={filled.username}>
                  <label htmlFor="username">Username or email</label>
                  <div>
                    <Mail aria-hidden="true" />
                    <input
                      id="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="name@institute.com"
                    />
                  </div>
                </div>

                <div className="si-field" data-filled={filled.password}>
                  <label htmlFor="password">Password</label>
                  <div>
                    <Lock aria-hidden="true" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      autoComplete="current-password"
                    />
                    <button type="button" className="si-eye" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>
                      {showPassword ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={isBusy} className="si-btn si-btn-ink">
                  {loadingProvider === "credentials" && <Loader2 className="animate-spin" />}
                  {loadingProvider === "credentials" ? "Signing in…" : "Sign in to Nexora"}
                </button>
              </form>

              <p className="si-or">or</p>

              <button type="button" onClick={handleGoogleSignIn} disabled={isBusy} className="si-btn si-btn-line">
                {loadingProvider === "google" ? <Loader2 className="animate-spin" /> : <GoogleMark />}
                {loadingProvider === "google" ? "Opening Google…" : "Continue with Google"}
              </button>

              <p className="si-note">Access is by invitation from your institute.</p>
            </div>
          </div>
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
