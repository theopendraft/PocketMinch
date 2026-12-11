"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApexStore } from "@/context/ApexStoreContext";
import { getInitials, getPresenceDot } from "@/components/AppShell";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { UserProfile } from "@/types/apex";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  KeyRound,
  Loader2,
} from "lucide-react";

export default function LoginPage() {
  const { users, currentUser, hydrated, loginAsUser } = useApexStore();
  const router = useRouter();

  const [step, setStep] = useState<"IDENTIFIER" | "PASSWORD">("IDENTIFIER");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [matchedUser, setMatchedUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [showQuickOptions, setShowQuickOptions] = useState(false);

  const activeUsers = users.filter((u) => u.active);

  const getHomeForRole = (role: UserProfile["role"]) => {
    if (role === "editor") return "/my-tasks";
    if (role === "bm") return "/sheet";
    return "/overview";
  };

  useEffect(() => {
    if (hydrated && currentUser && !isVerifying) {
      router.replace(getHomeForRole(currentUser.role));
    }
  }, [hydrated, currentUser, isVerifying, router]);

  const completeSignIn = (user: UserProfile) => {
    setIsVerifying(true);
    setTimeout(() => {
      loginAsUser(user.id);
      router.push(getHomeForRole(user.role));
    }, 320);
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const q = identifier.trim().toLowerCase();
    if (!q) {
      setError("Enter your work email or Editor ID.");
      return;
    }

    const found = activeUsers.find(
      (u) =>
        u.email.toLowerCase() === q ||
        u.editorId.toLowerCase() === q ||
        u.sheetAlias.toLowerCase() === q ||
        u.name.toLowerCase() === q
    );

    if (!found) {
      setError(
        "We couldn't find an account with that email or ID. Try sahel@apexstudio.in, akanksha@apexstudio.in, or ED-01 - or open Quick Demo Accounts below."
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
      setError("Enter your password (any password works in demo mode).");
      return;
    }
    completeSignIn(matchedUser);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#111827]">
      {/* Minimal Apple Top Bar */}
      <header className="flex h-14 items-center justify-between px-4 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#52525B] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to PocketMinch
        </Link>
        <span className="text-[12px] font-medium text-[#9CA3AF]">
          Studio Workspace
        </span>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-[420px] animate-slide-up">
          {/* Crisp Apple/Microsoft Auth Card */}
          <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-lg shadow-slate-200/40 sm:p-9">
            {isVerifying && (
              <div className="skeleton-shimmer absolute left-0 right-0 top-0 h-1 bg-[#5B5FC7]" />
            )}

            {/* Brand Mark */}
            <div className="mb-6 flex items-center gap-2.5">
              <img
                src="/pocketminch-logo.png"
                alt="PocketMinch"
                className="h-8 w-8 rounded-lg object-contain"
              />
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827]">
                PocketMinch
              </span>
            </div>

            {step === "IDENTIFIER" ? (
              <form onSubmit={handleNext} className="animate-fade-in">
                <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.03em] text-[#111827]">
                  Sign in
                </h1>
                <p className="mt-1.5 text-[13px] text-[#52525B]">
                  Continue to your role-isolated production workspace.
                </p>

                {/* Primary Google OAuth Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isVerifying}
                  className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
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

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#E2E8F0]" />
                  <span className="text-[11px] font-medium text-[#9CA3AF]">
                    or continue with email / ID
                  </span>
                  <div className="h-px flex-1 bg-[#E2E8F0]" />
                </div>

                <div>
                  <label
                    htmlFor="login-identifier"
                    className="mb-1.5 block text-[12px] font-medium text-[#52525B]"
                  >
                    Work Email or Editor ID
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="akanksha@apexstudio.in or ED-01"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                    autoFocus
                  />
                  {error && (
                    <p className="mt-2 text-[12px] leading-relaxed text-rose-600">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="mt-5 w-full rounded-xl bg-[#0071E3] py-2.5 text-[13px] font-medium text-white shadow-xs shadow-[#0071E3]/20 transition-colors hover:bg-[#0062C4]"
                >
                  Continue
                </button>

                <p className="mt-5 text-center text-[12px] text-[#9CA3AF]">
                  Need access? Contact your{" "}
                  <span className="font-medium text-[#52525B]">Admin</span>.
                </p>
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
                  className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[12px] font-medium text-[#52525B] transition-colors hover:text-[#111827]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>{matchedUser?.email}</span>
                </button>

                <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.03em] text-[#111827]">
                  Enter password
                </h1>
                <p className="mt-1.5 text-[13px] text-[#52525B]">
                  Signing in as{" "}
                  <strong className="font-semibold text-[#111827]">
                    {matchedUser?.name}
                  </strong>{" "}
                  ({matchedUser?.role.toUpperCase()} · {matchedUser?.editorId})
                </p>

                <div className="mt-5">
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-[12px] font-medium text-[#52525B]"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                    autoFocus
                  />
                  {error && (
                    <p className="mt-2 text-[12px] text-rose-600">{error}</p>
                  )}
                </div>

                <label className="mt-4 flex cursor-pointer items-center gap-2 text-[12px] text-[#52525B]">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#111827] focus:ring-[#5B5FC7]"
                  />
                  Keep me signed in
                </label>

                <button
                  type="submit"
                  disabled={isVerifying}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0071E3] py-2.5 text-[13px] font-medium text-white shadow-xs shadow-[#0071E3]/20 transition-colors hover:bg-[#0062C4] disabled:opacity-60"
                >
                  {isVerifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isVerifying ? "Signing in..." : "Sign in"}
                </button>
              </form>
            )}
          </div>

          {/* Quiet Collapsible Sign-In Options (Quick Demo Accounts) */}
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
            <button
              type="button"
              onClick={() => setShowQuickOptions((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC]"
            >
              <span className="flex items-center gap-2.5">
                <KeyRound className="h-4 w-4 text-[#52525B]" />
                Quick Demo Accounts
              </span>
              {showQuickOptions ? (
                <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
              )}
            </button>

            {showQuickOptions && (
              <div className="animate-fade-in border-t border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="mb-2.5 px-1 text-[11px] font-medium text-[#52525B]">
                  Pick any studio role for instant 1-click access:
                </p>
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {activeUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => completeSignIn(u)}
                      className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-left text-[12px] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[10px] font-semibold text-[#111827]">
                          {getInitials(u.name)}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white ${getPresenceDot(
                              u.presenceStatus
                            )}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-[#111827]">
                              {u.name}
                            </p>
                            {u.seniority === "Junior" && (
                              <span className="rounded bg-amber-50 px-1 py-0.5 text-[9px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                                Jr
                              </span>
                            )}
                          </div>
                          <p className="truncate font-mono text-[10px] text-[#9CA3AF]">
                            {u.email}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.role === "admin"
                            ? "bg-purple-50 text-purple-700 ring-1 ring-purple-200/80"
                            : u.role === "bm"
                            ? "bg-[#EEF2FF] text-[#4338CA] ring-1 ring-[#C7D2FE]/80"
                            : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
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

          <p className="mt-6 text-center text-[11px] text-[#9CA3AF]">
            PocketMinch · Role-Isolated Production Workspace
          </p>
        </div>
      </main>
    </div>
  );
}
