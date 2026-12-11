"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EpisodeDrawer } from "@/components/EpisodeDrawer";
import { useApexStore } from "@/context/ApexStoreContext";
import { getAgingBadge } from "@/lib/tat";
import { EpisodeTask } from "@/types/apex";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Flag,
  GripVertical,
  Hand,
  Kanban,
  Link2,
  List,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  XCircle,
} from "lucide-react";

type TaskKind = "qc" | "bm_qc" | "edit1" | "rev1" | "rev2";
type ColumnKey = "TODO" | "IN_PROGRESS" | "PAUSED_FLAG" | "DONE";

interface UnifiedTask {
  key: string;
  ep: EpisodeTask;
  kind: TaskKind;
  weight: number;
  column: ColumnKey;
  statusLabel: string;
  link: string;
  remark?: string;
}

const BM_QC_STORAGE_KEY = "pocketminch_bm_qc_state_v1";

export default function MyTasksPage() {
  const {
    currentUser,
    users,
    episodes,
    shows,
    authorizedShows,
    comments,
    bandwidths,
    editorUpdateMyTask,
    bmReviewVideo,
    requestNextTask,
  } = useApexStore();

  const isManager =
    currentUser?.role === "bm" || currentUser?.role === "admin";

  const [layout, setLayout] = useState<"BOARD" | "LIST">("BOARD");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "QC" | "EDIT">("ALL");
  const [selectedShowId, setSelectedShowId] = useState<string>("ALL");
  const [mobileCol, setMobileCol] = useState<ColumnKey | "ALL">("TODO");
  const [collapsedCols, setCollapsedCols] = useState<Record<ColumnKey, boolean>>({
    TODO: false,
    IN_PROGRESS: false,
    PAUSED_FLAG: false,
    DONE: false,
  });
  const [colLimits, setColLimits] = useState<Record<ColumnKey, number>>({
    TODO: 5,
    IN_PROGRESS: 5,
    PAUSED_FLAG: 5,
    DONE: 5,
  });
  const [listLimit, setListLimit] = useState<number>(10);

  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null);
  const [drawerEpisodeId, setDrawerEpisodeId] = useState<string | null>(null);
  const [requestedBanner, setRequestedBanner] = useState(false);

  // Local Start / Pause state for Final QC reviews (BM / Admin)
  const [bmReviewStatus, setBmReviewStatus] = useState<
    Record<string, "IN_REVIEW" | "PAUSED">
  >({});

  // Unified Red Flag / Remark modal for both Editors & BMs
  const [remarkModal, setRemarkModal] = useState<{
    episodeId: string;
    epNo: string;
    showName: string;
    kind: TaskKind;
    reason: string;
    assignEditorId: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(BM_QC_STORAGE_KEY);
      if (saved) setBmReviewStatus(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setEpisodeBmState = (
    episodeId: string,
    next: "IN_REVIEW" | "PAUSED" | null
  ) => {
    setBmReviewStatus((prev) => {
      const updated = { ...prev };
      if (next === null) delete updated[episodeId];
      else updated[episodeId] = next;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            BM_QC_STORAGE_KEY,
            JSON.stringify(updated)
          );
        } catch {
          // Ignore storage errors
        }
      }
      return updated;
    });
  };

  const myBandwidth = useMemo(
    () => bandwidths.find((b) => b.editor.id === currentUser?.id),
    [bandwidths, currentUser]
  );

  const assignableEditors = useMemo(
    () => users.filter((u) => u.active && u.role !== "bm"),
    [users]
  );

  const getUserById = (id?: string | null) =>
    id ? users.find((u) => u.id === id) || null : null;

  const getShowName = (showId: string) =>
    shows.find((s) => s.id === showId)?.tabName || "Show";

  // Unified task list: same structure & same 4 columns for Editors, BMs, and Admins
  const unifiedTasks = useMemo<UnifiedTask[]>(() => {
    if (!currentUser) return [];
    const items: UnifiedTask[] = [];
    const authShowIds = new Set(authorizedShows.map((s) => s.id));

    for (const ep of episodes) {
      if (selectedShowId !== "ALL" && ep.showId !== selectedShowId) continue;

      // 1) Initial QC assigned to current user (Editor, BM, or Admin) -> 0.5
      if (ep.qcEditorId === currentUser.id) {
        const col: ColumnKey =
          ep.initialQcStatus === "Qc done"
            ? "DONE"
            : ep.initialQcStatus === "IN_PROGRESS"
            ? "IN_PROGRESS"
            : ep.initialQcStatus === "PAUSED" || ep.initialQcStatus === "FLAG"
            ? "PAUSED_FLAG"
            : "TODO";
        items.push({
          key: `${ep.id}-qc`,
          ep,
          kind: "qc",
          weight: 0.5,
          column: col,
          statusLabel:
            ep.initialQcStatus === "FLAG"
              ? "Flagged"
              : ep.initialQcStatus === "PAUSED"
              ? "Paused"
              : ep.initialQcStatus === "Qc done"
              ? "Approved"
              : ep.initialQcStatus === "IN_PROGRESS"
              ? "In QC"
              : "To Do",
          link: ep.rawVideoUrl,
          remark: ep.initialQcStatus === "FLAG" ? ep.edit1FlagReason : undefined,
        });
      }

      // 2) 1st Edit assigned to current user -> 0.5 (1.0 total if they also did QC!)
      if (ep.edit1EditorId === currentUser.id) {
        const col: ColumnKey =
          ep.edit1Status === "DONE"
            ? "DONE"
            : ep.edit1Status === "IN_PROGRESS"
            ? "IN_PROGRESS"
            : ep.edit1Status === "PAUSED" || ep.edit1Status === "FLAG"
            ? "PAUSED_FLAG"
            : "TODO";
        items.push({
          key: `${ep.id}-edit1`,
          ep,
          kind: "edit1",
          weight: ep.qcEditorId === currentUser.id ? 1.0 : 0.5,
          column: col,
          statusLabel: ep.edit1Status,
          link: ep.edit1Link,
          remark: ep.edit1LinkColor === "RED" ? ep.qc1Remark : undefined,
        });
      }

      // 3) Revision 1 -> 0.5
      if (ep.rev1EditorId === currentUser.id) {
        const col: ColumnKey =
          ep.rev1Status === "DONE"
            ? "DONE"
            : ep.rev1Status === "IN_PROGRESS"
            ? "IN_PROGRESS"
            : ep.rev1Status === "PAUSED" || ep.rev1Status === "FLAG"
            ? "PAUSED_FLAG"
            : "TODO";
        items.push({
          key: `${ep.id}-rev1`,
          ep,
          kind: "rev1",
          weight: 0.5,
          column: col,
          statusLabel: ep.rev1Status,
          link: ep.rev1Link,
          remark: ep.qc1Remark,
        });
      }

      // 4) Revision 2 -> 0.5
      if (ep.rev2EditorId === currentUser.id) {
        const col: ColumnKey =
          ep.rev2Status === "DONE"
            ? "DONE"
            : ep.rev2Status === "IN_PROGRESS"
            ? "IN_PROGRESS"
            : ep.rev2Status === "PAUSED" || ep.rev2Status === "FLAG"
            ? "PAUSED_FLAG"
            : "TODO";
        items.push({
          key: `${ep.id}-rev2`,
          ep,
          kind: "rev2",
          weight: 0.5,
          column: col,
          statusLabel: ep.rev2Status,
          link: ep.rev2Link,
        });
      }

      // 5) Final QC Reviews for BM / Admin on authorized shows -> 0.5
      if (isManager && authShowIds.has(ep.showId)) {
        const hasSubmittedWork =
          ep.edit1Status === "DONE" ||
          ep.edit1Status === "FLAG" ||
          ep.edit1LinkColor === "RED" ||
          ep.edit1LinkColor === "GREEN" ||
          Boolean(ep.edit1Link?.trim());

        if (hasSubmittedWork) {
          const isApproved =
            ep.edit1LinkColor === "GREEN" || ep.uploadStatus === "YES";
          const isRed =
            ep.edit1LinkColor === "RED" || ep.edit1Status === "FLAG";
          const local = bmReviewStatus[ep.id];

          const col: ColumnKey = isApproved
            ? "DONE"
            : isRed || local === "PAUSED"
            ? "PAUSED_FLAG"
            : local === "IN_REVIEW"
            ? "IN_PROGRESS"
            : "TODO";

          items.push({
            key: `${ep.id}-bm_qc`,
            ep,
            kind: "bm_qc",
            weight: 0.5,
            column: col,
            statusLabel: isApproved
              ? "Approved (Green)"
              : isRed
              ? "Red Remark"
              : local === "PAUSED"
              ? "Paused"
              : local === "IN_REVIEW"
              ? "In QC"
              : "Waiting QC",
            link: ep.edit1Link,
            remark: ep.qc1Remark,
          });
        }
      }
    }

    return items.filter((item) => {
      if (scopeFilter === "QC") {
        return item.kind === "qc" || item.kind === "bm_qc";
      }
      if (scopeFilter === "EDIT") {
        return (
          item.kind === "edit1" || item.kind === "rev1" || item.kind === "rev2"
        );
      }
      return true;
    });
  }, [
    currentUser,
    episodes,
    authorizedShows,
    selectedShowId,
    isManager,
    bmReviewStatus,
    scopeFilter,
  ]);

  // Same 4 columns for EVERYONE
  const columns: Array<{
    key: ColumnKey;
    title: string;
    pillBg: string;
    badgeBg: string;
    items: UnifiedTask[];
  }> = [
    {
      key: "TODO",
      title: "To Do",
      pillBg: "bg-amber-50 text-amber-700 border-amber-200/70",
      badgeBg: "bg-amber-400 text-white",
      items: unifiedTasks.filter((i) => i.column === "TODO"),
    },
    {
      key: "IN_PROGRESS",
      title: "In Progress",
      pillBg: "bg-sky-50 text-sky-700 border-sky-200/70",
      badgeBg: "bg-sky-500 text-white",
      items: unifiedTasks.filter((i) => i.column === "IN_PROGRESS"),
    },
    {
      key: "PAUSED_FLAG",
      title: "Paused / Flagged",
      pillBg: "bg-rose-50 text-rose-700 border-rose-200/70",
      badgeBg: "bg-rose-500 text-white",
      items: unifiedTasks.filter((i) => i.column === "PAUSED_FLAG"),
    },
    {
      key: "DONE",
      title: "Completed",
      pillBg: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      badgeBg: "bg-emerald-500 text-white",
      items: unifiedTasks.filter((i) => i.column === "DONE"),
    },
  ];

  // Unified Drop Handler for ALL task kinds
  const handleDropOnColumn = (colKey: ColumnKey, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverCol(null);
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;

    try {
      const { episodeId, kind, epNo } = JSON.parse(raw) as {
        episodeId: string;
        kind: TaskKind;
        epNo: string;
      };
      const ep = episodes.find((item) => item.id === episodeId);
      if (!ep) return;

      if (kind === "bm_qc") {
        if (colKey === "TODO") {
          setEpisodeBmState(episodeId, null);
        } else if (colKey === "IN_PROGRESS") {
          setEpisodeBmState(episodeId, "IN_REVIEW");
        } else if (colKey === "PAUSED_FLAG") {
          setEpisodeBmState(episodeId, "PAUSED");
        } else if (colKey === "DONE") {
          setEpisodeBmState(episodeId, null);
          bmReviewVideo(episodeId, "edit1", "APPROVE");
        }
        return;
      }

      const key = `${episodeId}-${kind}`;
      const existingItem = unifiedTasks.find((i) => i.key === key);
      const draftLink =
        linkDrafts[key] !== undefined
          ? linkDrafts[key]
          : existingItem?.link || "";

      if (colKey === "TODO") {
        editorUpdateMyTask(episodeId, kind, "ASSIGNED", draftLink);
      } else if (colKey === "IN_PROGRESS") {
        editorUpdateMyTask(episodeId, kind, "IN_PROGRESS", draftLink);
      } else if (colKey === "PAUSED_FLAG") {
        editorUpdateMyTask(episodeId, kind, "PAUSED", draftLink);
      } else if (colKey === "DONE") {
        editorUpdateMyTask(
          episodeId,
          kind,
          "DONE",
          draftLink || `https://f.io/ep${epNo}-${kind}`
        );
      }
    } catch {
      // Ignore invalid drag payload
    } finally {
      setDraggingKey(null);
    }
  };

  const renderCard = (item: UnifiedTask) => {
    const isQcTask = item.kind === "qc" || item.kind === "bm_qc";
    const draftLink =
      linkDrafts[item.key] !== undefined ? linkDrafts[item.key] : item.link;
    const isDragging = draggingKey === item.key;
    const assignedEditor = getUserById(item.ep.edit1EditorId);
    const revEditor = getUserById(item.ep.rev1EditorId);

    const stagePill =
      item.kind === "bm_qc"
        ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200/80"
        : item.kind === "qc"
        ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80"
        : item.kind === "edit1"
        ? "bg-[#EEF2FF] text-[#4338CA] ring-1 ring-[#C7D2FE]/80"
        : "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80";

    const stageLabel =
      item.kind === "bm_qc"
        ? "Final QC · 0.5"
        : item.kind === "qc"
        ? "Initial QC · 0.5"
        : item.kind === "edit1"
        ? item.weight >= 1.0
          ? "QC + Edit · 1.0"
          : "Edit Only · 0.5"
        : item.kind === "rev1"
        ? "Revision · 0.5"
        : "Rev 2 · 0.5";

    const isRedCard =
      item.statusLabel === "FLAG" ||
      item.statusLabel === "Flagged" ||
      item.statusLabel === "Red Remark";
    const isGreenCard = item.column === "DONE";

    return (
      <div
        key={item.key}
        draggable={layout === "BOARD"}
        onDragStart={(e) => {
          setDraggingKey(item.key);
          e.dataTransfer.setData(
            "application/json",
            JSON.stringify({
              episodeId: item.ep.id,
              kind: item.kind,
              epNo: item.ep.epNo,
            })
          );
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDraggingKey(null);
          setDragOverCol(null);
        }}
        className={`rounded-2xl border bg-white p-4 transition-colors ${
          layout === "BOARD" ? "cursor-grab active:cursor-grabbing" : ""
        } ${
          isDragging
            ? "scale-[0.98] border-[#5B5FC7] opacity-60 shadow-lg"
            : isRedCard
            ? "border-rose-200 hover:border-rose-300"
            : isGreenCard
            ? "border-emerald-200 hover:border-emerald-300"
            : "border-[#E2E8F0] hover:border-[#CBD5E1]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {layout === "BOARD" && (
              <GripVertical className="h-3.5 w-3.5 text-slate-300" />
            )}
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${stagePill}`}
            >
              {stageLabel}
            </span>
            {(() => {
              const aging = getAgingBadge(item.ep);
              if (!aging) return null;
              return (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                    aging.severity === "red"
                      ? "bg-rose-50 text-rose-600"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <Clock className="h-2.5 w-2.5" />
                  {aging.label}
                </span>
              );
            })()}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerEpisodeId(item.ep.id)}
              className="flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-[#EEF2FF] hover:text-[#5B5FC7]"
              title="Open Episode QC Thread"
            >
              <MessageSquare className="h-3 w-3" />
              {comments.filter((c) => c.episodeId === item.ep.id).length}
            </button>
            <span className="font-mono text-[11px] text-slate-400">
              #{item.ep.taskId}
            </span>
          </div>
        </div>

        <h3 className="mt-2 text-sm font-bold text-slate-900">
          {getShowName(item.ep.showId)} - EP {item.ep.epNo}
        </h3>

        {/* For QC cards, show who edited it + Jr hint */}
        {isQcTask && assignedEditor && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
            <span>Editor:</span>
            <span className="font-semibold text-slate-900">
              {assignedEditor.name}
            </span>
            {assignedEditor.seniority === "Junior" && (
              <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold leading-none text-amber-800">
                Jr
              </span>
            )}
            {revEditor && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                Rev: {revEditor.name}
                {revEditor.seniority === "Junior" ? " · Jr" : ""}
              </span>
            )}
          </div>
        )}

        {/* Links */}
        <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px]">
          {item.kind === "bm_qc" && item.ep.edit1Link && (
            <a
              href={item.ep.edit1Link}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold ${
                isGreenCard
                  ? "bg-emerald-50 text-emerald-700"
                  : isRedCard
                  ? "bg-rose-50 text-rose-700"
                  : "bg-[#EEF2FF] text-[#5B5FC7]"
              }`}
            >
              Edited Video <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {item.ep.rawVideoUrl && (
            <a
              href={item.ep.rawVideoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 font-medium text-[#5B5FC7] hover:underline"
            >
              Raw Video <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {item.ep.scriptUrl && (
            <a
              href={item.ep.scriptUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              Script <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {item.remark && (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
            <strong>Remark:</strong> {item.remark}
          </div>
        )}

        {isRedCard && item.ep.edit1FlagReason && !item.remark && (
          <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
            <strong>Flagged:</strong> {item.ep.edit1FlagReason}
          </div>
        )}

        {/* Link submission input for Edit / Revision tasks */}
        {!isQcTask && (
          <div className="relative mt-2.5">
            <Link2 className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={draftLink}
              onChange={(e) =>
                setLinkDrafts((prev) => ({
                  ...prev,
                  [item.key]: e.target.value,
                }))
              }
              placeholder="Paste Frame.io / Drive link..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* Unified Action Controls - Same for Editor & BM QC */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          {item.column !== "IN_PROGRESS" && item.column !== "DONE" && (
            <button
              type="button"
              onClick={() => {
                if (item.kind === "bm_qc") {
                  setEpisodeBmState(item.ep.id, "IN_REVIEW");
                } else {
                  editorUpdateMyTask(
                    item.ep.id,
                    item.kind,
                    "IN_PROGRESS",
                    draftLink
                  );
                }
              }}
              className="flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
            >
              <PlayCircle className="h-3 w-3" /> Start
            </button>
          )}

          {item.column === "IN_PROGRESS" && (
            <button
              type="button"
              onClick={() => {
                if (item.kind === "bm_qc") {
                  setEpisodeBmState(item.ep.id, "PAUSED");
                } else {
                  editorUpdateMyTask(item.ep.id, item.kind, "PAUSED", draftLink);
                }
              }}
              className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100"
            >
              <PauseCircle className="h-3 w-3" /> Pause
            </button>
          )}

          {item.column !== "DONE" && (
            <button
              type="button"
              onClick={() => {
                if (item.kind === "bm_qc") {
                  setEpisodeBmState(item.ep.id, null);
                  bmReviewVideo(item.ep.id, "edit1", "APPROVE");
                } else {
                  editorUpdateMyTask(
                    item.ep.id,
                    item.kind,
                    "DONE",
                    draftLink || `https://f.io/ep${item.ep.epNo}-${item.kind}`
                  );
                }
              }}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3 w-3" />
              {isQcTask ? "Approve (Green)" : "Done"}
            </button>
          )}

          {(item.column !== "DONE" || item.kind === "bm_qc") && (
            <button
              type="button"
              onClick={() =>
                setRemarkModal({
                  episodeId: item.ep.id,
                  epNo: item.ep.epNo,
                  showName: getShowName(item.ep.showId),
                  kind: item.kind,
                  reason: item.remark || "",
                  assignEditorId:
                    item.ep.rev1EditorId || item.ep.edit1EditorId || "",
                })
              }
              className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
            >
              {isQcTask ? (
                <>
                  <XCircle className="h-3 w-3" /> Red Flag
                </>
              ) : (
                <>
                  <Flag className="h-3 w-3" /> Flag
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title="Daily Tasks"
      subtitle="Unified Kanban for Editors, Brand Managers & Admins - drag and drop tiles across columns"
      allowedRoles={["editor", "bm", "admin"]}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {/* Unified Task Scope Filter */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                ["ALL", "All"],
                ["QC", "QC Tasks"],
                ["EDIT", "Edits / Rev"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScopeFilter(k)}
                className={`rounded-lg px-2.5 py-1 font-medium ${
                  scopeFilter === k
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Show filter */}
          <select
            value={selectedShowId}
            onChange={(e) => setSelectedShowId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#5B5FC7] focus:outline-none"
          >
            <option value="ALL">All Shows ({authorizedShows.length})</option>
            {authorizedShows.map((s) => (
              <option key={s.id} value={s.id}>
                {s.tabName}
              </option>
            ))}
          </select>

          {/* Request Task (Editors) */}
          {!isManager && (
            <button
              type="button"
              onClick={() => {
                requestNextTask();
                setRequestedBanner(true);
                setTimeout(() => setRequestedBanner(false), 3000);
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-xs transition ${
                requestedBanner
                  ? "bg-emerald-600 text-white"
                  : "bg-[#5B5FC7] text-white hover:bg-[#4B4FB5]"
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              {requestedBanner ? "BM Notified!" : "Request Task"}
            </button>
          )}

          {myBandwidth && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
              <span className="hidden text-slate-500 sm:inline">
                Daily Output:
              </span>
              <span
                className={`font-mono font-bold ${
                  myBandwidth.status === "over_target"
                    ? "text-rose-600"
                    : myBandwidth.status === "target_met"
                    ? "text-emerald-600"
                    : "text-[#5B5FC7]"
                }`}
              >
                {myBandwidth.totalDailyLoad.toFixed(1)}
                {myBandwidth.capacity > 0
                  ? ` / ${myBandwidth.capacity.toFixed(1)}`
                  : " pts"}
              </span>
            </div>
          )}

          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayout("BOARD")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                layout === "BOARD"
                  ? "bg-[#5B5FC7] text-white"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Board
            </button>
            <button
              type="button"
              onClick={() => setLayout("LIST")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                layout === "LIST"
                  ? "bg-[#5B5FC7] text-white"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
        </div>
      }
    >
      {layout === "BOARD" ? (
        <div className="space-y-4">
          {/* Mobile Quick Column Tabs (Eliminates long vertical scrolling on mobile) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden">
            {(
              [
                ["ALL", `All (${unifiedTasks.length})`],
                ...columns.map((c) => [c.key, `${c.title} (${c.items.length})`]),
              ] as Array<[ColumnKey | "ALL", string]>
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMobileCol(k)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mobileCol === k
                    ? "border-[#111827] bg-[#111827] text-white"
                    : "border-[#E2E8F0] bg-white text-[#52525B]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {columns.map((col) => {
              const isOver = dragOverCol === col.key;
              const isCollapsed = collapsedCols[col.key];
              const limit = colLimits[col.key] || 5;
              const visibleItems = col.items.slice(0, limit);
              const remaining = Math.max(0, col.items.length - visibleItems.length);
              const hiddenOnMobile = mobileCol !== "ALL" && mobileCol !== col.key;

              return (
                <div
                  key={col.key}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverCol !== col.key) setDragOverCol(col.key);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.key) setDragOverCol(null);
                  }}
                  onDrop={(e) => handleDropOnColumn(col.key, e)}
                  className={`${
                    hiddenOnMobile ? "hidden md:flex" : "flex"
                  } min-h-[120px] flex-col space-y-3 rounded-2xl p-1.5 transition ${
                    isOver
                      ? "bg-[#EEF2FF]/70 ring-2 ring-dashed ring-[#5B5FC7]"
                      : ""
                  }`}
                >
                  {/* Clickable Collapsible Column Header */}
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedCols((prev) => ({
                        ...prev,
                        [col.key]: !prev[col.key],
                      }))
                    }
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-opacity hover:opacity-90 ${col.pillBg}`}
                    title={isCollapsed ? "Click to expand column" : "Click to collapse column"}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      {col.title}
                    </span>
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${col.badgeBg}`}
                    >
                      {col.items.length}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className="flex-1 space-y-3 xl:max-h-[calc(100vh-235px)] xl:overflow-y-auto xl:pr-1">
                      {col.items.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-white/60 p-6 text-center text-xs text-[#9CA3AF]">
                          Drop a task card here
                        </div>
                      ) : (
                        <>
                          {visibleItems.map(renderCard)}
                          {(remaining > 0 || limit > 5) && (
                            <div className="flex items-center justify-center gap-2 pt-1">
                              {remaining > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setColLimits((prev) => ({
                                      ...prev,
                                      [col.key]: (prev[col.key] || 5) + 5,
                                    }))
                                  }
                                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111827] transition-colors hover:bg-[#F8FAFC]"
                                >
                                  Show {Math.min(5, remaining)} more ({remaining} left)
                                </button>
                              )}
                              {limit > 5 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setColLimits((prev) => ({
                                      ...prev,
                                      [col.key]: 5,
                                    }))
                                  }
                                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#52525B] hover:text-[#111827]"
                                >
                                  Show less
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-3">
          {unifiedTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#9CA3AF]">
              No tasks matching the selected filter.
            </div>
          ) : (
            <>
              {unifiedTasks.slice(0, listLimit).map(renderCard)}
              {unifiedTasks.length > listLimit && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setListLimit((n) => n + 10)}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F8FAFC]"
                  >
                    Show 10 more ({unifiedTasks.length - listLimit} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Unified Flag / Red Remark Modal */}
      {remarkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-600">
              {remarkModal.kind === "bm_qc"
                ? `Mark Red & Add Remark - ${remarkModal.showName} EP ${remarkModal.epNo}`
                : `Flag ${remarkModal.showName} - EP ${remarkModal.epNo}`}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {remarkModal.kind === "bm_qc"
                ? "Marks the Sheet link RED and optionally assigns a revision editor (0.5 pts)."
                : "Marks this task RED/Flagged and notifies your Brand Manager."}
            </p>

            <textarea
              rows={3}
              value={remarkModal.reason}
              onChange={(e) =>
                setRemarkModal((prev) =>
                  prev ? { ...prev, reason: e.target.value } : null
                )
              }
              placeholder="Describe the QC remark or raw file issue..."
              className="mt-3 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-xs text-slate-900 focus:border-rose-400 focus:bg-white focus:outline-none"
              autoFocus
            />

            {remarkModal.kind === "bm_qc" && (
              <>
                <label className="mt-3 block text-[11px] font-semibold text-slate-700">
                  Assign Revision Editor (Optional)
                </label>
                <select
                  value={remarkModal.assignEditorId}
                  onChange={(e) =>
                    setRemarkModal((prev) =>
                      prev
                        ? { ...prev, assignEditorId: e.target.value }
                        : null
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-800 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                >
                  <option value="">- Do not assign revision yet -</option>
                  {assignableEditors.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.seniority === "Junior" ? " · Jr" : ""} ({u.editorId})
                    </option>
                  ))}
                </select>
              </>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemarkModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (remarkModal.kind === "bm_qc") {
                    setEpisodeBmState(remarkModal.episodeId, null);
                    bmReviewVideo(
                      remarkModal.episodeId,
                      "edit1",
                      "REMARK",
                      remarkModal.reason.trim() || "Changes requested in QC",
                      remarkModal.assignEditorId || null
                    );
                  } else {
                    const key = `${remarkModal.episodeId}-${remarkModal.kind}`;
                    editorUpdateMyTask(
                      remarkModal.episodeId,
                      remarkModal.kind,
                      "FLAG",
                      linkDrafts[key],
                      remarkModal.reason.trim() || "Flagged issue"
                    );
                  }
                  setRemarkModal(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm Red Flag
              </button>
            </div>
          </div>
        </div>
      )}

      <EpisodeDrawer
        episodeId={drawerEpisodeId}
        onClose={() => setDrawerEpisodeId(null)}
      />
    </AppShell>
  );
}
