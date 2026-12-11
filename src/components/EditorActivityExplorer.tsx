"use client";

import React, { useMemo, useState } from "react";
import { useApexStore } from "@/context/ApexStoreContext";
import { EpisodeTask } from "@/types/apex";
import {
  Calendar,
  Download,
  ExternalLink,
  FolderKanban,
  List,
} from "lucide-react";

interface ActivityEntry {
  ep: EpisodeTask;
  showName: string;
  stage: "1st Edit" | "Revision 1" | "Revision 2" | "QC Check" | "Final QC Review";
  weight: number;
  status: string;
  link: string;
  linkColor: "NONE" | "RED" | "GREEN";
  date: string;
}

function formatDateIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildHeatmapWeeks(
  numWeeks = 16
): Array<Array<{ date: string; label: string }>> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setDate(today.getDate() + (6 - today.getDay()));

  const totalDays = numWeeks * 7;
  const start = new Date(end);
  start.setDate(end.getDate() - (totalDays - 1));

  const weeks: Array<Array<{ date: string; label: string }>> = [];
  const current = new Date(start);

  for (let w = 0; w < numWeeks; w++) {
    const col: Array<{ date: string; label: string }> = [];
    for (let d = 0; d < 7; d++) {
      const iso = formatDateIso(current);
      const label = current.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      col.push({ date: iso, label });
      current.setDate(current.getDate() + 1);
    }
    weeks.push(col);
  }
  return weeks;
}

interface EditorActivityExplorerProps {
  editorId: string;
}

export function EditorActivityExplorer({ editorId }: EditorActivityExplorerProps) {
  const { users, episodes, shows } = useApexStore();
  const targetEditor = users.find((u) => u.id === editorId);

  const todayIso = useMemo(() => formatDateIso(new Date()), []);
  const [dateMode, setDateMode] = useState<"SINGLE" | "LAST_7" | "ALL">("ALL");
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<"DATE" | "SHOW">("DATE");

  const weeks = useMemo(() => buildHeatmapWeeks(16), []);

  const allEntries = useMemo<ActivityEntry[]>(() => {
    if (!editorId) return [];
    const targetNameLower = targetEditor?.name?.trim().toLowerCase() || "";
    const list: ActivityEntry[] = [];

    for (const ep of episodes) {
      const showName =
        shows.find((s) => s.id === ep.showId)?.tabName || "Unknown Show";
      const dateStr = ep.completedDate || ep.updatedAt.slice(0, 10);

      if (ep.edit1EditorId === editorId && ep.edit1Status === "DONE") {
        list.push({
          ep,
          showName,
          stage: "1st Edit",
          weight: 0.5,
          status: ep.edit1Status,
          link: ep.edit1Link,
          linkColor: ep.edit1LinkColor,
          date: dateStr,
        });
      }
      if (ep.rev1EditorId === editorId && ep.rev1Status === "DONE") {
        list.push({
          ep,
          showName,
          stage: "Revision 1",
          weight: 0.5,
          status: ep.rev1Status,
          link: ep.rev1Link,
          linkColor: ep.rev1LinkColor,
          date: dateStr,
        });
      }
      if (ep.rev2EditorId === editorId && ep.rev2Status === "DONE") {
        list.push({
          ep,
          showName,
          stage: "Revision 2",
          weight: 0.5,
          status: ep.rev2Status,
          link: ep.rev2Link,
          linkColor: ep.rev2LinkColor,
          date: dateStr,
        });
      }
      // Initial QC (0.5 - stacks with 1st Edit 0.5 to equal 1.0 when same person!)
      const didInitialQc =
        (ep.qcEditorId === editorId ||
          (targetNameLower &&
            ep.initialQcBy?.trim().toLowerCase() === targetNameLower)) &&
        (ep.initialQcStatus === "Qc done" || ep.edit1Status === "DONE");
      if (didInitialQc) {
        list.push({
          ep,
          showName,
          stage: "QC Check",
          weight: 0.5,
          status: "DONE",
          link: ep.rawVideoUrl,
          linkColor: "GREEN",
          date: dateStr,
        });
      }
      // BM / Reviewer Final QC (0.5)
      const didFinalQc1 =
        Boolean(targetNameLower) &&
        ep.qc1By?.trim().toLowerCase() === targetNameLower &&
        (ep.edit1LinkColor === "GREEN" || ep.edit1LinkColor === "RED");
      if (didFinalQc1) {
        list.push({
          ep,
          showName,
          stage: "Final QC Review",
          weight: 0.5,
          status: ep.edit1LinkColor === "GREEN" ? "APPROVED" : "REMARK",
          link: ep.edit1Link,
          linkColor: ep.edit1LinkColor,
          date: (ep.reviewedAt || ep.completedDate || ep.updatedAt).slice(0, 10),
        });
      }
      const didFinalQc2 =
        Boolean(targetNameLower) &&
        ep.qc2By?.trim().toLowerCase() === targetNameLower &&
        (ep.rev1LinkColor === "GREEN" || ep.rev1LinkColor === "RED");
      if (didFinalQc2) {
        list.push({
          ep,
          showName,
          stage: "Final QC Review",
          weight: 0.5,
          status: ep.rev1LinkColor === "GREEN" ? "APPROVED" : "REMARK",
          link: ep.rev1Link,
          linkColor: ep.rev1LinkColor,
          date: (ep.reviewedAt || ep.completedDate || ep.updatedAt).slice(0, 10),
        });
      }
    }

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [episodes, shows, editorId, targetEditor]);

  const pointsByDate = useMemo(() => {
    const map: Record<string, { pts: number; count: number }> = {};
    for (const item of allEntries) {
      if (!map[item.date]) map[item.date] = { pts: 0, count: 0 };
      map[item.date].pts = Number((map[item.date].pts + item.weight).toFixed(1));
      map[item.date].count += 1;
    }
    return map;
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    if (dateMode === "ALL") return allEntries;
    if (dateMode === "SINGLE") {
      return allEntries.filter((e) => e.date === selectedDate);
    }
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffIso = formatDateIso(cutoff);
    return allEntries.filter((e) => e.date >= cutoffIso);
  }, [allEntries, dateMode, selectedDate]);

  const groupedByShow = useMemo(() => {
    const map: Record<string, ActivityEntry[]> = {};
    for (const item of filteredEntries) {
      if (!map[item.showName]) map[item.showName] = [];
      map[item.showName].push(item);
    }
    return Object.entries(map);
  }, [filteredEntries]);

  const totalPoints = Number(
    filteredEntries.reduce((sum, e) => sum + e.weight, 0).toFixed(1)
  );

  const handleTileClick = (dateIso: string) => {
    setSelectedDate(dateIso);
    setDateMode("SINGLE");
  };

  const handleDateInputChange = (val: string) => {
    if (!val) return;
    setSelectedDate(val);
    setDateMode("SINGLE");
  };

  const handleExportCsv = () => {
    const headers = ["Date", "Show", "EP NO", "Task Id", "Stage", "Points", "QC", "Link"];
    const rows = filteredEntries.map((e) => [
      e.date,
      e.showName,
      e.ep.epNo,
      e.ep.taskId,
      e.stage,
      e.weight,
      e.linkColor,
      e.link || "",
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `WorkHistory_${targetEditor?.editorId || "editor"}_${
      dateMode === "SINGLE" ? selectedDate : dateMode
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Authentic GitHub Light emerald ramp
  const getTileColor = (pts: number) => {
    if (pts <= 0) return "bg-[#EBEDF0] border-slate-200/80";
    if (pts < 1.5) return "bg-[#9BE9A8] border-[#82DC93]";
    if (pts < 2.5) return "bg-[#40C463] border-[#30B052]";
    if (pts < 4.0) return "bg-[#30A14E] border-[#268B40]";
    return "bg-[#216E39] border-[#1A5A2E]";
  };

  return (
    <div className="space-y-5">
      {/* GitHub Light Activity Calendar Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {targetEditor?.name} ({targetEditor?.editorId}) - Daily Output Activity
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any tile to filter tasks completed on that date, or select a
              date below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-[#5B5FC7]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateInputChange(e.target.value)}
                className="bg-transparent text-xs text-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center rounded-xl border border-slate-200 bg-[#F8F9FC] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayIso);
                  setDateMode("SINGLE");
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  dateMode === "SINGLE" && selectedDate === todayIso
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDateMode("LAST_7")}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  dateMode === "LAST_7"
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => setDateMode("ALL")}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  dateMode === "ALL"
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All Dates
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>

        {/* Heatmap Grid */}
        <div className="overflow-x-auto pb-2">
          <div className="inline-flex items-start gap-2">
            <div className="flex flex-col gap-1.5 pt-0.5 text-[10px] font-medium text-slate-400">
              <span className="h-3.5 leading-3">Sun</span>
              <span className="h-3.5 leading-3">Mon</span>
              <span className="h-3.5 leading-3">Tue</span>
              <span className="h-3.5 leading-3">Wed</span>
              <span className="h-3.5 leading-3">Thu</span>
              <span className="h-3.5 leading-3">Fri</span>
              <span className="h-3.5 leading-3">Sat</span>
            </div>

            <div className="flex gap-1.5">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => {
                    const stats = pointsByDate[day.date];
                    const pts = stats?.pts || 0;
                    const isSelected =
                      dateMode === "SINGLE" && selectedDate === day.date;
                    const isFuture = day.date > todayIso;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={isFuture}
                        onClick={() => handleTileClick(day.date)}
                        title={`${day.label}: ${pts.toFixed(1)} pts (${
                          stats?.count || 0
                        } tasks)`}
                        className={`h-3.5 w-3.5 rounded-[3px] border transition ${
                          isFuture
                            ? "cursor-default border-transparent bg-slate-100 opacity-40"
                            : getTileColor(pts)
                        } ${
                          isSelected
                            ? "scale-125 ring-2 ring-[#5B5FC7] ring-offset-1 ring-offset-white"
                            : "hover:scale-110"
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Legend & Summary */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <div className="text-slate-500">
            Showing{" "}
            <strong className="text-slate-900">
              {dateMode === "SINGLE"
                ? selectedDate
                : dateMode === "LAST_7"
                ? "Last 7 Days"
                : "All Recorded Dates"}
            </strong>{" "}
            •{" "}
            <span className="font-mono font-semibold text-emerald-600">
              {filteredEntries.length} tasks ({totalPoints.toFixed(1)} pts)
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[2px] border border-slate-200 bg-[#EBEDF0]" />
            <span className="h-3 w-3 rounded-[2px] bg-[#9BE9A8]" />
            <span className="h-3 w-3 rounded-[2px] bg-[#40C463]" />
            <span className="h-3 w-3 rounded-[2px] bg-[#30A14E]" />
            <span className="h-3 w-3 rounded-[2px] bg-[#216E39]" />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* View Toggle */}
      <div className="flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm">
        <button
          type="button"
          onClick={() => setViewMode("DATE")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
            viewMode === "DATE"
              ? "bg-[#5B5FC7] text-white"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <List className="h-3.5 w-3.5" />
          Date Log View
        </button>
        <button
          type="button"
          onClick={() => setViewMode("SHOW")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
            viewMode === "SHOW"
              ? "bg-[#5B5FC7] text-white"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <FolderKanban className="h-3.5 w-3.5" />
          Show / Project View
        </button>
      </div>

      {/* Results Area */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No completed tasks recorded for{" "}
          <strong className="text-slate-800">
            {dateMode === "SINGLE" ? selectedDate : "this range"}
          </strong>
          . Click a green tile above or switch to <strong>All Dates</strong>.
        </div>
      ) : viewMode === "DATE" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Show / Project</th>
                  <th className="px-4 py-3">EP NO</th>
                  <th className="px-4 py-3">Task Id</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Output Pts</th>
                  <th className="px-4 py-3">BM QC</th>
                  <th className="px-4 py-3">Submitted Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((item, idx) => (
                  <tr
                    key={`${item.ep.id}-${item.stage}-${idx}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {item.date}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {item.showName}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      EP {item.ep.epNo}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {item.ep.taskId}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          item.stage === "1st Edit"
                            ? "bg-[#EEF2FF] text-[#5B5FC7]"
                            : item.stage === "QC Check"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {item.stage}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-emerald-600">
                      +{item.weight.toFixed(1)}
                    </td>
                    <td className="px-4 py-3">
                      {item.linkColor === "GREEN" ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Approved (Green)
                        </span>
                      ) : item.linkColor === "RED" ? (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          Remarks (Red)
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] text-slate-500">
                          Pending QC
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.link ? (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#5B5FC7] hover:underline"
                        >
                          {item.link.replace("https://", "")}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {groupedByShow.map(([showName, items]) => {
            const showPts = items.reduce((s, x) => s + x.weight, 0);
            const greenCount = items.filter((x) => x.linkColor === "GREEN").length;
            return (
              <div
                key={showName}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
              >
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {showName}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {items.length} completed tasks • {greenCount} approved Green
                    </p>
                  </div>
                  <span className="rounded-xl bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700">
                    {showPts.toFixed(1)} pts
                  </span>
                </div>

                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.ep.id}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8F9FC] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          EP {item.ep.epNo}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          #{item.ep.taskId}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 shadow-xs">
                          {item.stage}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[11px] text-slate-500">
                          {item.date}
                        </span>
                        {item.link && (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#5B5FC7] hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
