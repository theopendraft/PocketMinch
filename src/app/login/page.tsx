"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApexStore } from "@/context/ApexStoreContext";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { UserProfile } from "@/types/apex";
import { getInitials, getPresenceDot } from "@/components/AppShell";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  KeyRound,
  Loader2,
} from "lucide-react";

export default function LoginPage() {
  const { hydrated, currentUser, users, loginAsUser } = useApexStore();
  const router = useRouter();

  const [step, setStep] = useState<"IDENTIFIER" | "PASSWORD">("IDENTIFIER");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [matchedUser, setMatchedUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [showQuickOptions, setShowQuickOptions] = useState(false);

  // Automatically redirect after Google OAuth callback hydrates currentUser
  useEffect(() => {
    if (!hydrated || !currentUser) return;
    if (currentUser.role === "editor") router.replace("/my-tasks");
    else if (currentUser.role === "bm") router.replace("/sheet");
    else router.replace("/overview");
  }, [hydrated, currentUser, router]);

  const activeUsers = users.filter((u) => u.active);

  const completeSignIn = (user: UserProfile) => {
    setIsVerifying(true);
    setTimeout(() => {
      loginAsUser(user.id);
      if (user.role === "editor") router.push("/my-tasks");
      else if (user.role === "bm") router.push("/sheet");
      else router.push("/overview");
    }, 320);
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const q = identifier.trim().toLowerCase();
    if (!q) {
      setError("Enter your studio email or Editor ID.");
      return;
    }

    const found = activeUsers.find(
      (u) =>
        u.email.toLowerCase() === q ||
        u.editorId.toLowerCase() === q ||
        u.name.toLowerCase() === q
    );

    if (!found) {
      setError(
        "We couldn't find an account with that email or ID. Try sahel@apexstudio.in, akanksha@apexstudio.in, or ED-01 — or open Sign-in options below."
      );
      return;
    }

    setMatchedUser(found);
    setStep("PASSWORD");
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError("Supabase is not configured yet.");
      return;
    }
    setError("");
    setIsVerifying(true);
    const { error: authErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/login`,
      },
    });
    if (authErr) {
      setIsVerifying(false);
      setError(authErr.message);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedUser) return;
    setError("");
    if (!password.trim()) {
      setError("Please enter your password (any password works in demo mode).");
      return;
    }
    completeSignIn(matchedUser);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F2F4F8] px-4 py-10 text-slate-900">
      {/* Subtle Microsoft Fluent Acrylic Mesh Background */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#5B5FC7]/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-emerald-400/12 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-sky-300/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-[440px] animate-slide-up">
        {/* Main Microsoft-Style Auth Card */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-8 shadow-xl shadow-slate-300/40 sm:p-10">
          {/* Top Verifying Shimmer Bar */}
          {isVerifying && (
            <div className="skeleton-shimmer absolute left-0 right-0 top-0 h-1 bg-[#5B5FC7]" />
          )}

          {/* Brand Header */}
          <div className="mb-6 flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5B5FC7] text-white">
              <Clapperboard className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-800">
              PocketMinch
            </span>
          </div>

          {step === "IDENTIFIER" ? (
            <form onSubmit={handleNext} className="animate-fade-in">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Sign in
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                to continue to PocketMinch Workspace
              </p>

              <div className="mt-5">
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Email or Editor ID (e.g. akanksha@apexstudio.in or ED-01)"
                  className="w-full border-b-2 border-slate-300 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#5B5FC7] focus:outline-none"
                  autoFocus
                />
                {error && (
                  <p className="mt-2 text-xs leading-relaxed text-rose-600">
                    {error}
                  </p>
                )}
              </div>

              <div className="mt-5 text-xs text-slate-500">
                Need access? Contact your{" "}
                <span className="font-medium text-[#5B5FC7]">Admin</span>.
              </div>

              <div className="mt-8 flex items-center justify-end gap-2.5">
                <Link
                  href="/"
                  className="rounded-md bg-slate-200/80 px-5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                >
                  Back
                </Link>
                <button
                  type="submit"
                  className="rounded-md bg-[#5B5FC7] px-7 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4B4FB5]"
                >
                  Next
                </button>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isVerifying}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>
                    {isVerifying
                      ? "Connecting to Google..."
                      : isSupabaseConfigured
                      ? "Continue with Google"
                      : "Continue with Google (Configure Supabase)"}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="animate-fade-in">
              <button
                type="button"
                onClick={() => {
                  setStep("IDENTIFIER");
                  setPassword("");
                  setError("");
                }}
                className="mb-3 inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-xs text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{matchedUser?.email}</span>
              </button>

              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Enter password
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Signing in as{" "}
                <strong className="text-slate-800">{matchedUser?.name}</strong> (
                {matchedUser?.role.toUpperCase()} • {matchedUser?.editorId})
              </p>

              <div className="mt-5">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Password"
                  className="w-full border-b-2 border-slate-300 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#5B5FC7] focus:outline-none"
                  autoFocus
                />
                {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="rounded border-slate-300 text-[#5B5FC7] focus:ring-[#5B5FC7]"
                />
                Keep me signed in
              </label>

              <div className="mt-7 flex items-center justify-end gap-2.5">
                <button
                  type="submit"
                  disabled={isVerifying}
                  className="flex items-center gap-2 rounded-md bg-[#5B5FC7] px-7 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4B4FB5] disabled:opacity-60"
                >
                  {isVerifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isVerifying ? "Signing in..." : "Sign in"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Authentic Microsoft-Style "Sign-in options" Bar Below Card */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-md shadow-slate-300/30">
          <button
            type="button"
            onClick={() => setShowQuickOptions((v) => !v)}
            className="flex w-full items-center justify-between px-6 py-3.5 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <span className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-[#5B5FC7]" />
              Sign-in options (Quick Demo Accounts)
            </span>
            {showQuickOptions ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {showQuickOptions && (
            <div className="animate-fade-in border-t border-slate-100 bg-[#F8F9FC] p-4">
              <p className="mb-2.5 text-[11px] font-medium text-slate-500">
                Pick any studio role for instant 1-click demo access:
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {activeUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => completeSignIn(u)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-left text-xs transition hover:border-[#5B5FC7]/50 hover:bg-[#EEF2FF]/50"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-bold text-[#5B5FC7]">
                        {getInitials(u.name)}
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white ${getPresenceDot(
                            u.presenceStatus
                          )}`}
                        />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {u.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        u.role === "admin"
                          ? "bg-purple-50 text-purple-700"
                          : u.role === "bm"
                          ? "bg-[#EEF2FF] text-[#5B5FC7]"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {u.role}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          PocketMinch • Role-Isolated Production Workspace
        </p>
      </div>
    </div>
  );
}
