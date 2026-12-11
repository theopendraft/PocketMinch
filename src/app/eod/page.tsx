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
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
                Today&apos;s Auto-Compiled EOD Summary — {currentUser?.name}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#52525B]">
                Weighted scoring: Edit Only (0.5) · QC Only (0.5) · QC + Edit (1.0) · Revision (0.5)
              </p>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC]"
            >
              <Download className="h-3.5 w-3.5 text-[#52525B]" /> Export My EOD CSV
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-[11px] font-medium text-[#52525B]">
                1st Edits (0.5)
              </p>
              <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-emerald-700 tabular-nums">
                {myEdit1Done}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-[11px] font-medium text-[#52525B]">
                QC Done (0.5)
              </p>
              <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-sky-700 tabular-nums">
                {myTotalQcDone}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-[11px] font-medium text-[#52525B]">
                Revisions (0.5)
              </p>
              <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-amber-700 tabular-nums">
                {myRevDone}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-[11px] font-medium text-[#52525B]">
                Flagged
              </p>
              <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-rose-600 tabular-nums">
                {myFlagged}
              </p>
            </div>
            <div className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/60 p-4">
              <p className="text-[11px] font-semibold text-[#4338CA]">
                Total Points
              </p>
              <p className="mt-1 font-mono text-[24px] font-semibold tracking-[-0.03em] text-[#4338CA] tabular-nums">
                {weightedPts.toFixed(1)}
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
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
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
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#52525B]">
                    <th className="pb-3 font-medium">Team Member</th>
                    <th className="pb-3 font-medium">Role</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 text-right font-medium">Edits</th>
                    <th className="pb-3 text-right font-medium">QC Done</th>
                    <th className="pb-3 text-right font-medium">Revisions</th>
                    <th className="pb-3 text-right font-medium">Flagged</th>
                    <th className="pb-3 text-right font-medium">Total Pts</th>
                    <th className="pb-3 pl-4 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {visibleSubmissions.map((s) => {
                    const member = users.find((u) => u.id === s.editorId);
                    const subRole = s.submitterRole || member?.role || "editor";
                    return (
                      <tr key={s.id} className="transition-colors hover:bg-[#F8FAFC]">
                        <td className="py-3.5 font-medium text-[#111827]">
                          <div className="flex items-center gap-1.5">
                            <span>{s.editorName}</span>
                            {member?.seniority === "Junior" && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                                Jr
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-[#9CA3AF]">
                              {s.editorTag}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              subRole === "bm"
                                ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80"
                                : subRole === "admin"
                                ? "bg-purple-50 text-purple-700 ring-1 ring-purple-200/80"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {subRole}
                          </span>
                        </td>
                        <td className="py-3.5 text-[#52525B] tabular-nums">{s.logDate}</td>
                        <td className="py-3.5 text-right font-medium text-emerald-700 tabular-nums">
                          {s.edit1Completed}
                        </td>
                        <td className="py-3.5 text-right font-medium text-sky-700 tabular-nums">
                          {s.qcCompleted || 0}
                        </td>
                        <td className="py-3.5 text-right font-medium text-amber-700 tabular-nums">
                          {s.revCompleted}
                        </td>
                        <td className="py-3.5 text-right font-medium text-rose-600 tabular-nums">
                          {s.flaggedCount}
                        </td>
                        <td className="py-3.5 text-right font-mono font-semibold text-[#4338CA] tabular-nums">
                          {s.weightedPoints.toFixed(1)}
                        </td>
                        <td className="py-3.5 pl-4 text-[#52525B]">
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
