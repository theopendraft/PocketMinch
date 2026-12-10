"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import { CheckCircle2, Download } from "lucide-react";

export default function EodPage() {
  const { currentUser, episodes, shows, eodSubmissions, submitEod } =
    useApexStore();
  const [notes, setNotes] = useState("");
  const [submittedBanner, setSubmittedBanner] = useState(false);

  const isEditor = currentUser?.role === "editor";

  const myEdit1Done = currentUser
    ? episodes.filter(
        (e) => e.edit1EditorId === currentUser.id && e.edit1Status === "DONE"
      ).length
    : 0;
  const myRevDone = currentUser
    ? episodes.filter(
        (e) =>
          (e.rev1EditorId === currentUser.id && e.rev1Status === "DONE") ||
          (e.rev2EditorId === currentUser.id && e.rev2Status === "DONE")
      ).length
    : 0;
  const myFlagged = currentUser
    ? episodes.filter(
        (e) =>
          (e.edit1EditorId === currentUser.id && e.edit1Status === "FLAG") ||
          (e.rev1EditorId === currentUser.id && e.rev1Status === "FLAG")
      ).length
    : 0;
  const weightedPts = Number((myEdit1Done * 1.0 + myRevDone * 0.5).toFixed(1));

  const exportCsv = () => {
    if (!currentUser) return;
    const rows = episodes
      .filter(
        (e) =>
          e.edit1EditorId === currentUser.id ||
          e.rev1EditorId === currentUser.id ||
          e.rev2EditorId === currentUser.id
      )
      .map((e) => [
        shows.find((s) => s.id === e.showId)?.tabName || "Show",
        e.epNo,
        e.taskId,
        e.edit1EditorId === currentUser.id ? e.edit1Status : e.rev1Status,
        e.edit1EditorId === currentUser.id ? e.edit1Link : e.rev1Link,
      ]);
    const csv = [["Show", "EP NO", "Task Id", "Status", "Link"], ...rows]
      .map((r) => r.join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `EOD_${currentUser.editorId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="EOD Reports"
      subtitle={
        isEditor
          ? "Auto-compiled from your Daily Tasks — zero manual EOD sheet typing"
          : "Daily editor work submissions across the team"
      }
      allowedRoles={["editor", "bm", "admin"]}
    >
      {isEditor ? (
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Today&apos;s Auto-Compiled EOD Summary
              </h2>
              <button
                type="button"
                onClick={exportCsv}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5">
                <p className="text-xl font-bold text-emerald-600">{myEdit1Done}</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  1st Edits
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5">
                <p className="text-xl font-bold text-amber-600">{myRevDone}</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Revisions
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5">
                <p className="text-xl font-bold text-rose-600">{myFlagged}</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Flagged
                </p>
              </div>
              <div className="rounded-xl border border-[#5B5FC7]/20 bg-[#EEF2FF]/60 p-3.5">
                <p className="font-mono text-xl font-bold text-[#5B5FC7]">
                  {weightedPts.toFixed(1)}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#5B5FC7]">
                  Output Pts
                </p>
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Optional Handover / Blocker Notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any notes for your Brand Manager..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-xs text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                submitEod(notes);
                setSubmittedBanner(true);
                setTimeout(() => setSubmittedBanner(false), 3000);
              }}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5B5FC7] py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4B4FB5]"
            >
              <CheckCircle2 className="h-4 w-4" /> Submit EOD Report
            </button>

            {submittedBanner && (
              <p className="mt-2.5 text-center text-xs font-semibold text-emerald-600">
                EOD submitted and visible to Brand Managers & Senior Management.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-slate-900">
            Submitted Editor EOD Logs
          </h2>
          {eodSubmissions.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              No editors have submitted an EOD log yet today.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 font-semibold">Editor</th>
                  <th className="pb-2.5 font-semibold">Date</th>
                  <th className="pb-2.5 font-semibold">1st Edits</th>
                  <th className="pb-2.5 font-semibold">Revisions</th>
                  <th className="pb-2.5 font-semibold">Flagged</th>
                  <th className="pb-2.5 font-semibold">Output Pts</th>
                  <th className="pb-2.5 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eodSubmissions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 font-semibold text-slate-900">
                      {s.editorName}{" "}
                      <span className="font-mono text-[10px] text-slate-400">
                        {s.editorTag}
                      </span>
                    </td>
                    <td className="py-3 text-slate-500">{s.logDate}</td>
                    <td className="py-3 font-semibold text-emerald-600">
                      {s.edit1Completed}
                    </td>
                    <td className="py-3 font-semibold text-amber-600">
                      {s.revCompleted}
                    </td>
                    <td className="py-3 font-semibold text-rose-600">
                      {s.flaggedCount}
                    </td>
                    <td className="py-3 font-mono font-bold text-[#5B5FC7]">
                      {s.weightedPoints.toFixed(1)}
                    </td>
                    <td className="py-3 text-slate-600">{s.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
