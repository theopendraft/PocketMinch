"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell, getPresenceDot } from "@/components/AppShell";
import { EpisodeDrawer } from "@/components/EpisodeDrawer";
import { sanitizeExternalUrl } from "@/lib/safeUrl";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  checkAllocationWarning,
  WEIGHT_EDIT1,
  WEIGHT_REVISION,
} from "@/lib/bandwidth";
import {
  AutoAssignProposal,
  getAgingBadge,
  planSmartAutoAssign,
} from "@/lib/tat";
import { EditorBandwidth, EpisodeTask, ShowPriority, StageStatus } from "@/types/apex";
import {
  AlertTriangle,
  Archive,
  Check,
  ChevronDown,
  ClipboardPaste,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  EyeOff,
  Gauge,
  Layers,
  Link2,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from "lucide-react";

function InlineLinkCell({
  value,
  placeholder,
  textClass = "text-[#5B5FC7]",
  onSave,
}: {
  value: string;
  placeholder: string;
  textClass?: string;
  onSave: (nextVal: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onSave(trimmed);
    }
  };

  if (editing) {
    return (
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        placeholder={placeholder}
        className="w-full min-w-[130px] rounded border border-[#5B5FC7] bg-white px-2 py-1 font-mono text-[11px] text-slate-900 shadow-xs focus:outline-none"
        autoFocus
      />
    );
  }

  return (
    <div
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title={value ? `${value} (Click cell to edit or clear)` : "Click to paste URL"}
      className="group flex min-h-[26px] w-full cursor-text items-center justify-between gap-1 rounded px-1.5 py-0.5 hover:bg-black/5"
    >
      {value ? (
        <>
          <span
            className={`max-w-[115px] truncate font-mono text-[11px] font-medium ${textClass}`}
          >
            {value.replace(/^https?:\/\//, "")}
          </span>
          {sanitizeExternalUrl(value) && (
            <a
              href={sanitizeExternalUrl(value)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 rounded p-0.5 opacity-60 hover:bg-black/10 hover:opacity-100"
              title="Open link in new tab"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </>
      ) : (
        <span className="text-[11px] text-slate-300 group-hover:text-slate-400">
          {placeholder}
        </span>
      )}
    </div>
  );
}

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
    brands,
    workbooks,
    comments,
    episodes,
    users,
    bandwidths,
    addBrand,
    addShowTab,
    updateShowPriority,
    renameShowTab,
    duplicateShowTab,
    deleteShowTab,
    reorderShowTabs,
    bulkAddEpisodes,
    assignEditor,
    bulkAssignEditor,
    bmReviewVideo,
    updateEpisodeCell,
    connectGoogleSheet,
    syncWorkbook,
    toggleArchiveWorkbook,
    syncFromGoogleSheet,
  } = useApexStore();

  const [activeBrand, setActiveBrandState] = useState<string>(() => {
    if (typeof window === "undefined") return "ALL";
    try {
      return localStorage.getItem("pocketminch_active_brand") || "ALL";
    } catch {
      return "ALL";
    }
  });
  const [activeShowId, setActiveShowIdState] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem("pocketminch_active_show") || "";
    } catch {
      return "";
    }
  });

  const setActiveBrand = (val: string) => {
    setActiveBrandState(val);
    try {
      localStorage.setItem("pocketminch_active_brand", val);
    } catch {
      // Ignore storage errors
    }
  };

  const setActiveShowId = (val: string) => {
    setActiveShowIdState(val);
    try {
      localStorage.setItem("pocketminch_active_show", val);
    } catch {
      // Ignore storage errors
    }
  };

  // Tab context menu (Rename / Duplicate / Hide / Delete) & Drag-and-Drop reorder
  const [tabContextMenu, setTabContextMenu] = useState<{
    showId: string;
    x: number;
    y: number;
  } | null>(null);
  const [renamingTab, setRenamingTab] = useState<{
    showId: string;
    name: string;
  } | null>(null);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [mobileSheetView, setMobileSheetView] = useState<"CARDS" | "TABLE">(
    "CARDS"
  );
  const [mobileCardLimit, setMobileCardLimit] = useState<number>(15);
  const [drawerEpisodeId, setDrawerEpisodeId] = useState<string | null>(null);
  const [autoAssignProposals, setAutoAssignProposals] = useState<
    AutoAssignProposal[] | null
  >(null);
  const [copiedDelivery, setCopiedDelivery] = useState(false);
  const [newBrandModalOpen, setNewBrandModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [pullingSheet, setPullingSheet] = useState(false);
  const [pullStatusMsg, setPullStatusMsg] = useState("");
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectSheetUrl, setConnectSheetUrl] = useState("");
  const [connectingSheet, setConnectingSheet] = useState(false);
  const [connectFeedback, setConnectFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [shareEmail, setShareEmail] = useState(
    "pocketminch-sync@pocketminch-517316.iam.gserviceaccount.com"
  );
  const [sheetsApiConfigured, setSheetsApiConfigured] = useState<boolean | null>(
    null
  );
  const [copiedShareEmail, setCopiedShareEmail] = useState(false);
  const [tabMenuOpen, setTabMenuOpen] = useState(false);
  const [hiddenShowIds, setHiddenShowIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("pocketminch_hidden_shows");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleShowVisibility = (showId: string) => {
    setHiddenShowIds((prev) => {
      const next = prev.includes(showId)
        ? prev.filter((id) => id !== showId)
        : [...prev, showId];
      try {
        localStorage.setItem("pocketminch_hidden_shows", JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const formatMemberOption = (u: {
    name: string;
    editorId: string;
    seniority?: "Senior" | "Junior";
  }) =>
    u.seniority === "Junior"
      ? `${u.name} · Jr (${u.editorId})`
      : `${u.name} (${u.editorId})`;

  const handleExportActiveCsv = () => {
    const activeShow = authorizedShows.find((s) => s.id === activeShowId);
    const rows = episodes.filter((e) => e.showId === activeShowId);
    const getName = (id: string | null) =>
      users.find((u) => u.id === id)?.name || "";
    const headers = [
      "EP NO",
      "Task Id",
      "Remarks",
      "Raw video",
      "Script",
      "QC By",
      "1st Editor",
      "Edit status",
      "1st Links",
      "1st Final QC",
      "Rev1 Editor",
      "Changes link",
      "Rev2 Editor",
      "Upload status",
      "Uploaded by",
    ];
    const csvRows = rows.map((e) => [
      e.epNo,
      e.taskId,
      e.remarks,
      e.rawVideoUrl,
      e.scriptUrl,
      getName(e.qcEditorId || null) || e.initialQcBy,
      getName(e.edit1EditorId),
      e.edit1Status,
      e.edit1Link,
      e.qc1By,
      getName(e.rev1EditorId),
      e.rev1Link,
      getName(e.rev2EditorId),
      e.uploadStatus,
      getName(e.uploadedById),
    ]);
    const csv = [headers, ...csvRows]
      .map((r) => r.map((c) => `"${String(c || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeShow?.tabName || "PocketMinch_Sheet"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenConnectModal = () => {
    setConnectFeedback(null);
    setConnectModalOpen(true);
    fetch("/api/sheets/connect")
      .then((r) => r.json())
      .then((d) => {
        if (d.shareEmail) setShareEmail(d.shareEmail);
        setSheetsApiConfigured(Boolean(d.configured));
      })
      .catch(() => {});
  };

  const handleConnectSheetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectSheetUrl.trim()) return;
    setConnectingSheet(true);
    setConnectFeedback(null);
    const res = await connectGoogleSheet(connectSheetUrl);
    setConnectingSheet(false);
    setConnectFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setConnectSheetUrl("");
      if (res.workbookTitle) {
        setActiveBrand(res.workbookTitle);
      }
    }
  };

  const handlePullFromGoogleSheet = async () => {
    setPullingSheet(true);
    setPullStatusMsg("");
    // If active show belongs to a Google Sheets API workbook, sync it directly via API v4!
    const activeShow = authorizedShows.find((s) => s.id === activeShowId);
    const matchedWb = activeShow?.workbookId
      ? workbooks.find((w) => w.id === activeShow.workbookId)
      : workbooks.find((w) => !w.archived);
    if (matchedWb) {
      const res = await syncWorkbook(matchedWb.id);
      setPullStatusMsg(res.message);
      setPullingSheet(false);
      setTimeout(() => setPullStatusMsg(""), 6000);
      return;
    }
    const res = await syncFromGoogleSheet();
    setPullStatusMsg(res.message);
    if (res.ok) {
      setActiveBrand("ALL");
      setActiveShowId("");
    }
    setPullingSheet(false);
    setTimeout(() => setPullStatusMsg(""), 6000);
  };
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
  const [newShowPriority, setNewShowPriority] = useState<ShowPriority>("HIGH");
  const [newShowStartEp, setNewShowStartEp] = useState("1");
  const [newShowCsvText, setNewShowCsvText] = useState("");
  const [autoAssignScope, setAutoAssignScope] = useState<"ACTIVE" | "ALL_PRIORITY">(
    "ALL_PRIORITY"
  );
  const [pendingOverride, setPendingOverride] = useState<PendingOverride | null>(
    null
  );
  const [reviewModal, setReviewModal] = useState<{
    ep: EpisodeTask;
    stage: "edit1" | "rev1";
  } | null>(null);
  const [reviewRemark, setReviewRemark] = useState("");
  const [reviewAssignEditorId, setReviewAssignEditorId] = useState("");

  const archivedTitles = useMemo(
    () => new Set(workbooks.filter((w) => w.archived).map((w) => w.title)),
    [workbooks]
  );

  const activeBrands = useMemo(
    () => brands.filter((b) => !archivedTitles.has(b)),
    [brands, archivedTitles]
  );

  const brandShows = useMemo(
    () =>
      activeBrand === "ALL"
        ? authorizedShows.filter((s) => !archivedTitles.has(s.brandName))
        : authorizedShows.filter((s) => s.brandName === activeBrand),
    [authorizedShows, activeBrand, archivedTitles]
  );

  const visibleTabShows = useMemo(
    () => brandShows.filter((s) => !hiddenShowIds.includes(s.id)),
    [brandShows, hiddenShowIds]
  );

  useEffect(() => {
    if (brandShows.length === 0) {
      if (activeShowId !== "") setActiveShowId("");
      return;
    }
    if (!brandShows.some((s) => s.id === activeShowId)) {
      setActiveShowId(brandShows[0].id);
    }
  }, [brandShows, activeShowId]);

  const computeAutoAssign = (scope: "ACTIVE" | "ALL_PRIORITY") => {
    const authIds = new Set(authorizedShows.map((s) => s.id));
    const unassigned = episodes.filter((e) => {
      if (e.edit1EditorId) return false;
      return scope === "ACTIVE"
        ? e.showId === activeShowId
        : authIds.has(e.showId);
    });
    return planSmartAutoAssign(unassigned, bandwidths, authorizedShows);
  };

  const handleOpenAutoAssign = () => {
    setAutoAssignProposals(computeAutoAssign(autoAssignScope));
  };

  const handleConfirmAutoAssign = () => {
    if (!autoAssignProposals) return;
    for (const p of autoAssignProposals) {
      assignEditor(p.episodeId, "edit1", p.editorId, false);
    }
    setAutoAssignProposals(null);
  };

  const handleCopyDeliveryLinks = () => {
    const activeShow = authorizedShows.find((s) => s.id === activeShowId);
    const uploadedEps = episodes.filter(
      (e) => e.showId === activeShowId && e.uploadStatus === "YES"
    );
    const lines = uploadedEps.map((e) => {
      const finalLink = e.rev2Link || e.rev1Link || e.edit1Link || "Uploaded";
      return `EP ${e.epNo} (Task #${e.taskId}) - ${finalLink}`;
    });
    const text = `${activeShow?.tabName || "Show"} - Final Uploaded Links (${uploadedEps.length}):\n${
      lines.length > 0 ? lines.join("\n") : "No uploaded episodes yet."
    }`;
    navigator.clipboard?.writeText(text);
    setCopiedDelivery(true);
    setTimeout(() => setCopiedDelivery(false), 2500);
  };

  // All active Editors + editing Admins (Sahel, Dibakar, Pankaj)
  const editors = useMemo(
    () =>
      users.filter(
        (u) => u.active && (u.role === "editor" || (u.role === "admin" && u.dailyCapacity > 0))
      ),
    [users]
  );

  // QC pool includes Editors, BMs, and Admins
  const qcTeam = useMemo(
    () => users.filter((u) => u.active),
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

  const parseRowsFromText = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Array<{
      epNo: string;
      taskId: string;
      rawVideoUrl?: string;
      scriptUrl?: string;
      edit1EditorTag?: string;
    }> = [];
    for (const line of lines) {
      const cols = line.includes("\t")
        ? line.split("\t").map((c) => c.trim().replace(/^"|"$/g, ""))
        : line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (!cols[0] || cols[0].toLowerCase().includes("ep no")) continue;
      parsed.push({
        epNo: cols[0],
        taskId: cols[1] || String(115800 + parsed.length),
        rawVideoUrl: cols[2] || undefined,
        scriptUrl: cols[3] || undefined,
        edit1EditorTag: cols[4] || undefined,
      });
    }
    return parsed;
  };

  const handleCreateShow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowName.trim()) return;
    const count = Math.max(1, parseInt(newShowTarget, 10) || 20);
    const created = addShowTab(
      newShowName.trim(),
      activeBrand === "ALL"
        ? brands[0] || "Pocket - Apex Internal 2"
        : activeBrand,
      count,
      newShowPriority
    );
    if (created) {
      setActiveShowId(created.id);
      const csvRows = newShowCsvText.trim()
        ? parseRowsFromText(newShowCsvText)
        : [];
      if (csvRows.length > 0) {
        bulkAddEpisodes(created.id, csvRows);
      } else {
        const start = parseInt(newShowStartEp, 10) || 1;
        const baseTask = 120000 + Math.floor(Math.random() * 9000);
        const generated = Array.from(
          { length: Math.min(count, 100) },
          (_, i) => ({
            epNo: String(start + i),
            taskId: String(baseTask + i),
          })
        );
        bulkAddEpisodes(created.id, generated);
      }
    }
    setNewShowName("");
    setNewShowCsvText("");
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
        <div className="flex flex-wrap items-center gap-2">
          {/* Multi-Workbook / Brand Switcher */}
          <select
            value={activeBrand}
            onChange={(e) => {
              if (e.target.value === "__CONNECT__") {
                handleOpenConnectModal();
                return;
              }
              if (e.target.value === "__NEW__") {
                setNewBrandModalOpen(true);
                return;
              }
              setActiveBrand(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#5B5FC7] focus:outline-none"
          >
            <option value="ALL">
              All Active Workbooks ({activeBrands.length})
            </option>
            {activeBrands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
            <option value="__CONNECT__">+ Connect Google Sheet URL...</option>
            <option value="__NEW__">+ Add Blank Brand...</option>
          </select>

          <button
            type="button"
            onClick={handleOpenConnectModal}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
            title="Connect any new Google Sheet in 2 clicks - zero Apps Script needed"
          >
            <Link2 className="h-3.5 w-3.5" />
            Connect Google Sheet
          </button>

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
            Bandwidth
          </button>
        </div>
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
                {b.editor.seniority === "Junior" && (
                  <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold text-amber-800">
                    Jr
                  </span>
                )}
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

        <div className="flex flex-wrap items-center gap-2">
          {/* Active Show Priority Pill */}
          {(() => {
            const activeShow = authorizedShows.find((s) => s.id === activeShowId);
            if (!activeShow) return null;
            const prio: ShowPriority = activeShow.priority || "MEDIUM";
            return (
              <select
                value={prio}
                onChange={(e) =>
                  updateShowPriority(activeShow.id, e.target.value as ShowPriority)
                }
                title="Set Show Priority for Smart Auto-Assign"
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold focus:outline-none ${
                  prio === "HIGH"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : prio === "LOW"
                    ? "border-slate-200 bg-slate-50 text-slate-600"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                <option value="HIGH">Priority: High</option>
                <option value="MEDIUM">Priority: Medium</option>
                <option value="LOW">Priority: Low</option>
              </select>
            );
          })()}

          <button
            type="button"
            onClick={() => setNewShowModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#5B5FC7] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#4B4FB5]"
            title="Create a new Show + Episodes or upload CSV in 2 clicks"
          >
            <Plus className="h-3.5 w-3.5" />
            New Show
          </button>

          <button
            type="button"
            onClick={handleOpenAutoAssign}
            className="flex items-center gap-1.5 rounded-xl border border-[#5B5FC7]/30 bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#5B5FC7] hover:bg-[#E0E7FF]"
            title="Distribute unassigned rows by Show Priority across Available editors"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Smart Assign
          </button>

          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Paste from Google Sheets / Excel or upload a CSV file"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-600" />
            Import / Paste
          </button>

          <button
            type="button"
            onClick={() => setGenModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#5B5FC7]" />
            + Episodes
          </button>

          <button
            type="button"
            onClick={handleExportActiveCsv}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Download active show tab as CSV for Excel / Google Sheets"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handleCopyDeliveryLinks}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Copy all final uploaded episode links for client delivery"
          >
            {copiedDelivery ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                Delivery
              </>
            )}
          </button>

          {/* Mobile Cards | Sheet View Switcher */}
          <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] font-semibold md:hidden">
            <button
              type="button"
              onClick={() => setMobileSheetView("CARDS")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                mobileSheetView === "CARDS"
                  ? "bg-white text-[#0071E3] shadow-xs"
                  : "text-[#52525B]"
              }`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setMobileSheetView("TABLE")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                mobileSheetView === "TABLE"
                  ? "bg-white text-[#0071E3] shadow-xs"
                  : "text-[#52525B]"
              }`}
            >
              Sheet
            </button>
          </div>

          <button
            type="button"
            onClick={handlePullFromGoogleSheet}
            disabled={pullingSheet}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            title="Optional: Safely merge new rows from linked Google Sheet"
          >
            <RefreshCw
              className={`h-3 w-3 ${pullingSheet ? "animate-spin" : ""}`}
            />
            {pullingSheet ? "Syncing..." : "Merge"}
          </button>
          {pullStatusMsg && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
              {pullStatusMsg}
            </span>
          )}
        </div>
      </div>

      {/* Authentic Light Google Sheets Canvas */}
      <div className="flex-1 overflow-auto bg-white">
        {brandShows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-12 text-center">
            <Layers className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No show tabs in this workbook yet.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Click below to create your first Show tab - PocketMinch will stamp the 19-column template onto both this app and your attached Google Sheet.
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
          <>
            {/* Mobile Thumb-Friendly Episode Cards (< md when Cards mode active) */}
            {mobileSheetView === "CARDS" && (
              <div className="space-y-3 bg-[#F8FAFC] p-3 md:hidden">
                {visibleEpisodes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-xs text-[#9CA3AF]">
                    No episodes match this filter yet.
                  </div>
                ) : (
                  <>
                    {visibleEpisodes.slice(0, mobileCardLimit).map((ep) => {
                      const rawSafe = sanitizeExternalUrl(ep.rawVideoUrl);
                      const scriptSafe = sanitizeExternalUrl(ep.scriptUrl);
                      const link1Safe = sanitizeExternalUrl(ep.edit1Link);
                      return (
                        <div
                          key={ep.id}
                          className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-[#111827] tabular-nums">
                                EP {ep.epNo}
                              </span>
                              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                                #{ep.taskId}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDrawerEpisodeId(ep.id)}
                                className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#F1F5F9] hover:text-[#111827]"
                                title="Comments"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                              <select
                                value={ep.edit1Status}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as StageStatus;
                                  const isFlag = nextStatus === "FLAG";
                                  updateEpisodeCell(
                                    ep.id,
                                    {
                                      edit1Status: nextStatus,
                                      edit1LinkColor: isFlag ? "RED" : ep.edit1LinkColor,
                                      remarks: isFlag
                                        ? "FLAGGED"
                                        : nextStatus === "UNASSIGNED"
                                        ? "UNASSIGNED"
                                        : ep.uploadStatus === "YES"
                                        ? "COMPLETED"
                                        : "IN_PROGRESS",
                                    },
                                    `Changed Edit Status -> ${nextStatus}`,
                                    "edit1"
                                  );
                                }}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold focus:outline-none ${
                                  ep.edit1Status === "DONE"
                                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                                    : ep.edit1Status === "FLAG"
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                                    : ep.edit1Status === "IN_PROGRESS"
                                    ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80"
                                    : ep.edit1Status === "PAUSED"
                                    ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <option value="UNASSIGNED">UNASSIGNED</option>
                                <option value="ASSIGNED">ASSIGNED</option>
                                <option value="IN_PROGRESS">IN PROGRESS</option>
                                <option value="PAUSED">PAUSED</option>
                                <option value="FLAG">FLAG</option>
                                <option value="DONE">DONE</option>
                              </select>
                            </div>
                          </div>

                          {/* Editor & QC Selectors */}
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1 block text-[10px] font-medium text-[#9CA3AF]">
                                1st Editor (0.5)
                              </label>
                              <select
                                value={ep.edit1EditorId || ""}
                                onChange={(e) =>
                                  handleEditorChange(ep, "edit1", e.target.value)
                                }
                                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[12px] font-medium text-[#111827]"
                              >
                                <option value="">- Unassigned -</option>
                                {editors.map((ed) => (
                                  <option key={ed.id} value={ed.id}>
                                    {formatMemberOption(ed)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-medium text-[#9CA3AF]">
                                QC Assign (0.5)
                              </label>
                              <select
                                value={ep.qcEditorId || ""}
                                onChange={(e) =>
                                  assignEditor(ep.id, "qc", e.target.value || null)
                                }
                                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[12px] font-medium text-[#111827]"
                              >
                                <option value="">- QC -</option>
                                {qcTeam.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {formatMemberOption(m)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Quick Links & 1-Tap Review */}
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-2.5">
                            {rawSafe && (
                              <a
                                href={rawSafe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#0071E3]"
                              >
                                Raw <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {scriptSafe && (
                              <a
                                href={scriptSafe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#52525B]"
                              >
                                Script <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {link1Safe && (
                              <a
                                href={link1Safe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                                  ep.edit1LinkColor === "GREEN"
                                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                                    : ep.edit1LinkColor === "RED"
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                                    : "bg-[#EEF2FF] text-[#4338CA]"
                                }`}
                              >
                                1st Link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {ep.edit1Link && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewModal({ ep, stage: "edit1" });
                                  setReviewRemark(ep.qc1Remark || "");
                                  setReviewAssignEditorId(ep.rev1EditorId || "");
                                }}
                                className="ml-auto rounded-lg bg-[#0071E3] px-3 py-1 text-[11px] font-semibold text-white"
                              >
                                Review
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {visibleEpisodes.length > mobileCardLimit && (
                      <button
                        type="button"
                        onClick={() => setMobileCardLimit((n) => n + 15)}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 text-xs font-semibold text-[#111827]"
                      >
                        Show 15 more ({visibleEpisodes.length - mobileCardLimit} left)
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <table
              className={`${
                mobileSheetView === "CARDS" ? "hidden md:table" : "table"
              } w-full min-w-[1520px] border-collapse text-left text-xs`}
            >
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
                <th className="border-r border-slate-200 px-3 py-2">D · Raw Video</th>
                <th className="border-r border-slate-200 px-3 py-2">E · Script</th>
                <th className="border-r border-slate-200 bg-sky-50/70 px-3 py-2 text-sky-700">
                  F · QC Assign (0.5)
                </th>
                <th className="border-r border-slate-200 bg-[#EEF2FF]/70 px-3 py-2 text-[#5B5FC7]">
                  H · 1st Editor (0.5)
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
                    {/* A: Editable EP NO + QC Thread Drawer Trigger */}
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-2 py-1 font-bold text-slate-900 shadow-[1px_0_0_#e2e8f0]">
                      <div className="flex items-center gap-1">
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
                          className="w-12 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-bold text-slate-900 hover:border-slate-300 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setDrawerEpisodeId(ep.id)}
                          className="relative rounded p-1 text-slate-400 hover:bg-[#EEF2FF] hover:text-[#5B5FC7]"
                          title="Open Episode QC Thread & Stage History"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {comments.filter((c) => c.episodeId === ep.id).length >
                            0 && (
                            <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#5B5FC7] px-0.5 text-[8px] font-bold text-white">
                              {
                                comments.filter((c) => c.episodeId === ep.id)
                                  .length
                              }
                            </span>
                          )}
                        </button>
                      </div>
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
                      <div className="flex flex-wrap items-center gap-1">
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
                        {(() => {
                          const aging = getAgingBadge(ep);
                          if (!aging) return null;
                          return (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                aging.severity === "red"
                                  ? "bg-rose-50 text-rose-600 ring-1 ring-rose-200"
                                  : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                              }`}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {aging.label}
                            </span>
                          );
                        })()}
                      </div>
                    </td>

                    {/* D: Raw Video (Click-to-edit inline) */}
                    <td className="border-r border-slate-200 px-1.5 py-1">
                      <InlineLinkCell
                        value={ep.rawVideoUrl}
                        placeholder="Paste raw URL..."
                        onSave={(val) =>
                          updateEpisodeCell(
                            ep.id,
                            { rawVideoUrl: val },
                            val ? "Updated Raw Video URL" : "Cleared Raw Video URL",
                            "edit1"
                          )
                        }
                      />
                    </td>

                    {/* E: Script (Click-to-edit inline) */}
                    <td className="border-r border-slate-200 px-1.5 py-1">
                      <InlineLinkCell
                        value={ep.scriptUrl}
                        placeholder="Paste script URL..."
                        textClass="text-slate-600"
                        onSave={(val) =>
                          updateEpisodeCell(
                            ep.id,
                            { scriptUrl: val },
                            val ? "Updated Script URL" : "Cleared Script URL",
                            "edit1"
                          )
                        }
                      />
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
                          {ep.initialQcBy ? ep.initialQcBy : "- Assign QC -"}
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
                        <option value="">- Unassigned -</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {formatMemberOption(ed)}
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
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold focus:outline-none ${
                          ep.edit1Status === "DONE"
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                            : ep.edit1Status === "FLAG"
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                            : ep.edit1Status === "IN_PROGRESS"
                            ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80"
                            : ep.edit1Status === "PAUSED"
                            ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80"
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

                    {/* J: 1st Link (Click-to-edit inline + Review) */}
                    <td
                      className={`border-r border-slate-200 px-1.5 py-1 ${
                        ep.edit1LinkColor === "RED"
                          ? "bg-rose-500 text-white"
                          : ep.edit1LinkColor === "GREEN"
                          ? "bg-emerald-400 text-slate-950"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <div className="min-w-0 flex-1">
                          <InlineLinkCell
                            value={ep.edit1Link}
                            placeholder="Paste 1st link..."
                            textClass={
                              ep.edit1LinkColor === "RED"
                                ? "text-white underline"
                                : ep.edit1LinkColor === "GREEN"
                                ? "text-slate-950 underline"
                                : "text-[#5B5FC7] underline"
                            }
                            onSave={(val) =>
                              updateEpisodeCell(
                                ep.id,
                                {
                                  edit1Link: val,
                                  edit1LinkColor: val
                                    ? ep.edit1LinkColor
                                    : "NONE",
                                },
                                val
                                  ? "Updated 1st Link (Col J)"
                                  : "Cleared 1st Link (Col J)",
                                "edit1"
                              )
                            }
                          />
                        </div>
                        {ep.edit1Link && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewModal({ ep, stage: "edit1" });
                              setReviewRemark(ep.qc1Remark || "");
                              setReviewAssignEditorId(ep.rev1EditorId || "");
                            }}
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              ep.edit1LinkColor === "NONE"
                                ? "bg-[#5B5FC7] text-white"
                                : "bg-black/20 text-current hover:bg-black/30"
                            }`}
                          >
                            Review
                          </button>
                        )}
                      </div>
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
                        <option value="">- QC By -</option>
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
                        <option value="">- None -</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {formatMemberOption(ed)}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* M: Changes Link (Click-to-edit inline) */}
                    <td
                      className={`border-r border-slate-200 px-1.5 py-1 ${
                        ep.rev1LinkColor === "GREEN"
                          ? "bg-emerald-400 text-slate-950"
                          : ep.rev1LinkColor === "RED"
                          ? "bg-rose-500 text-white"
                          : ""
                      }`}
                    >
                      <InlineLinkCell
                        value={ep.rev1Link}
                        placeholder={
                          ep.rev1Status !== "NONE"
                            ? ep.rev1Status
                            : "Paste changes link..."
                        }
                        textClass={
                          ep.rev1LinkColor === "GREEN"
                            ? "text-slate-950 underline"
                            : ep.rev1LinkColor === "RED"
                            ? "text-white underline"
                            : "text-[#5B5FC7] underline"
                        }
                        onSave={(val) =>
                          updateEpisodeCell(
                            ep.id,
                            {
                              rev1Link: val,
                              rev1LinkColor: val ? ep.rev1LinkColor : "NONE",
                            },
                            val
                              ? "Updated Changes Link (Col M)"
                              : "Cleared Changes Link (Col M)",
                            "rev1"
                          )
                        }
                      />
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
                        <option value="">- None -</option>
                        {editors.map((ed) => (
                          <option key={ed.id} value={ed.id}>
                            {formatMemberOption(ed)}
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
                        <option value="">-</option>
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
          </>
        )}
      </div>

      {/* Permanently Frozen Google Sheets Bottom Show Tabs Bar + Hamburger Visibility Menu */}
      <div className="relative z-20 flex shrink-0 items-center gap-1 border-t border-slate-200 bg-[#F8F9FA] px-3 py-2 shadow-[0_-2px_8px_rgba(15,23,42,0.04)]">
        {/* Hamburger Menu: Check/Uncheck Show Tab Visibility */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setTabMenuOpen((v) => !v)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              tabMenuOpen
                ? "border-[#5B5FC7] bg-[#EEF2FF] text-[#5B5FC7]"
                : "border-slate-300 bg-white text-slate-700 hover:border-[#5B5FC7]"
            }`}
            title="Show / Hide tabs in bottom bar"
          >
            <Menu className="h-4 w-4" />
          </button>

          {tabMenuOpen && (
            <div className="absolute bottom-10 left-0 z-40 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-900">
                  Show Tabs ({visibleTabShows.length}/{brandShows.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setHiddenShowIds([]);
                    localStorage.removeItem("pocketminch_hidden_shows");
                  }}
                  className="text-[11px] font-semibold text-[#5B5FC7] hover:underline"
                >
                  Show All
                </button>
              </div>
              <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {brandShows.map((s) => {
                  const checked = !hiddenShowIds.includes(s.id);
                  const eps = episodes.filter((e) => e.showId === s.id);
                  const up = eps.filter((e) => e.uploadStatus === "YES").length;
                  return (
                    <label
                      key={s.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleShowVisibility(s.id)}
                          className="rounded border-slate-300 text-[#5B5FC7]"
                        />
                        <span className="truncate font-medium text-slate-800">
                          {s.tabName}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {up}/{eps.length}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setNewShowModalOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5B5FC7] hover:text-[#5B5FC7]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Show
        </button>

        <div className="mx-1 h-4 w-px shrink-0 bg-slate-300" />

        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {visibleTabShows.map((show) => {
            const active = show.id === activeShowId;
            const showEps = episodes.filter((e) => e.showId === show.id);
            const count = showEps.length;
            const uploadedCount = showEps.filter(
              (e) => e.uploadStatus === "YES"
            ).length;
            const pct = count > 0 ? Math.round((uploadedCount / count) * 100) : 0;
            const barColor =
              pct === 0
                ? "bg-slate-300"
                : pct === 100
                ? "bg-emerald-500"
                : "bg-amber-400";

            const openMenuAt = (el: HTMLElement) => {
              const rect = el.getBoundingClientRect();
              setTabContextMenu({
                showId: show.id,
                x: Math.min(rect.left, window.innerWidth - 190),
                y: rect.top - 8,
              });
            };

            return (
              <div
                key={show.id}
                draggable
                onDragStart={(e) => {
                  setDraggingTabId(show.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", show.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverTabId !== show.id) setDragOverTabId(show.id);
                }}
                onDragLeave={() => {
                  if (dragOverTabId === show.id) setDragOverTabId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId =
                    draggingTabId || e.dataTransfer.getData("text/plain");
                  if (sourceId && sourceId !== show.id) {
                    reorderShowTabs(sourceId, show.id);
                  }
                  setDraggingTabId(null);
                  setDragOverTabId(null);
                }}
                onDragEnd={() => {
                  setDraggingTabId(null);
                  setDragOverTabId(null);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openMenuAt(e.currentTarget);
                }}
                onClick={(e) => {
                  if (active) {
                    openMenuAt(e.currentTarget);
                  } else {
                    setActiveShowId(show.id);
                    setSelectedIds([]);
                    setTabContextMenu(null);
                  }
                }}
                title={`${show.tabName}: ${uploadedCount}/${count} uploaded (${pct}%) • Drag left/right to reorder, click active tab or ▾ for options`}
                className={`group relative flex shrink-0 cursor-grab select-none flex-col overflow-hidden rounded-lg px-3 pb-2 pt-1.5 text-xs font-semibold transition active:cursor-grabbing ${
                  active
                    ? "bg-white text-[#5B5FC7] shadow-xs ring-1 ring-slate-200"
                    : "text-slate-600 hover:bg-slate-200/60"
                } ${
                  dragOverTabId === show.id && draggingTabId !== show.id
                    ? "ring-2 ring-[#5B5FC7]"
                    : ""
                } ${draggingTabId === show.id ? "opacity-50" : ""}`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      show.priority === "HIGH"
                        ? "bg-rose-500"
                        : show.priority === "LOW"
                        ? "bg-slate-300"
                        : "bg-amber-400"
                    }`}
                    title={`Priority: ${show.priority || "MEDIUM"}`}
                  />
                  <span>{show.tabName}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                    {uploadedCount}/{count}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openMenuAt(e.currentTarget.closest("div[draggable]") as HTMLElement || e.currentTarget);
                    }}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title="Tab options (Rename, Duplicate, Hide, Delete)"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-200/90">
                  <div
                    className={`h-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.max(pct, pct === 0 ? 100 : pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Google-Sheets-Style Floating Tab Options Menu */}
      {tabContextMenu && (() => {
        const targetShow = authorizedShows.find(
          (s) => s.id === tabContextMenu.showId
        );
        if (!targetShow) return null;
        return (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setTabContextMenu(null)}
            />
            <div
              style={{
                left: `${tabContextMenu.x}px`,
                top: `${tabContextMenu.y}px`,
                transform: "translateY(-100%)",
              }}
              className="fixed z-50 w-44 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-xl"
            >
              <button
                type="button"
                onClick={() => {
                  setRenamingTab({
                    showId: targetShow.id,
                    name: targetShow.tabName,
                  });
                  setTabContextMenu(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  const copy = duplicateShowTab(targetShow.id);
                  if (copy) setActiveShowId(copy.id);
                  setTabContextMenu(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleShowVisibility(targetShow.id);
                  setTabContextMenu(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50"
              >
                <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                Hide sheet
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete tab "${targetShow.tabName}" and its episodes from PocketMinch?`
                    )
                  ) {
                    deleteShowTab(targetShow.id);
                    if (activeShowId === targetShow.id) setActiveShowId("");
                  }
                  setTabContextMenu(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </>
        );
      })()}

      {/* Rename Tab Modal */}
      {renamingTab && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          onClick={() => setRenamingTab(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renamingTab.name.trim()) {
                renameShowTab(renamingTab.showId, renamingTab.name);
              }
              setRenamingTab(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">Rename Show Tab</h3>
            <input
              value={renamingTab.name}
              onChange={(e) =>
                setRenamingTab({ ...renamingTab, name: e.target.value })
              }
              className="mt-3 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              autoFocus
              required
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingTab(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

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
              Upload a <strong>.CSV file</strong> exported from Google Sheets / Excel, OR paste rows below:{" "}
              <code className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[#5B5FC7]">
                EP NO, Task Id, Raw URL, Script URL, Editor
              </code>
            </p>
            <div className="mt-3 flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[#5B5FC7]/50 bg-[#EEF2FF]/60 px-3 py-1.5 text-xs font-semibold text-[#5B5FC7] hover:bg-[#EEF2FF]">
                <Upload className="h-3.5 w-3.5" />
                Choose .CSV File
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        setPasteText(reader.result);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
              <span className="text-[11px] text-slate-400">
                No Apps Script setup needed!
              </span>
            </div>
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

      {/* Modal 3: Simple 2-Click New Show + Episodes / CSV */}
      {newShowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateShow}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Create New Show (2-Click Setup)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Creates the Show tab and automatically adds its episodes - no Google Apps Script needed.
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Show / Project Name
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

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Priority
                  </label>
                  <select
                    value={newShowPriority}
                    onChange={(e) =>
                      setNewShowPriority(e.target.value as ShowPriority)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 font-semibold text-slate-900"
                  >
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Start EP #
                  </label>
                  <input
                    type="number"
                    value={newShowStartEp}
                    onChange={(e) => setNewShowStartEp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Total Episodes
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={newShowTarget}
                    onChange={(e) => setNewShowTarget(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-2.5 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8F9FC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600">
                    Optional: Import directly from CSV
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5B5FC7] shadow-xs ring-1 ring-slate-200 hover:bg-[#EEF2FF]">
                    <Upload className="h-3 w-3" />
                    {newShowCsvText ? "CSV Loaded ✓" : "Upload .CSV"}
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            setNewShowCsvText(reader.result);
                          }
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Leave empty to auto-generate {newShowTarget || 20} episodes starting from EP {newShowStartEp || 1}.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewShowCsvText("");
                  setNewShowModalOpen(false);
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Create Show &amp; Add Rows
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
                BM Review - EP {reviewModal.ep.epNo} ({reviewModal.stage.toUpperCase()})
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
                  <option value="">- Select Editor -</option>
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
      {/* Modal 8: Smart Auto-Assign Preview */}
      {autoAssignProposals !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Wand2 className="h-4 w-4 text-[#5B5FC7]" />
                Smart Auto-Assign Preview
              </h3>
              <button
                type="button"
                onClick={() => setAutoAssignProposals(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Balanced across <strong>Available</strong> editors by{" "}
              <strong>Show Priority (High → Medium → Low)</strong>.
            </p>

            {/* Scope Toggle: All Shows by Priority vs Active Show */}
            <div className="mt-3 flex items-center gap-1 rounded-xl bg-[#F3F4F8] p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAutoAssignScope("ALL_PRIORITY");
                  setAutoAssignProposals(computeAutoAssign("ALL_PRIORITY"));
                }}
                className={`flex-1 rounded-lg py-1.5 transition ${
                  autoAssignScope === "ALL_PRIORITY"
                    ? "bg-white text-[#5B5FC7] shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                All Shows (By Priority)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoAssignScope("ACTIVE");
                  setAutoAssignProposals(computeAutoAssign("ACTIVE"));
                }}
                className={`flex-1 rounded-lg py-1.5 transition ${
                  autoAssignScope === "ACTIVE"
                    ? "bg-white text-[#5B5FC7] shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Active Show Only
              </button>
            </div>

            {autoAssignProposals.length === 0 ? (
              <p className="my-6 rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                No eligible matches right now - either all rows are assigned, or
                no Available editors have open capacity.
              </p>
            ) : (
              <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                {autoAssignProposals.map((p) => (
                  <div
                    key={p.episodeId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F8F9FC] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            p.showPriority === "HIGH"
                              ? "bg-rose-100 text-rose-700"
                              : p.showPriority === "LOW"
                              ? "bg-slate-200 text-slate-600"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {p.showPriority}
                        </span>
                        <span className="truncate font-bold text-slate-900">
                          {p.showName} · EP {p.epNo}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        #{p.taskId}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="font-semibold text-[#5B5FC7]">
                        → {p.editorName}
                        {p.editorSeniority === "Junior" ? " · Jr" : ""}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        {p.loadBefore.toFixed(1)}→{p.loadAfter.toFixed(1)}/
                        {p.capacity.toFixed(0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAutoAssignProposals(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              {autoAssignProposals.length > 0 && (
                <button
                  type="button"
                  onClick={handleConfirmAutoAssign}
                  className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
                >
                  Confirm & Assign {autoAssignProposals.length} Episode(s)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 9: Add New Brand */}
      {newBrandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBrandName.trim()) return;
              addBrand(newBrandName.trim());
              setActiveBrand(newBrandName.trim());
              setNewBrandName("");
              setNewBrandModalOpen(false);
            }}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-bold text-slate-900">Add New Brand</h3>
            <p className="mt-1 text-xs text-slate-500">
              Create a separate brand workspace (e.g., Kuku FM, Client X) and add
              its Show tabs.
            </p>
            <input
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              placeholder="e.g. Kuku FM - Internal"
              className="mt-3 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              required
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewBrandModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Create Brand
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 10: 2-Step Zero-Apps-Script Connect Google Sheet */}
      {connectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          onClick={() => setConnectModalOpen(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Link2 className="h-4 w-4 text-emerald-600" />
                  Connect Any Google Sheet (No Apps Script!)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Add any new monthly or brand sheet in 10 seconds - auto-imports all Show tabs and writes updates back live.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sheetsApiConfigured === false && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
                <strong>One-time Admin setup needed:</strong> Add{" "}
                <code className="font-mono font-bold">
                  GOOGLE_SERVICE_ACCOUNT_EMAIL
                </code>{" "}
                and{" "}
                <code className="font-mono font-bold">
                  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
                </code>{" "}
                in Vercel Environment Variables once. After that, every BM can connect unlimited sheets in 2 clicks.
              </div>
            )}

            {/* Step 1: Copy Share Email */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8F9FC] p-3.5">
              <p className="text-xs font-bold text-slate-800">
                Step 1 · Share your Google Sheet as &ldquo;Editor&rdquo; with:
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                  {shareEmail}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareEmail);
                    setCopiedShareEmail(true);
                    setTimeout(() => setCopiedShareEmail(false), 2500);
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-lg bg-[#5B5FC7] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#4B4FB5]"
                >
                  {copiedShareEmail ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Email
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Step 2: Paste Google Sheet URL */}
            <form onSubmit={handleConnectSheetSubmit} className="mt-3">
              <label className="block text-xs font-bold text-slate-800">
                Step 2 · Paste the Google Sheet URL:
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={connectSheetUrl}
                  onChange={(e) => setConnectSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  disabled={connectingSheet}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      connectingSheet ? "animate-spin" : ""
                    }`}
                  />
                  {connectingSheet ? "Connecting..." : "Connect"}
                </button>
              </div>
            </form>

            {connectFeedback && (
              <div
                className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
                  connectFeedback.ok
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {connectFeedback.text}
              </div>
            )}

            {/* Connected Workbooks List (Sync / Open / Archive) */}
            {workbooks.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <h4 className="mb-2 text-xs font-bold text-slate-800">
                  Connected Google Sheets ({workbooks.length})
                </h4>
                <div className="space-y-2">
                  {workbooks.map((wb) => (
                    <div
                      key={wb.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        wb.archived
                          ? "border-slate-200 bg-slate-50 opacity-70"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-slate-900">
                            {wb.title}
                          </span>
                          {wb.archived && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                              Archived
                            </span>
                          )}
                        </div>
                        <a
                          href={wb.sheetUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-[#5B5FC7] hover:underline"
                        >
                          Open in Google Sheets{" "}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {!wb.archived && (
                          <button
                            type="button"
                            onClick={async () => {
                              setConnectingSheet(true);
                              const res = await syncWorkbook(wb.id);
                              setConnectingSheet(false);
                              setConnectFeedback({
                                ok: res.ok,
                                text: res.message,
                              });
                            }}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            Sync Rows
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleArchiveWorkbook(wb.id)}
                          className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Archive className="h-3 w-3" />
                          {wb.archived ? "Restore" : "Archive"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide-Over Episode QC Thread & History Drawer */}
      <EpisodeDrawer
        episodeId={drawerEpisodeId}
        onClose={() => setDrawerEpisodeId(null)}
      />
    </AppShell>
  );
}
