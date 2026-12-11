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
  X,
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
    shows,
    authorizedShows,
    episodes,
    bandwidths,
    taskRequests,
    fulfillTaskRequest,
  } = useApexStore();
  const [requestToast, setRequestToast] = useState<string>("");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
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
                <button
                  key={b.editor.id}
                  type="button"
                  onClick={() => setSelectedMemberId(b.editor.id)}
                  className="group flex shrink-0 flex-col items-center gap-1.5 text-center"
                  title={`Click to view ${b.editor.name}'s tasks • ${b.totalDailyLoad.toFixed(1)}/${b.capacity.toFixed(1)} • ${b.editor.presenceStatus}`}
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
                </button>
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <p className="text-[12px] font-medium text-[#52525B]">
              Production Completion
            </p>
            <div className="mt-5 flex items-center justify-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    stroke="#F1F5F9"
                    strokeWidth="9"
                    fill="none"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    stroke="#5B5FC7"
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-[26px] font-semibold tracking-[-0.03em] text-[#111827] tabular-nums">
                    {completionPct}%
                  </p>
                  <p className="text-[11px] font-medium text-[#9CA3AF]">
                    uploaded
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-3.5 text-[12px] text-[#52525B] tabular-nums">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#5B5FC7]" />
                Uploaded ({uploaded})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                In Progress ({inProgress})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-300" />
                Unassigned ({unassigned})
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
                Shows &amp; Pipelines
              </h2>
              <Link
                href="/sheet"
                className="text-[12px] font-medium text-[#5B5FC7] hover:underline"
              >
                Open Sheet
              </Link>
            </div>
            <div className="max-h-[230px] space-y-3.5 overflow-y-auto pr-1">
              {authorizedShows.map((show) => {
                const eps = scopedEpisodes.filter((e) => e.showId === show.id);
                const done = eps.filter((e) => e.uploadStatus === "YES").length;
                const pct =
                  eps.length > 0 ? Math.round((done / eps.length) * 100) : 0;
                return (
                  <div key={show.id}>
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="truncate font-medium text-[#111827]">
                        {show.tabName}
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-[#52525B] tabular-nums">
                        {done}/{eps.length} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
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

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
              Top Production Alerts
            </h2>
            <div className="mt-5 divide-y divide-[#F1F5F9]">
              <div className="pb-3.5">
                <p className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-rose-600 tabular-nums">
                  {flagged.length}
                </p>
                <p className="mt-1 text-[12px] text-[#52525B]">
                  Episodes currently red-flagged
                </p>
              </div>
              <div className="py-3.5">
                <p className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#111827] tabular-nums">
                  {unassigned}
                </p>
                <p className="mt-1 text-[12px] text-[#52525B]">
                  Unassigned episodes waiting in Sheet
                </p>
              </div>
              <div className="pt-3.5">
                <p className="text-[26px] font-semibold leading-none tracking-[-0.03em] text-emerald-700 tabular-nums">
                  {
                    bandwidths.filter(
                      (b) => b.editor.presenceStatus === "available"
                    ).length
                  }
                </p>
                <p className="mt-1 text-[12px] text-[#52525B]">
                  Team members currently available
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Red Flags Table */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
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

      {/* Member Live Task Status Popup Modal */}
      {selectedMemberId && (() => {
        const bw = bandwidths.find((b) => b.editor.id === selectedMemberId);
        if (!bw) return null;
        const member = bw.editor;
        const memberNameLower = member.name.trim().toLowerCase();

        const memberTasks: Array<{
          key: string;
          showName: string;
          epNo: string;
          taskId: string;
          stage: string;
          weight: number;
          bucket: "ALLOTTED" | "ONGOING" | "PAUSED_FLAG" | "COMPLETED";
          statusLabel: string;
        }> = [];

        for (const ep of episodes) {
          const showName =
            shows.find((s) => s.id === ep.showId)?.tabName || "Show";

          if (ep.edit1EditorId === member.id) {
            const bucket =
              ep.edit1Status === "DONE"
                ? "COMPLETED"
                : ep.edit1Status === "IN_PROGRESS"
                ? "ONGOING"
                : ep.edit1Status === "PAUSED" || ep.edit1Status === "FLAG"
                ? "PAUSED_FLAG"
                : "ALLOTTED";
            memberTasks.push({
              key: `${ep.id}-e1`,
              showName,
              epNo: ep.epNo,
              taskId: ep.taskId,
              stage: "1st Edit",
              weight: 0.5,
              bucket,
              statusLabel: ep.edit1Status,
            });
          }

          if (
            ep.qcEditorId === member.id ||
            (ep.initialQcBy &&
              ep.initialQcBy.trim().toLowerCase() === memberNameLower)
          ) {
            const done =
              ep.initialQcStatus === "Qc done" || ep.edit1Status === "DONE";
            const bucket = done
              ? "COMPLETED"
              : ep.initialQcStatus === "IN_PROGRESS"
              ? "ONGOING"
              : ep.initialQcStatus === "PAUSED" || ep.initialQcStatus === "FLAG"
              ? "PAUSED_FLAG"
              : "ALLOTTED";
            memberTasks.push({
              key: `${ep.id}-qc`,
              showName,
              epNo: ep.epNo,
              taskId: ep.taskId,
              stage: "Initial QC",
              weight: 0.5,
              bucket,
              statusLabel: done ? "DONE" : ep.initialQcStatus || "ASSIGNED",
            });
          }

          if (
            ep.qc1By &&
            ep.qc1By.trim().toLowerCase() === memberNameLower &&
            (ep.edit1LinkColor === "GREEN" || ep.edit1LinkColor === "RED")
          ) {
            memberTasks.push({
              key: `${ep.id}-bmqc`,
              showName,
              epNo: ep.epNo,
              taskId: ep.taskId,
              stage: "Final QC",
              weight: 0.5,
              bucket: "COMPLETED",
              statusLabel:
                ep.edit1LinkColor === "GREEN" ? "APPROVED" : "RED REMARK",
            });
          }

          if (ep.rev1EditorId === member.id) {
            const bucket =
              ep.rev1Status === "DONE"
                ? "COMPLETED"
                : ep.rev1Status === "IN_PROGRESS"
                ? "ONGOING"
                : ep.rev1Status === "PAUSED" || ep.rev1Status === "FLAG"
                ? "PAUSED_FLAG"
                : "ALLOTTED";
            memberTasks.push({
              key: `${ep.id}-r1`,
              showName,
              epNo: ep.epNo,
              taskId: ep.taskId,
              stage: "Revision 1",
              weight: 0.5,
              bucket,
              statusLabel: ep.rev1Status,
            });
          }
        }

        const allottedCount = memberTasks.filter(
          (t) => t.bucket === "ALLOTTED"
        ).length;
        const ongoingCount = memberTasks.filter(
          (t) => t.bucket === "ONGOING"
        ).length;
        const pausedFlagCount = memberTasks.filter(
          (t) => t.bucket === "PAUSED_FLAG"
        ).length;
        const completedCount = memberTasks.filter(
          (t) => t.bucket === "COMPLETED"
        ).length;

        // Show active tasks first, then completed
        const ordered = [
          ...memberTasks.filter((t) => t.bucket === "ONGOING"),
          ...memberTasks.filter((t) => t.bucket === "ALLOTTED"),
          ...memberTasks.filter((t) => t.bucket === "PAUSED_FLAG"),
          ...memberTasks.filter((t) => t.bucket === "COMPLETED"),
        ];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
            onClick={() => setSelectedMemberId(null)}
          >
            <div
              className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF2FF] text-xs font-bold text-[#5B5FC7]">
                    {getInitials(member.name)}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${getPresenceDot(
                        member.presenceStatus
                      )}`}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-slate-900">
                        {member.name}
                      </h3>
                      {member.seniority === "Junior" && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                          Jr
                        </span>
                      )}
                      {member.role === "bm" && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                          BM
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-slate-400">
                        {member.editorId}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Status:{" "}
                      <span className="font-semibold capitalize text-slate-700">
                        {member.presenceStatus}
                      </span>{" "}
                      · Output:{" "}
                      <span className="font-mono font-bold text-[#5B5FC7]">
                        {bw.totalDailyLoad.toFixed(1)}
                        {bw.capacity > 0 ? `/${bw.capacity.toFixed(1)}` : " pts"}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMemberId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 4 Status Summary Counters */}
              <div className="grid grid-cols-4 gap-2 border-b border-slate-100 bg-[#F8F9FC] px-5 py-3 text-center">
                <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 py-2">
                  <p className="text-base font-bold text-amber-700">
                    {allottedCount}
                  </p>
                  <p className="text-[10px] font-medium text-amber-700">
                    Allotted
                  </p>
                </div>
                <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 py-2">
                  <p className="text-base font-bold text-sky-700">
                    {ongoingCount}
                  </p>
                  <p className="text-[10px] font-medium text-sky-700">
                    Ongoing
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/70 py-2">
                  <p className="text-base font-bold text-rose-600">
                    {pausedFlagCount}
                  </p>
                  <p className="text-[10px] font-medium text-rose-600">
                    Paused/Flag
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 py-2">
                  <p className="text-base font-bold text-emerald-700">
                    {completedCount}
                  </p>
                  <p className="text-[10px] font-medium text-emerald-700">
                    Completed
                  </p>
                </div>
              </div>

              {/* Scrollable Task List */}
              <div className="flex-1 overflow-y-auto px-5 py-3">
                {ordered.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No tasks allotted to {member.name} yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {ordered.slice(0, 30).map((t) => (
                      <div
                        key={t.key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F8F9FC] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {t.showName} — EP {t.epNo}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {t.stage} ({t.weight} pts) · #{t.taskId}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            t.bucket === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-700"
                              : t.bucket === "ONGOING"
                              ? "bg-sky-100 text-sky-700"
                              : t.bucket === "PAUSED_FLAG"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {t.statusLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedMemberId(null)}
                  className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <Link
                  href="/team-mis"
                  className="flex items-center gap-1 rounded-xl bg-[#5B5FC7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
                >
                  Full History in Team MIS <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        );
      })()}
    </AppShell>
  );
}
