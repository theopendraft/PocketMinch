"use client";

import React from "react";
import Link from "next/link";
import { AppShell, getInitials, getPresenceDot } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  AlertTriangle,
  ArrowRight,
  FileSpreadsheet,
  Flag,
} from "lucide-react";

export default function OverviewPage() {
  const { currentUser, authorizedShows, episodes, bandwidths } = useApexStore();

  const showIds = new Set(authorizedShows.map((s) => s.id));
  const scopedEpisodes = episodes.filter((e) => showIds.has(e.showId));

  const totalEps = scopedEpisodes.length;
  const uploaded = scopedEpisodes.filter((e) => e.uploadStatus === "YES").length;
  const inProgress = scopedEpisodes.filter(
    (e) => e.remarks === "IN_PROGRESS" && e.uploadStatus !== "YES"
  ).length;
  const unassigned = scopedEpisodes.filter((e) => !e.edit1EditorId).length;
  const flagged = scopedEpisodes.filter(
    (e) => e.edit1Status === "FLAG" || e.rev1Status === "FLAG"
  );
  const completionPct =
    totalEps > 0 ? Math.round((uploaded / totalEps) * 100) : 0;

  // SVG Donut math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (completionPct / 100) * circumference;

  return (
    <AppShell
      title={`Welcome back, ${currentUser?.name || ""}`}
      subtitle={`Stay up to date across your ${authorizedShows.length} authorized show(s) and live team bandwidth`}
      allowedRoles={["admin", "bm"]}
      headerRight={
        <Link
          href="/sheet"
          className="flex items-center gap-1.5 rounded-xl bg-[#5B5FC7] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4B4FB5]"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Open Production Sheet
        </Link>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Slack-Inspired Live Team Presence Avatar Strip */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              Live Team Presence & Daily Output
            </span>
            <Link
              href="/team-mis"
              className="flex items-center gap-1 text-xs font-semibold text-[#5B5FC7] hover:underline"
            >
              Open Team MIS <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex items-center gap-4 overflow-x-auto pb-1">
            {bandwidths.map((b) => (
              <Link
                key={b.editor.id}
                href="/team-mis"
                className="group flex shrink-0 flex-col items-center gap-1.5"
              >
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#5B5FC7]/25 bg-[#EEF2FF] text-xs font-bold text-[#5B5FC7] transition group-hover:scale-105 group-hover:border-[#5B5FC7]">
                  {getInitials(b.editor.name)}
                  <span
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${getPresenceDot(
                      b.editor.presenceStatus
                    )}`}
                    title={b.editor.presenceStatus}
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-800">
                  {b.editor.name}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    b.status === "over_target"
                      ? "bg-amber-50 text-amber-700"
                      : b.status === "target_met"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {b.totalDailyLoad.toFixed(1)}/{b.capacity.toFixed(1)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Teams Admin Center 3-Column Health Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Card 1: Completion Donut Ring */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Production Completion
            </h2>
            <div className="mt-4 flex items-center justify-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    stroke="#EEF2FF"
                    strokeWidth="10"
                    fill="none"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    stroke="#5B5FC7"
                    strokeWidth="10"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-2xl font-bold text-slate-900">
                    {completionPct}%
                  </p>
                  <p className="text-[10px] font-medium text-slate-400">
                    uploaded
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#5B5FC7]" />
                Uploaded ({uploaded})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                In Progress ({inProgress})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                Unassigned ({unassigned})
              </span>
            </div>
          </div>

          {/* Card 2: Show-by-Show Health */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Shows & Pipelines
              </h2>
              <Link
                href="/sheet"
                className="text-xs font-semibold text-[#5B5FC7] hover:underline"
              >
                Open Sheet
              </Link>
            </div>
            <div className="space-y-3.5">
              {authorizedShows.map((show) => {
                const eps = scopedEpisodes.filter((e) => e.showId === show.id);
                const done = eps.filter((e) => e.uploadStatus === "YES").length;
                const pct =
                  eps.length > 0 ? Math.round((done / eps.length) * 100) : 0;
                return (
                  <div key={show.id}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {show.tabName}
                      </span>
                      <span className="font-mono text-slate-500">
                        {done}/{eps.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#5B5FC7]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 3: Top Issues / Red Flags (Teams Admin Center style) */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Top Production Alerts
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-2xl font-bold text-rose-600">
                  {flagged.length}
                </p>
                <p className="text-xs text-slate-500">
                  episodes currently red-flagged by editors
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#5B5FC7]">
                  {unassigned}
                </p>
                <p className="text-xs text-slate-500">
                  unassigned episodes waiting in Sheet
                </p>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-600">
                  {
                    bandwidths.filter((b) => b.editor.presenceStatus === "available")
                      .length
                  }
                </p>
                <p className="text-xs text-slate-500">
                  editors currently Available (green dot)
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Red Flags Table */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Flag className="h-4 w-4 text-rose-500" />
              Active Red Flags & Blockers
            </h2>
            <Link
              href="/sheet"
              className="text-xs font-semibold text-[#5B5FC7] hover:underline"
            >
              Resolve in Production Sheet
            </Link>
          </div>
          {flagged.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No active red flags right now — all pipelines healthy!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Episode</th>
                  <th className="pb-2 font-semibold">Issue / Flag Reason</th>
                  <th className="pb-2 font-semibold">Sheet Row</th>
                  <th className="pb-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flagged.map((ep) => (
                  <tr key={ep.id} className="hover:bg-slate-50">
                    <td className="py-3 font-semibold text-slate-900">
                      EP {ep.epNo}{" "}
                      <span className="font-mono text-[11px] font-normal text-slate-400">
                        #{ep.taskId}
                      </span>
                    </td>
                    <td className="py-3 text-rose-600">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {ep.edit1FlagReason || ep.rev1FlagReason || "Raw file issue"}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-slate-500">
                      Row #{ep.sheetRowNumber}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href="/sheet"
                        className="font-semibold text-[#5B5FC7] hover:underline"
                      >
                        Review in Sheet
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
