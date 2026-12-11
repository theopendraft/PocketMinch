"use client";

import React from "react";
import {
  EditorBandwidth,
  EodSubmission,
  EpisodeTask,
  ShowTab,
  TaskEvent,
  UserProfile,
} from "@/types/apex";
import { getInitials, getPresenceDot } from "@/components/AppShell";
import { computeStudioTat } from "@/lib/tat";
import {
  Activity,
  BarChart3,
  Clock,
  Flag,
  Layers,
  UploadCloud,
} from "lucide-react";

interface AnalyticsDashboardProps {
  shows: ShowTab[];
  episodes: EpisodeTask[];
  bandwidths: EditorBandwidth[];
  users: UserProfile[];
  events: TaskEvent[];
  eodSubmissions: EodSubmission[];
}

export function AnalyticsDashboard({
  shows,
  episodes,
  bandwidths,
  users,
  events,
  eodSubmissions,
}: AnalyticsDashboardProps) {
  const totalEpisodes = episodes.length;
  const uploadedCount = episodes.filter((e) => e.uploadStatus === "YES").length;
  const flaggedEpisodes = episodes.filter(
    (e) => e.edit1Status === "FLAG" || e.rev1Status === "FLAG"
  );
  const unassignedCount = episodes.filter((e) => !e.edit1EditorId).length;
  const overallCompletionPct =
    totalEpisodes > 0 ? Math.round((uploadedCount / totalEpisodes) * 100) : 0;
  const tat = computeStudioTat(episodes);

  const getUserName = (id: string | null) => {
    if (!id) return "—";
    const u = users.find((x) => x.id === id);
    return u ? `${u.name} (${u.editorId})` : id;
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Cards — 1px Hairline + Tabular Nums */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#52525B]">
            <span>Total Episodes</span>
            <Layers className="h-4 w-4 text-[#9CA3AF]" />
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.03em] text-[#111827] tabular-nums">
            {totalEpisodes}
          </p>
          <p className="mt-1 text-[12px] text-[#9CA3AF] tabular-nums">
            {unassignedCount} unassigned
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#52525B]">
            <span>Final Uploaded</span>
            <UploadCloud className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.03em] text-emerald-700 tabular-nums">
            {uploadedCount}{" "}
            <span className="text-[14px] font-medium text-[#9CA3AF]">
              ({overallCompletionPct}%)
            </span>
          </p>
          <p className="mt-1 text-[12px] text-[#9CA3AF]">
            PocketMinch live sync
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#52525B]">
            <span>Active Red Flags</span>
            <Flag className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.03em] text-rose-600 tabular-nums">
            {flaggedEpisodes.length}
          </p>
          <p className="mt-1 text-[12px] text-[#9CA3AF]">
            Bandwidth auto-freed
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-[12px] font-medium text-[#52525B]">
            <span>Studio TAT &amp; SLA</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#111827] tabular-nums">
            {tat.avgEditHours !== null ? `${tat.avgEditHours}h` : "—"}{" "}
            <span className="text-[12px] font-normal text-[#9CA3AF]">edit</span>{" "}
            / {tat.avgQcHours !== null ? `${tat.avgQcHours}h` : "—"}{" "}
            <span className="text-[12px] font-normal text-[#9CA3AF]">QC</span>
          </p>
          <p className="mt-1 text-[12px] text-rose-600 tabular-nums">
            {tat.overdueCount} aged &gt; 24h · {eodSubmissions.length} EODs
          </p>
        </div>
      </div>

      {/* Show Progress + Editor Efficiency MIS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#5B5FC7]" />
            <h3 className="text-sm font-bold text-slate-900">
              Show-wise Pipeline Progress
            </h3>
          </div>
          <div className="space-y-3.5">
            {shows.map((show) => {
              const showEps = episodes.filter((e) => e.showId === show.id);
              const total = showEps.length;
              const edit1Done = showEps.filter((e) => e.edit1Status === "DONE").length;
              const uploaded = showEps.filter((e) => e.uploadStatus === "YES").length;
              const flagged = showEps.filter((e) => e.edit1Status === "FLAG").length;
              const pct = total > 0 ? Math.round((uploaded / total) * 100) : 0;

              return (
                <div
                  key={show.id}
                  className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {show.tabName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {show.brandName}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#5B5FC7]">
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-[#5B5FC7]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span>Rows: {total}</span>
                    <span className="text-[#5B5FC7]">1st Edit Done: {edit1Done}</span>
                    <span className="text-emerald-600">Uploaded: {uploaded}</span>
                    {flagged > 0 && (
                      <span className="text-rose-600">Flagged: {flagged}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Editor Efficiency & Daily Output Table */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-slate-900">
              Editor Efficiency & Daily Output
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Editor</th>
                  <th className="pb-2 font-semibold">Daily Output</th>
                  <th className="pb-2 font-semibold">1st-Pass Green</th>
                  <th className="pb-2 font-semibold">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bandwidths.map((b) => (
                  <tr key={b.editor.id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-bold text-[#5B5FC7]">
                          {getInitials(b.editor.name)}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white ${getPresenceDot(
                              b.editor.presenceStatus
                            )}`}
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {b.editor.name}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            {b.editor.editorId}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 font-mono text-slate-800">
                      <strong>{b.totalDailyLoad.toFixed(1)}</strong> /{" "}
                      {b.capacity.toFixed(1)}{" "}
                      <span className="text-[10px] text-slate-400">
                        ({b.completedLoad.toFixed(1)} done)
                      </span>
                    </td>
                    <td className="py-2.5 font-mono font-semibold">
                      {b.firstPassApprovalPct !== null ? (
                        <span
                          className={
                            b.firstPassApprovalPct >= 75
                              ? "text-emerald-600"
                              : "text-amber-600"
                          }
                        >
                          {b.firstPassApprovalPct}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          b.status === "over_target"
                            ? "bg-amber-50 text-amber-700"
                            : b.status === "target_met"
                            ? "bg-emerald-50 text-emerald-700"
                            : b.status === "under_target"
                            ? "bg-slate-100 text-slate-600"
                            : "bg-[#EEF2FF] text-[#5B5FC7]"
                        }`}
                      >
                        {b.status === "over_target"
                          ? "Over Target"
                          : b.status === "target_met"
                          ? "Target Met"
                          : b.status === "under_target"
                          ? "Open Slots"
                          : "On Track"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Flagged Episodes + Audit Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-rose-600">
            <Flag className="h-4 w-4" />
            Flagged Episodes Requiring BM Action
          </h3>
          {flaggedEpisodes.length === 0 ? (
            <p className="text-xs text-slate-400">No active red flags right now.</p>
          ) : (
            <div className="space-y-2.5">
              {flaggedEpisodes.map((ep) => (
                <div
                  key={ep.id}
                  className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      EP {ep.epNo} (Task {ep.taskId})
                    </span>
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      RED FLAG
                    </span>
                  </div>
                  <p className="mt-1 text-rose-700">
                    {ep.edit1FlagReason || ep.rev1FlagReason || "Raw file issue"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    By {getUserName(ep.edit1EditorId)} • Sheet Row {ep.sheetRowNumber}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Live Audit Trail & Reallocation History
          </h3>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-2.5 text-xs"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-[#5B5FC7]">
                    {ev.showName} • EP {ev.epNo}
                  </span>
                  <span>{new Date(ev.createdAt).toLocaleTimeString()}</span>
                </div>
                <p className="mt-0.5 text-slate-800">{ev.summary}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  By {ev.actorName} • Stage: {ev.stage}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
