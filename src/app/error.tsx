"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("PocketMinch runtime error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center text-[#111827]">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-[#111827]">
          Something went wrong
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#52525B]">
          PocketMinch hit an unexpected error. Your saved work in Supabase and
          Google Sheets is safe.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071E3] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0062C4]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F8FAFC]"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
