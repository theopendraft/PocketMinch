"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell, getPresenceDot } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  checkAllocationWarning,
  WEIGHT_EDIT1,
  WEIGHT_REVISION,
} from "@/lib/bandwidth";
import { EditorBandwidth, EpisodeTask, StageStatus } from "@/types/apex";
import {
  AlertTriangle,
  ClipboardPaste,
  ExternalLink,
  Gauge,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";

interface PendingOverride {
  episodeId: string;
  epNo: string;
  stage: "edit1" | "rev1" | "rev2";
  targetEditorId: string;
  targetName: string;
  projectedLoad: number;
  capacity: number;
  inProgressWarning: boolean;
  suggestions: EditorBandwidth[];
}

export default function ProductionSheetPage() {
  const {
    authorizedShows,
    episodes,
    users,
    bandwidths,
    addShowTab,
    bulkAddEpisodes,
    assignEditor,
    bulkAssignEditor,
    bmReviewVideo,
    updateEpisodeCell,
  } = useApexStore();

  const [activeShowId, setActiveShowId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkEditorId, setBulkEditorId] = useState("");
  const [showBandwidthStrip, setShowBandwidthStrip] = useState(false);

  // Modals
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [genStartEp, setGenStartEp] = useState("221");
  const [genCount, setGenCount] = useState("10");
  const [genStartTask, setGenStartTask] = useState("115801");
  const [newShowModalOpen, setNewShowModalOpen] = useState(false);
  const [newShowName, setNewShowName] = useState("");
  const [newShowTarget, setNewShowTarget] = useState("30");
  const [pendingOverride, setPendingOverride] = useState<PendingOverride | null>(
    null
  );
  const [reviewModal, setReviewModal] = useState<{
    ep: EpisodeTask;
    stage: "edit1" | "rev1";
  } | null>(null);
  const [reviewRemark, setReviewRemark] = useState("");
  const [reviewAssignEditorId, setReviewAssignEditorId] = useState("");
  const [assetModal, setAssetModal] = useState<EpisodeTask | null>(null);
  const [assetRawDraft, setAssetRawDraft] = useState("");
  const [assetScriptDraft, setAssetScriptDraft] = useState("");
  const [linkEditModal, setLinkEditModal] = useState<{
    ep: EpisodeTask;
    stage: "edit1" | "rev1";
  } | null>(null);
  const [linkEditDraft, setLinkEditDraft] = useState("");

  useEffect(() => {
    if (!activeShowId && authorizedShows.length > 0) {
      setActiveShowId(authorizedShows[0].id);
    }
  }, [authorizedShows, activeShowId]);

  const editors = useMemo(
    () => users.filter((u) => u.role === "editor" && u.active),
    [users]
  );

  // QC pool includes both Editors and Brand Managers
  const qcTeam = useMemo(
    () => users.filter((u) => (u.role === "editor" || u.role === "bm") && u.active),
    [users]
  );

  const visibleEpisodes = useMemo(() => {
    return episodes
      .filter((e) => e.showId === activeShowId)
      .filter((e) => {
        if (filter === "UNASSIGNED") return !e.edit1EditorId;
        if (filter === "IN_PROGRESS") return e.remarks === "IN_PROGRESS";
        if (filter === "FLAGGED")
          return e.edit1Status === "FLAG" || e.rev1Status === "FLAG";
        if (filter === "UPLOADED") return e.uploadStatus === "YES";
        return true;
      })
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          e.epNo.toLowerCase().includes(q) ||
          e.taskId.toLowerCase().includes(q) ||
          e.remarks.toLowerCase().includes(q)
        );
      });
  }, [episodes, activeShowId, filter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === visibleEpisodes.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleEpisodes.map((e) => e.id));
    }
  };

  const handleEditorChange = (
    ep: EpisodeTask,
    stage: "edit1" | "rev1" | "rev2",
    newEditorId: string
  ) => {
    const cleanId = newEditorId || null;
    if (!cleanId) {
      assignEditor(ep.id, stage, null);
      return;
    }

    const weight = stage === "edit1" ? WEIGHT_EDIT1 : WEIGHT_REVISION;
    const check = checkAllocationWarning(bandwidths, cleanId, weight);
    const currentStatus =
      stage === "edit1"
        ? ep.edit1Status
        : stage === "rev1"
        ? ep.rev1Status
        : ep.rev2Status;
    const currentOwner =
      stage === "edit1"
        ? ep.edit1EditorId
        : stage === "rev1"
        ? ep.rev1EditorId
        : ep.rev2EditorId;
    const inProgressWarning = Boolean(
      currentOwner && currentOwner !== cleanId && currentStatus === "IN_PROGRESS"
    );

    if ((check && check.wouldExceed) || inProgressWarning) {
      setPendingOverride({
        episodeId: ep.id,
        epNo: ep.epNo,
        stage,
        targetEditorId: cleanId,
        targetName: check?.targetName || "Selected Editor",
        projectedLoad: check?.projectedLoad || 0,
        capacity: check?.capacity || 0,
        inProgressWarning,
        suggestions: check?.suggestions || [],
      });
      return;
    }

    assignEditor(ep.id, stage, cleanId, false);
  };

  const handleBulkPasteSubmit = () => {
    if (!activeShowId || !pasteText.trim()) return;
    const lines = pasteText
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    const rows = lines.map((line, i) => {
      const cols = line.split(/\t|,/).map((c) => c.trim());
      return {
        epNo: cols[0] || String(i + 1),
        taskId: cols[1] || String(116000 + i),
        rawVideoUrl: cols[2] || "",
        scriptUrl: cols[3] || "",
        edit1EditorTag: cols[4] || "",
      };
    });
    bulkAddEpisodes(activeShowId, rows);
    setPasteText("");
    setPasteModalOpen(false);
  };

  const handleBulkGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShowId) return;
    const startEp = parseInt(genStartEp, 10) || 1;
    const count = Math.min(100, Math.max(1, parseInt(genCount, 10) || 10));
    const startTask = parseInt(genStartTask, 10) || 115800;

    const rows = Array.from({ length: count }, (_, idx) => ({
      epNo: String(startEp + idx),
      taskId: String(startTask + idx),
    }));
    bulkAddEpisodes(activeShowId, rows);
    setGenModalOpen(false);
  };

  const handleCreateShow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowName.trim()) return;
    const created = addShowTab(
      newShowName.trim(),
      "Pocket — Apex Internal 2",
      parseInt(newShowTarget, 10) || 30
    );
    if (created) setActiveShowId(created.id);
    setNewShowName("");
    setNewShowModalOpen(false);
  };

  const handleBulkAssign = () => {
    if (!bulkEditorId || selectedIds.length === 0) return;
    bulkAssignEditor(selectedIds, "edit1", bulkEditorId);
    setSelectedIds([]);
    setBulkEditorId("");
  };

  return (
    <AppShell
      title="Production Sheet"
      subtitle="Light Google Sheets replica synced live with Editor Kanban & Admin Analytics"
      allowedRoles={["bm", "admin"]}
      fullBleed
      headerRight={
        <button
          type="button"
          onClick={() => setShowBandwidthStrip((v) => !v)}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            showBandwidthStrip
              ? "border-[#5B5FC7] bg-[#EEF2FF] text-[#5B5FC7]"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Gauge className="h-3.5 w-3.5" />
          Editor Bandwidth
        </button>
      }
    >
      {/* Collapsible Live Bandwidth & Presence Strip */}
      {showBandwidthStrip && (
        <div className="border-b border-slate-200 bg-[#F8F9FC] px-4 py-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {bandwidths.map((b) => (
              <div
                key={b.editor.id}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs shadow-xs ${
                  b.status === "over_target"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : b.status === "target_met"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-800"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${getPresenceDot(
                    b.editor.presenceStatus
                  )}`}
                />
                <span className="font-semibold">{b.editor.name}</span>
                <span className="font-mono text-[11px] font-bold">
                  {b.totalDailyLoad.toFixed(1)}/{b.capacity.toFixed(1)}
                </span>
                <span className="text-[10px] opacity-70">
                  ({b.completedLoad.toFixed(1)} done)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clean Spreadsheet Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find EP or Task Id..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex max-w-full items-center overflow-x-auto rounded-xl border border-slate-200 bg-[#F8F9FC] p-0.5 text-[11px]">
            {["ALL", "UNASSIGNED", "IN_PROGRESS", "FLAGGED", "UPLOADED"].map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    filter === f
                      ? "bg-white text-[#5B5FC7] shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {f === "ALL" ? "All" : f.replace("_", " ")}
                </button>
              )
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#5B5FC7]/30 bg-[#EEF2FF] px-2.5 py-1 text-xs">
              <Users className="h-3.5 w-3.5 text-[#5B5FC7]" />
              <span className="font-semibold text-[#5B5FC7]">
                {selectedIds.length} selected
              </span>
              <select
                value={bulkEditorId}
                onChange={(e) => setBulkEditorId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-800"
              >
                <option value="">Assign 1st Editor...</option>
                {editors.map((ed) => (
                  <option key={ed.id} value={ed.id}>
                    {ed.name} ({ed.editorId})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkAssign}
                disabled={!bulkEditorId}
                className="rounded-lg bg-[#5B5FC7] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#4B4FB5] disabled:opacity-40"
              >
                Apply
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-emerald-600" />
            Bulk Paste
          </button>
          <button
            type="button"
            onClick={() => setGenModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#5B5FC7] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#4B4FB5]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Bulk Add Episodes
          </button>
        </div>
      </div>

      {/* Authentic Light Google Sheets Canvas */}
      <div className="flex-1 overflow-auto bg-white">
        {authorizedShows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-12 text-center">
            <Layers className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No shows assigned to your account yet.
            </p>
            <button
              type="button"
              onClick={() => setNewShowModalOpen(true)}
              className="mt-3 rounded-xl bg-[#5B5FC7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
            >
              + Create Show Tab
            </button>
          </div>
        ) : (
          <table className="w-full min-w-[1520px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#F8F9FA] text-[11px] font-bold text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="w-10 border-r border-slate-200 px-2.5 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={
                      visibleEpisodes.length > 0 &&
                      selectedIds.length === visibleEpisodes.length
                    }
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="w-10 border-r border-slate-200 px-2 py-2 text-center font-mono text-[10px] text-slate-400">
                  #
                </th>
                <th className="sticky left-0 z-20 border-r border-slate-200 bg-[#F8F9FA] px-3 py-2">A · EP NO</th>
                <th className="border-r border-slate-200 px-3 py-2">B · Task Id</th>
                <th className="border-r border-slate-200 px-3 py-2">C · Remarks</th>
                <th className="border-r border-slate-200 px-3 py-2">D–E · Assets</th>
                <th className="border-r border-slate-200 bg-sky-50/70 px-3 py-2 text-sky-700">
                  F · QC Assign (0.5)
                </th>
                <th className="border-r border-slate-200 bg-[#EEF2FF]/70 px-3 py-2 text-[#5B5FC7]">
                  H · 1st Editor (1.0)
                </th>
                <th className="border-r border-slate-200 bg-[#EEF2FF]/70 px-3 py-2 text-[#5B5FC7]">
                  I · Edit Status
                </th>
                <th className="border-r border-slate-200 bg-[#EEF2FF]/70 px-3 py-2 text-[#5B5FC7]">
                  J · 1st Link (QC)
                </th>
                <th className="border-r border-slate-200 bg-amber-50/70 px-3 py-2 text-amber-800">
                  K · 1st Final QC
                </th>
                <th className="border-r border-slate-200 bg-amber-50/70 px-3 py-2 text-amber-800">
                  L · Rev 1 Editor (0.5)
                </th>
                <th className="border-r border-slate-200 bg-amber-50/70 px-3 py-2 text-amber-800">
                  M · Changes Link
                </th>
                <th className="border-r border-slate-200 bg-purple-50/70 px-3 py-2 text-purple-800">
                  P · Rev 2 Editor (0.5)
                </th>
                <th className="border-r border-slate-200 bg-emerald-50/70 px-3 py-2 text-emerald-800">
                  R · Upload
                </th>
                <th className="bg-emerald-50/70 px-3 py-2 text-emerald-800">
                  S · Uploaded By
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {visibleEpisodes.map((ep) => {
                const isSelected = selectedIds.includes(ep.id);
                const isFlagged =
                  ep.edit1Status === "FLAG" || ep.rev1Status === "FLAG";
                return (
                  <tr
                    key={ep.id}
                    className={`transition ${
                      isSelected
                        ? "bg-[#EEF2FF]/60"
                        : isFlagged
                        ? "bg-rose-50/60 hover:bg-rose-50"
                        : "hover:bg-slate-50/80"
                    }`}
                  >
                    <td className="border-r border-slate-200 px-2.5 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(ep.id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="border-r border-slate-200 bg-[#F8F9FA] px-2 py-1.5 text-center font-mono text-[10px] text-slate-400">
                      {ep.sheetRowNumber}
                    </td>
                    {/* A: Editable EP NO */}
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-2 py-1 font-bold text-slate-900 shadow-[1px_0_0_#e2e8f0]">
                      <input
                        defaultValue={ep.epNo}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val && val !== ep.epNo) {
                            updateEpisodeCell(
                              ep.id,
                              { epNo: val },
                              `Updated EP NO to ${val}`,
                              "edit1"
                            );
                          }
                        }}
                        className="w-14 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-slate-900 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      />
                    </td>

                    {/* B: Editable Task Id */}
                    <td className="border-r border-slate-200 px-2 py-1 font-mono text-slate-600">
                      <input
                        defaultValue={ep.taskId}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val && val !== ep.taskId) {
                            updateEpisodeCell(
                              ep.id,
                              { taskId: val },
                              `Updated Task Id to ${val}`,
                              "edit1"
                            );
                          }
                        }}
                        className="w-20 rounded border border-transparent bg-transparent px-1 py-0.5 font-mono text-xs text-slate-700 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      />
                    </td>

                    <td className="border-r border-slate-200 px-3 py-1.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ep.remarks === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : ep.remarks === "FLAGGED"
                            ? "bg-rose-100 text-rose-700"
                            : ep.remarks === "IN_PROGRESS"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {ep.remarks}
                      </span>
                    </td>

                    {/* D-E: Assets (Raw & Script — Editable by BM/Admin) */}
                    <td className="border-r border-slate-200 px-2.5 py-1.5">
                      <div className="flex items-center gap-2 text-[11px]">
                        {ep.rawVideoUrl ? (
                          <a
                            href={ep.rawVideoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-0.5 font-medium text-[#5B5FC7] hover:underline"
                          >
                            Raw <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="text-slate-300">No Raw</span>
                        )}
                        {ep.scriptUrl ? (
                          <a
                            href={ep.scriptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-900 hover:underline"
                          >
                            Script <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="text-slate-300">No Script</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAssetModal(ep);
                            setAssetRawDraft(ep.rawVideoUrl || "");
                            setAssetScriptDraft(ep.scriptUrl || "");
                          }}
                          className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#5B5FC7]"
                          title="Add or edit Raw & Script asset links"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    </td>

                    {/* F: QC Assign (Editors + BMs) */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.qcEditorId || ""}
                        onChange={(e) =>
                          assignEditor(ep.id, "qc", e.target.value || null, false)
                        }
                        className="w-full min-w-[125px] rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      >
                        <option value="">
                          {ep.initialQcBy ? ep.initialQcBy : "— Assign QC —"}
                        </option>
                        {qcTeam.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name} ({member.editorId})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* H: 1st Editor */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.edit1EditorId || ""}
                        onChange={(e) =>
                          handleEditorChange(ep, "edit1", e.target.value)
                        }
                        className="w-full min-w-[130px] rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      >
                        <option value="">— Unassigned —</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.name} ({ed.editorId})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* I: Edit Status (Full BM Flag / Unflag / Status Override) */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.edit1Status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as StageStatus;
                          const isFlag = nextStatus === "FLAG";
                          updateEpisodeCell(
                            ep.id,
                            {
                              edit1Status: nextStatus,
                              edit1LinkColor: isFlag
                                ? "RED"
                                : ep.edit1Status === "FLAG"
                                ? "NONE"
                                : ep.edit1LinkColor,
                              edit1FlagReason: isFlag
                                ? ep.edit1FlagReason || "Flagged by BM"
                                : "",
                              remarks: isFlag
                                ? "FLAGGED"
                                : nextStatus === "UNASSIGNED"
                                ? "UNASSIGNED"
                                : ep.uploadStatus === "YES"
                                ? "COMPLETED"
                                : "IN_PROGRESS",
                            },
                            `BM changed Edit Status -> ${nextStatus}`,
                            "edit1"
                          );
                        }}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold focus:outline-none ${
                          ep.edit1Status === "DONE"
                            ? "bg-emerald-600 text-white"
                            : ep.edit1Status === "FLAG"
                            ? "bg-rose-600 text-white"
                            : ep.edit1Status === "IN_PROGRESS"
                            ? "bg-sky-100 text-sky-700"
                            : ep.edit1Status === "PAUSED"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <option value="UNASSIGNED" className="bg-white text-slate-800">
                          UNASSIGNED
                        </option>
                        <option value="ASSIGNED" className="bg-white text-slate-800">
                          ASSIGNED
                        </option>
                        <option value="IN_PROGRESS" className="bg-white text-slate-800">
                          IN_PROGRESS
                        </option>
                        <option value="PAUSED" className="bg-white text-slate-800">
                          PAUSED
                        </option>
                        <option value="FLAG" className="bg-white text-rose-600">
                          FLAG (Red)
                        </option>
                        <option value="DONE" className="bg-white text-emerald-700">
                          DONE
                        </option>
                      </select>
                    </td>

                    {/* J: 1st Link (Add / Edit / Remove / Review) */}
                    <td
                      className={`border-r border-slate-200 px-2 py-1.5 ${
                        ep.edit1LinkColor === "RED"
                          ? "bg-rose-500 text-white"
                          : ep.edit1LinkColor === "GREEN"
                          ? "bg-emerald-400 text-slate-950"
                          : ""
                      }`}
                    >
                      {ep.edit1Link ? (
                        <div className="flex items-center justify-between gap-1">
                          <a
                            href={ep.edit1Link}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-[105px] truncate font-mono text-[11px] font-semibold underline"
                            title={ep.edit1FlagReason || ep.edit1Link}
                          >
                            {ep.edit1Link.replace("https://", "")}
                          </a>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewModal({ ep, stage: "edit1" });
                                setReviewRemark(ep.qc1Remark || "");
                                setReviewAssignEditorId(ep.rev1EditorId || "");
                              }}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                ep.edit1LinkColor === "NONE"
                                  ? "bg-[#5B5FC7] text-white"
                                  : "bg-black/20 text-current hover:bg-black/30"
                              }`}
                            >
                              Review
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLinkEditModal({ ep, stage: "edit1" });
                                setLinkEditDraft(ep.edit1Link);
                              }}
                              className="rounded p-0.5 opacity-75 hover:bg-black/15 hover:opacity-100"
                              title="Edit link"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateEpisodeCell(
                                  ep.id,
                                  { edit1Link: "", edit1LinkColor: "NONE" },
                                  "Removed 1st Link (Col J)",
                                  "edit1"
                                )
                              }
                              className="rounded p-0.5 opacity-75 hover:bg-black/15 hover:opacity-100"
                              title="Remove link"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setLinkEditModal({ ep, stage: "edit1" });
                            setLinkEditDraft("");
                          }}
                          className="text-[11px] font-medium text-slate-400 hover:text-[#5B5FC7]"
                        >
                          + Add link
                        </button>
                      )}
                    </td>

                    {/* K: 1st Final QC (Editors + BMs dropdown) */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.qc1By || ""}
                        onChange={(e) =>
                          updateEpisodeCell(
                            ep.id,
                            { qc1By: e.target.value },
                            `Updated 1st Final QC to ${e.target.value || "None"}`,
                            "rev1"
                          )
                        }
                        className="w-28 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      >
                        <option value="">— QC By —</option>
                        {qcTeam.map((m) => (
                          <option key={m.id} value={m.name}>
                            {m.name} ({m.role.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* L: Rev 1 Editor */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.rev1EditorId || ""}
                        onChange={(e) =>
                          handleEditorChange(ep, "rev1", e.target.value)
                        }
                        className="w-full min-w-[130px] rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      >
                        <option value="">— None —</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.name} ({ed.editorId})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* M: Changes Link (Add / Edit / Remove) */}
                    <td
                      className={`border-r border-slate-200 px-2 py-1.5 ${
                        ep.rev1LinkColor === "GREEN"
                          ? "bg-emerald-400 text-slate-950"
                          : ep.rev1LinkColor === "RED"
                          ? "bg-rose-500 text-white"
                          : ""
                      }`}
                    >
                      {ep.rev1Link ? (
                        <div className="flex items-center justify-between gap-1">
                          <a
                            href={ep.rev1Link}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-[105px] truncate font-mono text-[11px] font-semibold underline"
                          >
                            {ep.rev1Link.replace("https://", "")}
                          </a>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setLinkEditModal({ ep, stage: "rev1" });
                                setLinkEditDraft(ep.rev1Link);
                              }}
                              className="rounded p-0.5 opacity-75 hover:bg-black/15 hover:opacity-100"
                              title="Edit Changes Link"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateEpisodeCell(
                                  ep.id,
                                  { rev1Link: "", rev1LinkColor: "NONE" },
                                  "Removed Changes Link (Col M)",
                                  "rev1"
                                )
                              }
                              className="rounded p-0.5 opacity-75 hover:bg-black/15 hover:opacity-100"
                              title="Remove link"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setLinkEditModal({ ep, stage: "rev1" });
                            setLinkEditDraft("");
                          }}
                          className="text-[11px] font-medium text-slate-400 hover:text-[#5B5FC7]"
                        >
                          {ep.rev1Status !== "NONE" ? ep.rev1Status : "+ Add link"}
                        </button>
                      )}
                    </td>

                    {/* P: Rev 2 Editor */}
                    <td className="border-r border-slate-200 px-2 py-1">
                      <select
                        value={ep.rev2EditorId || ""}
                        onChange={(e) =>
                          handleEditorChange(ep, "rev2", e.target.value)
                        }
                        className="w-full min-w-[120px] rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                      >
                        <option value="">— None —</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.name} ({ed.editorId})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* R: Upload Status */}
                    <td className="border-r border-slate-200 px-3 py-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateEpisodeCell(
                            ep.id,
                            {
                              uploadStatus:
                                ep.uploadStatus === "YES" ? "PENDING" : "YES",
                              remarks:
                                ep.uploadStatus === "YES"
                                  ? "IN_PROGRESS"
                                  : "COMPLETED",
                            },
                            `Set Upload Status = ${
                              ep.uploadStatus === "YES" ? "PENDING" : "YES"
                            }`,
                            "upload"
                          )
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          ep.uploadStatus === "YES"
                            ? "bg-emerald-600 text-white"
                            : "border border-slate-300 bg-white text-slate-500 hover:border-emerald-500"
                        }`}
                      >
                        {ep.uploadStatus}
                      </button>
                    </td>

                    {/* S: Uploaded By */}
                    <td className="px-2 py-1">
                      <select
                        value={ep.uploadedById || ""}
                        onChange={(e) =>
                          updateEpisodeCell(
                            ep.id,
                            { uploadedById: e.target.value || null },
                            "Updated Uploaded By",
                            "upload"
                          )
                        }
                        className="w-28 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 hover:border-slate-300 focus:bg-white focus:outline-none"
                      >
                        <option value="">—</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {ed.name}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Authentic Google Sheets Bottom Show Tabs Bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-200 bg-[#F8F9FA] px-3 py-2">
        <button
          type="button"
          onClick={() => setNewShowModalOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5B5FC7] hover:text-[#5B5FC7]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Show
        </button>

        <div className="mx-1 h-4 w-px bg-slate-300" />

        {authorizedShows.map((show) => {
          const active = show.id === activeShowId;
          const showEps = episodes.filter((e) => e.showId === show.id);
          const count = showEps.length;
          const uploadedCount = showEps.filter((e) => e.uploadStatus === "YES").length;
          const pct = count > 0 ? Math.round((uploadedCount / count) * 100) : 0;
          const barColor =
            pct === 0
              ? "bg-slate-300"
              : pct === 100
              ? "bg-emerald-500"
              : "bg-amber-400";

          return (
            <button
              key={show.id}
              type="button"
              onClick={() => {
                setActiveShowId(show.id);
                setSelectedIds([]);
              }}
              title={`${show.tabName}: ${uploadedCount}/${count} uploaded (${pct}%)`}
              className={`relative flex shrink-0 flex-col overflow-hidden rounded-lg px-3 pb-2 pt-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-white text-[#5B5FC7] shadow-xs ring-1 ring-slate-200"
                  : "text-slate-600 hover:bg-slate-200/60"
              }`}
            >
              <div className="flex items-center gap-2">
                <span>{show.tabName}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                  {uploadedCount}/{count}
                </span>
              </div>
              {/* Show Progress Bar at bottom of tab (Gray -> Yellow -> Green) */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-200/90">
                <div
                  className={`h-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.max(pct, pct === 0 ? 100 : pct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Modal 1: Bulk Paste */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Bulk Paste Rows from Google Sheets / Excel
              </h3>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Paste tab- or comma-separated rows:{" "}
              <code className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[#5B5FC7]">
                EP NO, Task Id, Raw URL, Script URL, Editor Name/ID
              </code>
            </p>
            <textarea
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"221\t115801\thttps://drive.google.com/raw/221\thttps://docs.google.com/script/221\tPankaj"}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 font-mono text-xs text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkPasteSubmit}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Import & Sync Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Bulk Generate */}
      {genModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleBulkGenerate}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Bulk Generate Episode Rows
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Create sequential episodes in one click instead of adding one by one.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Start EP NO
                </label>
                <input
                  type="number"
                  value={genStartEp}
                  onChange={(e) => setGenStartEp(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={genCount}
                  onChange={(e) => setGenCount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Start Task Id
                </label>
                <input
                  type="number"
                  value={genStartTask}
                  onChange={(e) => setGenStartTask(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                  required
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGenModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Generate Rows
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: New Show Tab */}
      {newShowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateShow}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Add New Show Tab
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Show / Tab Name
                </label>
                <input
                  value={newShowName}
                  onChange={(e) => setNewShowName(e.target.value)}
                  placeholder="e.g. Infinity Stars (506 - 520)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Target Episodes
                </label>
                <input
                  type="number"
                  value={newShowTarget}
                  onChange={(e) => setNewShowTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewShowModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Create Tab
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 4: Bandwidth & Mid-Work Guard */}
      {pendingOverride && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {pendingOverride.inProgressWarning
                    ? "Active Work Reallocation Warning"
                    : "Daily Target Soft Cap Exceeded"}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {pendingOverride.inProgressWarning && (
                    <span className="mb-1 block font-medium text-amber-700">
                      EP {pendingOverride.epNo} is currently IN PROGRESS with
                      another editor.
                    </span>
                  )}
                  Assigning to <strong>{pendingOverride.targetName}</strong> sets
                  their daily output to{" "}
                  <span className="font-mono font-bold text-rose-600">
                    {pendingOverride.projectedLoad.toFixed(1)} /{" "}
                    {pendingOverride.capacity.toFixed(1)}
                  </span>
                  .
                </p>
              </div>
            </div>

            {pendingOverride.suggestions.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-100 bg-[#F8F9FC] p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Available Editors with Open Bandwidth
                </p>
                <div className="space-y-1.5">
                  {pendingOverride.suggestions.map((s) => (
                    <div
                      key={s.editor.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <span>
                        <strong className="text-slate-900">{s.editor.name}</strong>{" "}
                        <span className="font-mono text-[10px] text-slate-400">
                          ({s.editor.editorId})
                        </span>{" "}
                        <span className="font-semibold text-emerald-600">
                          • {s.remainingLoad.toFixed(1)} free
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          assignEditor(
                            pendingOverride.episodeId,
                            pendingOverride.stage,
                            s.editor.id,
                            false
                          );
                          setPendingOverride(null);
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Assign
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingOverride(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  assignEditor(
                    pendingOverride.episodeId,
                    pendingOverride.stage,
                    pendingOverride.targetEditorId,
                    true
                  );
                  setPendingOverride(null);
                }}
                className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Override & Assign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: BM Video Review */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                BM Review — EP {reviewModal.ep.epNo} ({reviewModal.stage.toUpperCase()})
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Approve as{" "}
              <span className="font-bold text-emerald-600">GREEN</span> or mark{" "}
              <span className="font-bold text-rose-600">RED</span> with remarks
              and assign a revision editor.
            </p>
            <a
              href={
                reviewModal.stage === "edit1"
                  ? reviewModal.ep.edit1Link
                  : reviewModal.ep.rev1Link
              }
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 font-mono text-xs font-medium text-[#5B5FC7] hover:underline"
            >
              {reviewModal.stage === "edit1"
                ? reviewModal.ep.edit1Link
                : reviewModal.ep.rev1Link}
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  QC Remarks (if marking RED)
                </label>
                <textarea
                  rows={2}
                  value={reviewRemark}
                  onChange={(e) => setReviewRemark(e.target.value)}
                  placeholder="e.g., Fix pacing at 02:10, adjust audio mix..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-2.5 text-slate-900 focus:border-rose-400 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Assign Revision Editor (0.5 slot)
                </label>
                <select
                  value={reviewAssignEditorId}
                  onChange={(e) => setReviewAssignEditorId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                >
                  <option value="">— Select Editor —</option>
                  {bandwidths.map((b) => (
                    <option key={b.editor.id} value={b.editor.id}>
                      {b.editor.name} ({b.editor.editorId}) •{" "}
                      {b.totalDailyLoad.toFixed(1)}/{b.capacity.toFixed(1)} [
                      {b.editor.presenceStatus}]
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  bmReviewVideo(reviewModal.ep.id, reviewModal.stage, "APPROVE");
                  setReviewModal(null);
                }}
                className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Approve (Green)
              </button>
              <button
                type="button"
                onClick={() => {
                  bmReviewVideo(
                    reviewModal.ep.id,
                    reviewModal.stage,
                    "REMARK",
                    reviewRemark,
                    reviewAssignEditorId || null
                  );
                  setReviewModal(null);
                }}
                className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Mark Red & Assign
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal 6: Edit Raw & Script Asset Links (Cols D-E) */}
      {assetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateEpisodeCell(
                assetModal.id,
                {
                  rawVideoUrl: assetRawDraft.trim(),
                  scriptUrl: assetScriptDraft.trim(),
                },
                `Updated Raw & Script asset links for EP ${assetModal.epNo}`,
                "edit1"
              );
              setAssetModal(null);
            }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Asset Links — EP {assetModal.epNo}
              </h3>
              <button
                type="button"
                onClick={() => setAssetModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Raw Video URL (Col D)
                </label>
                <input
                  value={assetRawDraft}
                  onChange={(e) => setAssetRawDraft(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Script URL (Col E)
                </label>
                <input
                  value={assetScriptDraft}
                  onChange={(e) => setAssetScriptDraft(e.target.value)}
                  placeholder="https://docs.google.com/..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssetModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Save Asset Links
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 7: Add / Edit Submitted Link (Col J or Col M) */}
      {linkEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = linkEditDraft.trim();
              if (linkEditModal.stage === "edit1") {
                updateEpisodeCell(
                  linkEditModal.ep.id,
                  {
                    edit1Link: clean,
                    edit1LinkColor: clean ? linkEditModal.ep.edit1LinkColor : "NONE",
                  },
                  clean ? "Updated 1st Link (Col J)" : "Cleared 1st Link (Col J)",
                  "edit1"
                );
              } else {
                updateEpisodeCell(
                  linkEditModal.ep.id,
                  {
                    rev1Link: clean,
                    rev1LinkColor: clean ? linkEditModal.ep.rev1LinkColor : "NONE",
                  },
                  clean ? "Updated Changes Link (Col M)" : "Cleared Changes Link (Col M)",
                  "rev1"
                );
              }
              setLinkEditModal(null);
            }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {linkEditModal.stage === "edit1" ? "1st Link (Col J)" : "Changes Link (Col M)"} — EP{" "}
                {linkEditModal.ep.epNo}
              </h3>
              <button
                type="button"
                onClick={() => setLinkEditModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 text-xs">
              <label className="mb-1 block font-medium text-slate-600">
                Video Link URL (leave empty to remove)
              </label>
              <input
                value={linkEditDraft}
                onChange={(e) => setLinkEditDraft(e.target.value)}
                placeholder="https://f.io/..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                autoFocus
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkEditModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Save Link
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
