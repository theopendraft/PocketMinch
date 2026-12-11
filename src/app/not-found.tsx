import React from "react";
import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center text-[#111827]">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8">
        <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0071E3]">
          404
        </p>
        <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#111827]">
          Page not found
        </h1>
        <p className="mt-2 text-[13px] text-[#52525B]">
          The page you&apos;re looking for doesn&apos;t exist or was moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="rounded-full bg-[#0071E3] px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0062C4]"
          >
            Back to PocketMinch
          </Link>
        </div>
      </div>
    </div>
  );
}
