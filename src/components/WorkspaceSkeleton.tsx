"use client";

import React from "react";

export function WorkspaceSkeleton() {
  return (
    <div className="flex min-h-screen w-full bg-[#F5F6FA]">
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200/80 bg-white p-4 md:flex">
        <div className="flex items-center gap-2.5 pb-4">
          <div className="skeleton-shimmer h-8 w-8 rounded-xl" />
          <div className="space-y-1.5">
            <div className="skeleton-shimmer h-3.5 w-24 rounded" />
            <div className="skeleton-shimmer h-2.5 w-16 rounded" />
          </div>
        </div>
        <div className="mt-4 space-y-2.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton-shimmer h-9 w-full rounded-xl" />
          ))}
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200/80 bg-white px-4 sm:px-6">
          <div className="space-y-1.5">
            <div className="skeleton-shimmer h-4 w-36 rounded" />
            <div className="skeleton-shimmer hidden h-2.5 w-56 rounded sm:block" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="skeleton-shimmer h-9 w-9 rounded-xl" />
            <div className="skeleton-shimmer h-9 w-28 rounded-xl" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
          {/* Top Presence Strip Skeleton */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <div className="skeleton-shimmer mb-4 h-3.5 w-48 rounded" />
            <div className="flex gap-4 overflow-hidden">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className="skeleton-shimmer h-12 w-12 rounded-full" />
                  <div className="skeleton-shimmer h-2.5 w-12 rounded" />
                </div>
              ))}
            </div>
          </div>

          {/* 3-Card Metrics Row Skeleton */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200/80 bg-white p-5"
              >
                <div className="skeleton-shimmer h-4 w-32 rounded" />
                <div className="mt-4 space-y-3">
                  <div className="skeleton-shimmer h-20 w-full rounded-xl" />
                  <div className="skeleton-shimmer h-3 w-3/4 rounded" />
                </div>
              </div>
            ))}
          </div>

          {/* Table Skeleton */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <div className="skeleton-shimmer mb-4 h-4 w-44 rounded" />
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton-shimmer h-10 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
