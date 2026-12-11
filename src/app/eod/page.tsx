"use client";

import React, { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import { CheckCircle2, Download, FileSpreadsheet } from "lucide-react";

type EodRoleFilter = "ALL" | "editor" | "bm" | "admin";

export default function EodPage() {
  const { currentUser, users, episodes, shows, eodSubmissions, submitEod } =
    useApexStore();
  const [notes, setNotes] = useState("");
  const [submittedBanner, setSubmittedBanner] = useState(false);
  const [roleFilter, setRoleFilter] = useState<EodRoleFilter>("ALL");

  const myNameLower = currentUser?.name?.trim().toLowerCase() || "";

  // Auto-compiled metrics for the logged-in user (Editor, BM, OR Admin)
  const myEdit1Done = useMemo(() => {
    if (!currentUser) return 0;
    return episodes.filter(
      (e) => e.edit1EditorId === currentUser.id && e.edit1Status === "DONE"
    ).length;
  }, [currentUser, episodes]);

  const myInitialQcDone = useMemo(() => {
    if (!currentUser) return 0;
    return episodes.filter(
      (e) =>
        (e.qcEditorId === currentUser.id ||
          (e.initialQcBy &&
            e.initialQcBy.trim().toLowerCase() === myNameLower)) &&
        (e.initialQcStatus === "Qc done" || e.edit1Status === "DONE")
    ).length;
  }, [currentUser, episodes, myNameLower]);

  const myBmQcDone = useMemo(() => {
    if (!currentUser) return 0;
    return episodes.filter(
      (e) =>
        (e.qc1By &&
          e.qc1By.trim().toLowerCase() === myNameLower &&
          (e.edit1LinkColor === "GREEN" || e.edit1LinkColor === "RED")) ||
        (e.qc2By &&
          e.qc2By.trim().toLowerCase() === myNameLower &&
          (e.rev1LinkColor === "GREEN" || e.rev1LinkColor === "RED"))
    ).length;
  }, [currentUser, episodes, myNameLower]);

  const myTotalQcDone = myInitialQcDone + myBmQcDone;

  const myRevDone = useMemo(() => {
    if (!currentUser) return 0;
    return episodes.filter(
      (e) =>
        (e.rev1EditorId === currentUser.id && e.rev1Status === "DONE") ||
        (e.rev2EditorId === currentUser.id && e.rev2Status === "DONE")
    ).length;
  }, [currentUser, episodes]);

  const myFlagged = useMemo(() => {
    if (!currentUser) return 0;
    return episodes.filter(
      (e) =>
        (e.edit1EditorId === currentUser.id && e.edit1Status === "FLAG") ||
        (e.rev1EditorId === currentUser.id && e.rev1Status === "FLAG") ||
        (e.qcEditorId === currentUser.id && e.initialQcStatus === "FLAG")
    ).length;
  }, [currentUser, episodes]);

  // Exact weights: Edit 0.5, QC 0.5 (QC+Edit same person = 1.0), Rev 0.5
  const weightedPts = Number(
    (myEdit1Done * 0.5 + myTotalQcDone * 0.5 + myRevDone * 0.5).toFixed(1)
  );

  // Role-based EOD visibility:
  // - Admin: sees ALL EOD reports (Editors + BMs + Admins)
  // - BM: sees own EOD + ALL Editors' EOD reports
  // - Editor: sees ONLY own EOD reports
  const visibleSubmissions = useMemo(() => {
    if (!currentUser) return [];
    return eodSubmissions.filter((sub) => {
      const submitter = users.find((u) => u.id === sub.editorId);
      const subRole = sub.submitterRole || submitter?.role || "editor";

      if (currentUser.role === "editor") {
        return sub.editorId === currentUser.id;
      }
      if (currentUser.role === "bm") {
        const allowed = sub.editorId === currentUser.id || subRole === "editor";
        if (!allowed) return false;
      }
      // Admin sees everything
      if (roleFilter !== "ALL" && subRole !== roleFilter) return false;
      return true;
    });
  }, [currentUser, eodSubmissions, users, roleFilter]);

  const exportCsv = () => {
    if (!currentUser) return;
    const rows: string[][] = [];
    for (const e of episodes) {
      const showName = shows.find((s) => s.id === e.showId)?.tabName || "Show";
      if (e.edit1EditorId === currentUser.id) {
        rows.push([showName, e.epNo, e.taskId, "1st Edit (0.5)", e.edit1Status, e.edit1Link || ""]);
      }
      if (
        e.qcEditorId === currentUser.id ||
        (e.initialQcBy && e.initialQcBy.trim().toLowerCase() === myNameLower)
      ) {
        rows.push([showName, e.epNo, e.taskId, "Initial QC (0.5)", e.initialQcStatus, e.rawVideoUrl || ""]);
      }
      if (e.qc1By && e.qc1By.trim().toLowerCase() === myNameLower) {
        rows.push([showName, e.epNo, e.taskId, "Final QC Review (0.5)", e.edit1LinkColor, e.edit1Link || ""]);
      }
      if (e.rev1EditorId === currentUser.id) {
        rows.push([showName, e.epNo, e.taskId, "Revision 1 (0.5)", e.rev1Status, e.rev1Link || ""]);
      }
    }
    const csv = [["Show", "EP NO", "Task Id", "Stage", "Status", "Link"], ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `EOD_${currentUser.editorId}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="EOD Reports"
      subtitle={
        currentUser?.role === "admin"
          ? "Submit your EOD and review all Editor & Brand Manager daily EOD logs"
          : currentUser?.role === "bm"
          ? "Submit your own BM QC EOD report and review all Editor EOD logs"
          : "Auto-compiled from your Daily Tasks (Edits + QC + Revisions) — zero manual EOD sheet typing"
      }
      allowedRoles={["editor", "bm", "admin"]}
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Submit Own EOD Card (Available for Editors, BMs, AND Admins!) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Today&apos;s Auto-Compiled EOD Summary — {currentUser?.name}
              </h2>
              <p className="text-[11px] text-slate-500">
                Weighted scoring: Edit Only (0.5) · QC Only (0.5) · QC + Edit (1.0) · Revision (0.5)
              </p>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export My EOD CSV
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
            <div className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5">
              <p className="text-xl font-bold text-emerald-600">{myEdit1Done}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                1st Edits (0.5)
              </p>
            </div>
            <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3.5">
              <p className="text-xl font-bold text-sky-600">{myTotalQcDone}</p>
              <p className="mt-0.5 text-[11px] font-medium text-sky-700">
                QC Done (0.5)
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3.5">
              <p className="text-xl font-bold text-amber-600">{myRevDone}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                Revisions (0.5)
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
                Total Points
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Handover / Blocker Notes (Optional)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  currentUser?.role === "bm"
                    ? "Summary of shows reviewed, pending remarks, or upload blockers..."
                    : "Any notes for your Brand Manager / Admin..."
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                submitEod(notes, true);
                setNotes("");
                setSubmittedBanner(true);
                setTimeout(() => setSubmittedBanner(false), 4000);
              }}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#5B5FC7] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4B4FB5]"
            >
              <CheckCircle2 className="h-4 w-4" /> Submit EOD &amp; End Shift
            </button>
          </div>

          {submittedBanner && (
            <p className="mt-2.5 text-xs font-semibold text-emerald-600">
              EOD submitted &amp; shift ended! Completed daily count reset to 0 (any pending tasks stay in your stack).
            </p>
          )}
        </div>

        {/* Submitted EOD Reports Table (Role-Scoped) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#5B5FC7]" />
              <h2 className="text-sm font-bold text-slate-900">
                {currentUser?.role === "admin"
                  ? "All Team EOD Reports (Editors, BMs & Admins)"
                  : currentUser?.role === "bm"
                  ? "My EOD & All Editor EOD Reports"
                  : "My Submitted EOD History"}
              </h2>
            </div>

            {currentUser?.role !== "editor" && (
              <div className="flex items-center rounded-xl border border-slate-200 bg-[#F8F9FC] p-0.5 text-[11px] font-semibold">
                {(
                  (currentUser?.role === "admin"
                    ? [
                        ["ALL", "All"],
                        ["editor", "Editors"],
                        ["bm", "BMs"],
                        ["admin", "Admins"],
                      ]
                    : [
                        ["ALL", "All Visible"],
                        ["editor", "Editors"],
                        ["bm", "My BM EOD"],
                      ]) as Array<[EodRoleFilter, string]>
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setRoleFilter(k)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      roleFilter === k
                        ? "bg-white text-[#5B5FC7] shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleSubmissions.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              No EOD reports submitted yet for this view. Click &ldquo;Submit EOD Report&rdquo; above to log today&apos;s output.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 font-semibold">Team Member</th>
                    <th className="pb-2.5 font-semibold">Role</th>
                    <th className="pb-2.5 font-semibold">Date</th>
                    <th className="pb-2.5 font-semibold">Edits</th>
                    <th className="pb-2.5 font-semibold">QC Done</th>
                    <th className="pb-2.5 font-semibold">Revisions</th>
                    <th className="pb-2.5 font-semibold">Flagged</th>
                    <th className="pb-2.5 font-semibold">Total Pts</th>
                    <th className="pb-2.5 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleSubmissions.map((s) => {
                    const member = users.find((u) => u.id === s.editorId);
                    const subRole = s.submitterRole || member?.role || "editor";
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-3 font-semibold text-slate-900">
                          <div className="flex items-center gap-1.5">
                            <span>{s.editorName}</span>
                            {member?.seniority === "Junior" && (
                              <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                                Jr
                              </span>
                            )}
                            <span className="font-mono text-[10px] text-slate-400">
                              {s.editorTag}
                            </span>
                          </div>
                        </td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              subRole === "bm"
                                ? "bg-indigo-50 text-indigo-700"
                                : subRole === "admin"
                                ? "bg-purple-50 text-purple-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {subRole}
                          </span>
                        </td>
                        <td className="py-3 text-slate-500">{s.logDate}</td>
                        <td className="py-3 font-semibold text-emerald-600">
                          {s.edit1Completed}
                        </td>
                        <td className="py-3 font-semibold text-sky-600">
                          {s.qcCompleted || 0}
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
                        <td className="py-3 text-slate-600">
                          {s.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
