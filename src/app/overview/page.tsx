"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AppShell, getInitials, getPresenceDot } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Flag,
  Hand,
} from "lucide-react";

const PRESENCE_RANK: Record<string, number> = {
  available: 0,
  busy: 1,
  away: 2,
  offline: 3,
};

export default function OverviewPage() {
  const {
    currentUser,
    authorizedShows,
    episodes,
    bandwidths,
    taskRequests,
    fulfillTaskRequest,
  } = useApexStore();
  const [requestToast, setRequestToast] = useState<string>("");
  const pendingRequests = taskRequests.filter((r) => r.status === "pending");
  const [sortMode, setSortMode] = useState<"AVAILABLE" | "LOAD" | "NAME">(
    "AVAILABLE"
  );
  const [availableOnly, setAvailableOnly] = useState(false);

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

  const sortedBandwidths = useMemo(() => {
    const filtered = availableOnly
      ? bandwidths.filter((b) => b.editor.presenceStatus === "available")
      : bandwidths;

    return [...filtered].sort((a, b) => {
      if (sortMode === "AVAILABLE") {
        const rankDiff =
          (PRESENCE_RANK[a.editor.presenceStatus] ?? 9) -
          (PRESENCE_RANK[b.editor.presenceStatus] ?? 9);
        if (rankDiff !== 0) return rankDiff;
        return b.remainingLoad - a.remainingLoad;
      }
      if (sortMode === "LOAD") {
        return b.utilizationPct - a.utilizationPct;
      }
      return a.editor.name.localeCompare(b.editor.name);
    });
  }, [bandwidths, sortMode, availableOnly]);

  // Main Completion Donut math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (completionPct / 100) * circumference;

  // Avatar circular progress stroke math (56px container, r=25)
  const avatarR = 25;
  const avatarC = 2 * Math.PI * avatarR;

  const getStrokeColor = (used: number, cap: number) => {
    if (used <= 0) return "#CBD5E1"; // Gray
    if (cap > 0 && used > cap) return "#EF4444"; // Red (Over target)
    if (cap > 0 && used >= cap) return "#10B981"; // Green (Target met)
    return "#F59E0B"; // Yellow (In progress)
  };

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
        {/* Live Team Presence & Daily Output with Bandwidth Progress Stroke */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                Live Team Presence & Daily Output
              </span>
              <span className="hidden items-center gap-1.5 text-[10px] text-slate-400 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-slate-300" /> 0%
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Active
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Met
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Over
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAvailableOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  availableOnly
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {availableOnly ? "✓ Available Only" : "Available Only"}
              </button>

              <select
                value={sortMode}
                onChange={(e) =>
                  setSortMode(e.target.value as "AVAILABLE" | "LOAD" | "NAME")
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-[#5B5FC7] focus:outline-none"
              >
                <option value="AVAILABLE">Sort: Available First</option>
                <option value="LOAD">Sort: Highest Output %</option>
                <option value="NAME">Sort: Name (A–Z)</option>
              </select>

              <Link
                href="/team-mis"
                className="flex items-center gap-1 text-xs font-semibold text-[#5B5FC7] hover:underline"
              >
                Team MIS <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-5 overflow-x-auto pb-1 pt-1">
            {sortedBandwidths.map((b) => {
              const pct =
                b.capacity > 0
                  ? Math.min(100, Math.round((b.totalDailyLoad / b.capacity) * 100))
                  : b.totalDailyLoad > 0
                  ? 100
                  : 0;
              const strokeColor = getStrokeColor(b.totalDailyLoad, b.capacity);
              const strokeDashoffset =
                b.totalDailyLoad <= 0
                  ? avatarC
                  : avatarC - (pct / 100) * avatarC;

              return (
                <Link
                  key={b.editor.id}
                  href="/team-mis"
                  className="group flex shrink-0 flex-col items-center gap-1.5"
                  title={`${b.editor.name} (${b.editor.role.toUpperCase()}) • ${b.totalDailyLoad.toFixed(1)}/${b.capacity.toFixed(1)} • ${b.editor.presenceStatus}`}
                >
                  {/* Circular Bandwidth Progress Stroke Ring */}
                  <div className="relative flex h-14 w-14 items-center justify-center transition group-hover:scale-105">
                    <svg
                      className="h-14 w-14 -rotate-90"
                      viewBox="0 0 56 56"
                    >
                      <circle
                        cx="28"
                        cy="28"
                        r={avatarR}
                        stroke="#E2E8F0"
                        strokeWidth="3.5"
                        fill="none"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r={avatarR}
                        stroke={strokeColor}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={avatarC}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <div className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF2FF] text-xs font-bold text-[#5B5FC7]">
                      {getInitials(b.editor.name)}
                    </div>
                    <span
                      className={`absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white ${getPresenceDot(
                        b.editor.presenceStatus
                      )}`}
                    />
                  </div>

                  <div className="text-center">
                    <p className="flex items-center justify-center gap-1 text-[11px] font-semibold leading-tight text-slate-800">
                      <span>{b.editor.name}</span>
                      {b.editor.seniority === "Junior" && (
                        <span className="rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold leading-none text-amber-800">
                          Jr
                        </span>
                      )}
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        b.totalDailyLoad <= 0
                          ? "bg-slate-100 text-slate-500"
                          : b.capacity > 0 && b.totalDailyLoad > b.capacity
                          ? "bg-rose-50 text-rose-600"
                          : b.capacity > 0 && b.totalDailyLoad >= b.capacity
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {b.capacity > 0
                        ? `${b.totalDailyLoad.toFixed(1)}/${b.capacity.toFixed(1)}`
                        : `${b.totalDailyLoad.toFixed(1)} QC`}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Pending Editor Task Requests (Replaces WhatsApp "Task Chahiye") */}
        {(pendingRequests.length > 0 || requestToast) && (
          <div className="rounded-2xl border border-[#5B5FC7]/25 bg-[#EEF2FF]/60 p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold text-[#5B5FC7]">
                <Hand className="h-4 w-4" />
                Editors Requesting Next Task ({pendingRequests.length})
              </span>
              {requestToast && (
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {requestToast}
                </span>
              )}
            </div>
            {pendingRequests.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">
                        {req.editorName}
                      </span>{" "}
                      <span className="font-mono text-[10px] text-slate-400">
                        ({req.editorTag})
                      </span>
                      {req.note && (
                        <p className="text-[11px] text-slate-500">{req.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = fulfillTaskRequest(req.id);
                        setRequestToast(res.message);
                        setTimeout(() => setRequestToast(""), 4000);
                      }}
                      className="shrink-0 rounded-lg bg-[#5B5FC7] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#4B4FB5]"
                    >
                      Assign Next EP
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Teams Admin Center 3-Column Health Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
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
                        className={`h-full rounded-full ${
                          pct === 100
                            ? "bg-emerald-500"
                            : pct > 0
                            ? "bg-amber-400"
                            : "bg-slate-300"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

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
                  episodes currently red-flagged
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
                    bandwidths.filter(
                      (b) => b.editor.presenceStatus === "available"
                    ).length
                  }
                </p>
                <p className="text-xs text-slate-500">
                  team members currently Available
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
                          {ep.edit1FlagReason ||
                            ep.rev1FlagReason ||
                            "Raw file issue"}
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
