"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EpisodeDrawer } from "@/components/EpisodeDrawer";
import { useApexStore } from "@/context/ApexStoreContext";
import { getAgingBadge } from "@/lib/tat";
import { EpisodeTask } from "@/types/apex";
import {
  CheckCircle2,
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
  ShieldCheck,
  XCircle,
} from "lucide-react";

interface QueueItem {
  ep: EpisodeTask;
  stage: "qc" | "edit1" | "rev1" | "rev2";
  weight: number;
  status: string;
  link: string;
  remark?: string;
}

type ColumnKey = "TODO" | "IN_PROGRESS" | "PAUSED_FLAG" | "DONE";
type BmColKey = "WAITING_QC" | "IN_REVIEW" | "RED_FLAG" | "GREEN_APPROVED";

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

  const [boardMode, setBoardMode] = useState<"BM_QC" | "MY_EDIT">(
    isManager ? "BM_QC" : "MY_EDIT"
  );
  const [layout, setLayout] = useState<"BOARD" | "LIST">("BOARD");
  const [selectedShowId, setSelectedShowId] = useState<string>("ALL");

  // Editor state
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null);
  const [drawerEpisodeId, setDrawerEpisodeId] = useState<string | null>(null);
  const [requestedBanner, setRequestedBanner] = useState(false);
  const [flagModal, setFlagModal] = useState<{
    episodeId: string;
    epNo: string;
    stage: "edit1" | "rev1" | "rev2";
  } | null>(null);
  const [flagReason, setFlagReason] = useState("");

  // BM QC Review state (Start / Pause tracking)
  const [bmReviewStatus, setBmReviewStatus] = useState<
    Record<string, "IN_REVIEW" | "PAUSED">
  >({});
  const [bmDragOverCol, setBmDragOverCol] = useState<BmColKey | null>(null);
  const [bmRemarkModal, setBmRemarkModal] = useState<{
    episodeId: string;
    epNo: string;
    showName: string;
    existingRemark: string;
    assignEditorId: string;
  } | null>(null);

  useEffect(() => {
    setBoardMode(isManager ? "BM_QC" : "MY_EDIT");
  }, [isManager]);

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
      if (next === null) {
        delete updated[episodeId];
      } else {
        updated[episodeId] = next;
      }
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

  // Editor Personal Queue
  const myQueue = useMemo<QueueItem[]>(() => {
    if (!currentUser) return [];
    const items: QueueItem[] = [];

    for (const ep of episodes) {
      if (ep.qcEditorId === currentUser.id) {
        items.push({
          ep,
          stage: "qc",
          weight: 0.5,
          status:
            ep.initialQcStatus === "Qc done"
              ? "DONE"
              : ep.initialQcStatus === "IN_PROGRESS"
              ? "IN_PROGRESS"
              : "ASSIGNED",
          link: ep.rawVideoUrl,
        });
      }
      if (ep.edit1EditorId === currentUser.id) {
        const alsoDidQc = ep.qcEditorId === currentUser.id;
        items.push({
          ep,
          stage: "edit1",
          weight: alsoDidQc ? 1.0 : 0.5,
          status: ep.edit1Status,
          link: ep.edit1Link,
          remark: ep.edit1LinkColor === "RED" ? ep.qc1Remark : undefined,
        });
      }
      if (ep.rev1EditorId === currentUser.id) {
        items.push({
          ep,
          stage: "rev1",
          weight: 0.5,
          status: ep.rev1Status,
          link: ep.rev1Link,
          remark: ep.qc1Remark,
        });
      }
      if (ep.rev2EditorId === currentUser.id) {
        items.push({
          ep,
          stage: "rev2",
          weight: 0.5,
          status: ep.rev2Status,
          link: ep.rev2Link,
        });
      }
    }
    return items;
  }, [episodes, currentUser]);

  // BM QC Review Queue (episodes in authorizedShows that have links or flags to QC)
  const bmQcEpisodes = useMemo(() => {
    if (!isManager) return [];
    const authShowIds = new Set(authorizedShows.map((s) => s.id));
    return episodes.filter((ep) => {
      if (!authShowIds.has(ep.showId)) return false;
      if (selectedShowId !== "ALL" && ep.showId !== selectedShowId) {
        return false;
      }
      const hasSubmittedWork =
        ep.edit1Status === "DONE" ||
        ep.edit1Status === "FLAG" ||
        ep.edit1LinkColor === "RED" ||
        ep.edit1LinkColor === "GREEN" ||
        Boolean(ep.edit1Link?.trim());
      return hasSubmittedWork;
    });
  }, [isManager, authorizedShows, episodes, selectedShowId]);

  const bmColumns: Array<{
    key: BmColKey;
    title: string;
    pillBg: string;
    badgeBg: string;
    items: EpisodeTask[];
  }> = useMemo(() => {
    const waiting: EpisodeTask[] = [];
    const inReview: EpisodeTask[] = [];
    const redFlag: EpisodeTask[] = [];
    const approved: EpisodeTask[] = [];

    for (const ep of bmQcEpisodes) {
      if (ep.edit1LinkColor === "GREEN" || ep.uploadStatus === "YES") {
        approved.push(ep);
      } else if (ep.edit1LinkColor === "RED" || ep.edit1Status === "FLAG") {
        redFlag.push(ep);
      } else if (
        bmReviewStatus[ep.id] === "IN_REVIEW" ||
        bmReviewStatus[ep.id] === "PAUSED"
      ) {
        inReview.push(ep);
      } else {
        waiting.push(ep);
      }
    }

    return [
      {
        key: "WAITING_QC",
        title: "Waiting for QC",
        pillBg: "bg-amber-50 text-amber-700 border-amber-200/70",
        badgeBg: "bg-amber-400 text-white",
        items: waiting,
      },
      {
        key: "IN_REVIEW",
        title: "In QC / Paused",
        pillBg: "bg-sky-50 text-sky-700 border-sky-200/70",
        badgeBg: "bg-sky-500 text-white",
        items: inReview,
      },
      {
        key: "RED_FLAG",
        title: "Remarks / Red Flag",
        pillBg: "bg-rose-50 text-rose-700 border-rose-200/70",
        badgeBg: "bg-rose-500 text-white",
        items: redFlag,
      },
      {
        key: "GREEN_APPROVED",
        title: "Approved (Green)",
        pillBg: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
        badgeBg: "bg-emerald-500 text-white",
        items: approved,
      },
    ];
  }, [bmQcEpisodes, bmReviewStatus]);

  const editorColumns: Array<{
    key: ColumnKey;
    title: string;
    pillBg: string;
    badgeBg: string;
    items: QueueItem[];
  }> = [
    {
      key: "TODO",
      title: "To Do",
      pillBg: "bg-amber-50 text-amber-700 border-amber-200/70",
      badgeBg: "bg-amber-400 text-white",
      items: myQueue.filter((i) => i.status === "ASSIGNED"),
    },
    {
      key: "IN_PROGRESS",
      title: "In Progress",
      pillBg: "bg-sky-50 text-sky-700 border-sky-200/70",
      badgeBg: "bg-sky-500 text-white",
      items: myQueue.filter((i) => i.status === "IN_PROGRESS"),
    },
    {
      key: "PAUSED_FLAG",
      title: "Paused / Flagged",
      pillBg: "bg-rose-50 text-rose-700 border-rose-200/70",
      badgeBg: "bg-rose-500 text-white",
      items: myQueue.filter(
        (i) => i.status === "PAUSED" || i.status === "FLAG"
      ),
    },
    {
      key: "DONE",
      title: "Completed",
      pillBg: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      badgeBg: "bg-emerald-500 text-white",
      items: myQueue.filter((i) => i.status === "DONE"),
    },
  ];

  // Editor Kanban Drop Handler
  const handleDropOnColumn = (colKey: ColumnKey, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverCol(null);
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;

    try {
      const { episodeId, stage, epNo } = JSON.parse(raw) as {
        episodeId: string;
        stage: "qc" | "edit1" | "rev1" | "rev2";
        epNo: string;
      };
      const key = `${episodeId}-${stage}`;
      const existingItem = myQueue.find(
        (i) => i.ep.id === episodeId && i.stage === stage
      );
      const draftLink =
        linkDrafts[key] !== undefined
          ? linkDrafts[key]
          : existingItem?.link || "";

      if (colKey === "TODO") {
        editorUpdateMyTask(episodeId, stage, "ASSIGNED", draftLink);
      } else if (colKey === "IN_PROGRESS") {
        editorUpdateMyTask(episodeId, stage, "IN_PROGRESS", draftLink);
      } else if (colKey === "PAUSED_FLAG") {
        editorUpdateMyTask(episodeId, stage, "PAUSED", draftLink);
      } else if (colKey === "DONE") {
        editorUpdateMyTask(
          episodeId,
          stage,
          "DONE",
          draftLink || `https://f.io/ep${epNo}-${stage}`
        );
      }
    } catch {
      // Ignore invalid drag payload
    } finally {
      setDraggingKey(null);
    }
  };

  // BM QC Kanban Drop Handler
  const handleBmDrop = (colKey: BmColKey, e: React.DragEvent) => {
    e.preventDefault();
    setBmDragOverCol(null);
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    try {
      const { episodeId } = JSON.parse(raw) as { episodeId: string };
      const ep = episodes.find((item) => item.id === episodeId);
      if (!ep) return;

      if (colKey === "WAITING_QC") {
        setEpisodeBmState(episodeId, null);
      } else if (colKey === "IN_REVIEW") {
        setEpisodeBmState(episodeId, "IN_REVIEW");
      } else if (colKey === "GREEN_APPROVED") {
        setEpisodeBmState(episodeId, null);
        bmReviewVideo(episodeId, "edit1", "APPROVE");
      } else if (colKey === "RED_FLAG") {
        setBmRemarkModal({
          episodeId: ep.id,
          epNo: ep.epNo,
          showName: getShowName(ep.showId),
          existingRemark: ep.qc1Remark || "",
          assignEditorId: ep.rev1EditorId || ep.edit1EditorId || "",
        });
      }
    } catch {
      // Ignore invalid drag payload
    } finally {
      setDraggingKey(null);
    }
  };

  const renderBmCard = (ep: EpisodeTask) => {
    const editor = getUserById(ep.edit1EditorId);
    const revEditor = getUserById(ep.rev1EditorId);
    const localState = bmReviewStatus[ep.id];
    const isDragging = draggingKey === `bm-${ep.id}`;
    const isApproved =
      ep.edit1LinkColor === "GREEN" || ep.uploadStatus === "YES";
    const isRed = ep.edit1LinkColor === "RED" || ep.edit1Status === "FLAG";

    return (
      <div
        key={ep.id}
        draggable={layout === "BOARD"}
        onDragStart={(e) => {
          setDraggingKey(`bm-${ep.id}`);
          e.dataTransfer.setData(
            "application/json",
            JSON.stringify({ episodeId: ep.id })
          );
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDraggingKey(null);
          setBmDragOverCol(null);
        }}
        className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
          layout === "BOARD" ? "cursor-grab active:cursor-grabbing" : ""
        } ${
          isDragging
            ? "scale-[0.98] border-[#5B5FC7] opacity-50 shadow-lg"
            : isRed
            ? "border-rose-200 hover:border-rose-300 hover:shadow-md"
            : isApproved
            ? "border-emerald-200 hover:border-emerald-300 hover:shadow-md"
            : "border-slate-200/90 hover:border-[#5B5FC7]/40 hover:shadow-md"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {layout === "BOARD" && (
              <GripVertical className="h-3.5 w-3.5 text-slate-300" />
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isApproved
                  ? "bg-emerald-600 text-white"
                  : isRed
                  ? "bg-rose-600 text-white"
                  : localState === "PAUSED"
                  ? "bg-amber-500 text-white"
                  : localState === "IN_REVIEW"
                  ? "bg-sky-600 text-white"
                  : "bg-[#5B5FC7] text-white"
              }`}
            >
              {isApproved
                ? "Approved"
                : isRed
                ? "Red Remark"
                : localState === "PAUSED"
                ? "QC Paused"
                : localState === "IN_REVIEW"
                ? "Reviewing"
                : "QC · 0.5"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerEpisodeId(ep.id)}
              className="flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-[#EEF2FF] hover:text-[#5B5FC7]"
              title="Open Episode QC Thread"
            >
              <MessageSquare className="h-3 w-3" />
              {comments.filter((c) => c.episodeId === ep.id).length}
            </button>
            <span className="font-mono text-[11px] text-slate-400">
              #{ep.taskId}
            </span>
          </div>
        </div>

        <h3 className="mt-2 text-sm font-bold text-slate-900">
          {getShowName(ep.showId)} — EP {ep.epNo}
        </h3>

        {/* Editor & Jr hint */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
          <span>Editor:</span>
          <span className="font-semibold text-slate-900">
            {editor ? editor.name : "Unassigned"}
          </span>
          {editor?.seniority === "Junior" && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800">
              Jr
            </span>
          )}
          {revEditor && (
            <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              Rev: {revEditor.name}
              {revEditor.seniority === "Junior" ? " (Jr)" : ""}
            </span>
          )}
        </div>

        {/* Submitted Link Pill */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
          {ep.edit1Link ? (
            <a
              href={ep.edit1Link}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                isApproved
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : isRed
                  ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "bg-[#EEF2FF] text-[#5B5FC7] hover:bg-indigo-100"
              }`}
            >
              <Link2 className="h-3 w-3" /> Open Edited Video{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="text-[11px] italic text-slate-400">
              No video link submitted yet
            </span>
          )}
          {ep.rev1Link && (
            <a
              href={ep.rev1Link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Changes Link <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {ep.qc1Remark && (
          <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
            <strong>Remark:</strong> {ep.qc1Remark}
          </div>
        )}

        {/* BM Action Controls: Start / Pause / Green Approve / Red Remark */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          {!isApproved && localState !== "IN_REVIEW" && (
            <button
              type="button"
              onClick={() => setEpisodeBmState(ep.id, "IN_REVIEW")}
              className="flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
            >
              <PlayCircle className="h-3 w-3" />{" "}
              {localState === "PAUSED" ? "Resume" : "Start QC"}
            </button>
          )}
          {!isApproved && localState === "IN_REVIEW" && (
            <button
              type="button"
              onClick={() => setEpisodeBmState(ep.id, "PAUSED")}
              className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100"
            >
              <PauseCircle className="h-3 w-3" /> Pause
            </button>
          )}
          {!isApproved && (
            <button
              type="button"
              onClick={() => {
                setEpisodeBmState(ep.id, null);
                bmReviewVideo(ep.id, "edit1", "APPROVE");
              }}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3 w-3" /> Green
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setBmRemarkModal({
                episodeId: ep.id,
                epNo: ep.epNo,
                showName: getShowName(ep.showId),
                existingRemark: ep.qc1Remark || "",
                assignEditorId: ep.rev1EditorId || ep.edit1EditorId || "",
              })
            }
            className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
          >
            <XCircle className="h-3 w-3" /> Red Remark
          </button>
        </div>
      </div>
    );
  };

  const renderEditorCard = (item: QueueItem) => {
    const key = `${item.ep.id}-${item.stage}`;
    const draftLink =
      linkDrafts[key] !== undefined ? linkDrafts[key] : item.link;
    const isDragging = draggingKey === key;

    const stagePill =
      item.stage === "edit1"
        ? "bg-[#5B5FC7] text-white"
        : item.stage === "qc"
        ? "bg-sky-500 text-white"
        : "bg-rose-500 text-white";

    const stageLabel =
      item.stage === "edit1"
        ? item.weight >= 1.0
          ? "QC + Edit · 1.0"
          : "Edit Only · 0.5"
        : item.stage === "qc"
        ? "QC Only · 0.5"
        : item.stage === "rev1"
        ? "Revision · 0.5"
        : "Rev 2 · 0.5";

    return (
      <div
        key={key}
        draggable={layout === "BOARD"}
        onDragStart={(e) => {
          setDraggingKey(key);
          e.dataTransfer.setData(
            "application/json",
            JSON.stringify({
              episodeId: item.ep.id,
              stage: item.stage,
              epNo: item.ep.epNo,
            })
          );
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDraggingKey(null);
          setDragOverCol(null);
        }}
        className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
          layout === "BOARD" ? "cursor-grab active:cursor-grabbing" : ""
        } ${
          isDragging
            ? "scale-[0.98] border-[#5B5FC7] opacity-50 shadow-lg"
            : "border-slate-200/90 hover:border-[#5B5FC7]/40 hover:shadow-md"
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

        <h3 className="mt-2.5 text-sm font-bold text-slate-900">
          {getShowName(item.ep.showId)} — EP {item.ep.epNo}
        </h3>

        <div className="mt-1.5 flex items-center gap-3 text-[11px]">
          <a
            href={item.ep.rawVideoUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-medium text-[#5B5FC7] hover:underline"
          >
            Raw Video <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={item.ep.scriptUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 hover:underline"
          >
            Script <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {item.remark && (
          <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
            <strong>BM Remark:</strong> {item.remark}
          </div>
        )}

        {item.status === "FLAG" && item.ep.edit1FlagReason && (
          <div className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
            <strong>Flagged:</strong> {item.ep.edit1FlagReason}
          </div>
        )}

        {item.stage !== "qc" && (
          <div className="relative mt-3">
            <Link2 className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={draftLink}
              onChange={(e) =>
                setLinkDrafts((prev) => ({ ...prev, [key]: e.target.value }))
              }
              placeholder="Paste Frame.io / Drive link..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          {item.status !== "IN_PROGRESS" && item.status !== "DONE" && (
            <button
              type="button"
              onClick={() =>
                editorUpdateMyTask(
                  item.ep.id,
                  item.stage,
                  "IN_PROGRESS",
                  draftLink
                )
              }
              className="flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
            >
              <PlayCircle className="h-3 w-3" /> Start
            </button>
          )}
          {item.status === "IN_PROGRESS" && (
            <button
              type="button"
              onClick={() =>
                editorUpdateMyTask(item.ep.id, item.stage, "PAUSED", draftLink)
              }
              className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100"
            >
              <PauseCircle className="h-3 w-3" /> Pause
            </button>
          )}
          {item.status !== "DONE" && (
            <button
              type="button"
              onClick={() =>
                editorUpdateMyTask(
                  item.ep.id,
                  item.stage,
                  "DONE",
                  draftLink || `https://f.io/ep${item.ep.epNo}-${item.stage}`
                )
              }
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3 w-3" /> Done
            </button>
          )}
          {item.stage !== "qc" && item.status !== "DONE" && (
            <button
              type="button"
              onClick={() => {
                setFlagModal({
                  episodeId: item.ep.id,
                  epNo: item.ep.epNo,
                  stage: item.stage as "edit1" | "rev1" | "rev2",
                });
                setFlagReason("");
              }}
              className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
            >
              <Flag className="h-3 w-3" /> Flag
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title={
        boardMode === "BM_QC" ? "Daily Tasks — QC Review Board" : "Daily Tasks"
      }
      subtitle={
        boardMode === "BM_QC"
          ? "Start, pause, approve (Green), or mark Red remarks on submitted videos — syncs live with the Sheet"
          : "Drag and drop tiles across columns — updates sync live with Brand Managers"
      }
      allowedRoles={["editor", "bm", "admin"]}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {/* Role Mode Switcher for BM / Admin */}
          {isManager && (
            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBoardMode("BM_QC")}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                  boardMode === "BM_QC"
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> QC Review (
                {bmQcEpisodes.length})
              </button>
              <button
                type="button"
                onClick={() => setBoardMode("MY_EDIT")}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                  boardMode === "MY_EDIT"
                    ? "bg-[#5B5FC7] text-white"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                My Tasks ({myQueue.length})
              </button>
            </div>
          )}

          {/* Show filter for BM QC mode */}
          {boardMode === "BM_QC" && isManager && (
            <select
              value={selectedShowId}
              onChange={(e) => setSelectedShowId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#5B5FC7] focus:outline-none"
            >
              <option value="ALL">
                All Shows ({authorizedShows.length})
              </option>
              {authorizedShows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.tabName}
                </option>
              ))}
            </select>
          )}

          {/* Editor Request Task button */}
          {boardMode === "MY_EDIT" && (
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
                  : " QC"}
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
      {/* BM QC Review Kanban / List */}
      {boardMode === "BM_QC" && isManager ? (
        layout === "BOARD" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {bmColumns.map((col) => {
              const isOver = bmDragOverCol === col.key;
              return (
                <div
                  key={col.key}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (bmDragOverCol !== col.key) setBmDragOverCol(col.key);
                  }}
                  onDragLeave={() => {
                    if (bmDragOverCol === col.key) setBmDragOverCol(null);
                  }}
                  onDrop={(e) => handleBmDrop(col.key, e)}
                  className={`flex min-h-[260px] flex-col space-y-3 rounded-2xl p-2 transition ${
                    isOver
                      ? "bg-[#EEF2FF]/70 ring-2 ring-dashed ring-[#5B5FC7]"
                      : ""
                  }`}
                >
                  <div
                    className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 ${col.pillBg}`}
                  >
                    <span className="text-xs font-bold">{col.title}</span>
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${col.badgeBg}`}
                    >
                      {col.items.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-3">
                    {col.items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-center text-xs text-slate-400">
                        Drop a video card here
                      </div>
                    ) : (
                      col.items.slice(0, 40).map(renderBmCard)
                    )}
                    {col.items.length > 40 && (
                      <p className="text-center text-[11px] text-slate-400">
                        Showing first 40 of {col.items.length} — filter by Show
                        above to narrow down.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-3">
            {bmQcEpisodes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-400">
                No submitted videos waiting for QC in your authorized shows.
              </div>
            ) : (
              bmQcEpisodes.slice(0, 60).map(renderBmCard)
            )}
          </div>
        )
      ) : layout === "BOARD" ? (
        /* Editor Personal Kanban */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {editorColumns.map((col) => {
            const isOver = dragOverCol === col.key;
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
                className={`flex min-h-[260px] flex-col space-y-3 rounded-2xl p-2 transition ${
                  isOver
                    ? "bg-[#EEF2FF]/70 ring-2 ring-dashed ring-[#5B5FC7]"
                    : ""
                }`}
              >
                <div
                  className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 ${col.pillBg}`}
                >
                  <span className="text-xs font-bold">{col.title}</span>
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${col.badgeBg}`}
                  >
                    {col.items.length}
                  </span>
                </div>

                <div className="flex-1 space-y-3">
                  {col.items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-center text-xs text-slate-400">
                      Drop a task card here
                    </div>
                  ) : (
                    col.items.map(renderEditorCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-3">
          {myQueue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-400">
              No episodes currently assigned to your ID.
            </div>
          ) : (
            myQueue.map(renderEditorCard)
          )}
        </div>
      )}

      {/* Editor Red Flag Modal */}
      {flagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-600">
              Flag Episode {flagModal.epNo}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Marks the Sheet link RED, notifies your Brand Manager, and frees
              your daily bandwidth slot.
            </p>
            <textarea
              rows={3}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="Describe the raw file / edit issue..."
              className="mt-3 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-xs text-slate-900 focus:border-rose-400 focus:bg-white focus:outline-none"
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const key = `${flagModal.episodeId}-${flagModal.stage}`;
                  editorUpdateMyTask(
                    flagModal.episodeId,
                    flagModal.stage,
                    "FLAG",
                    linkDrafts[key],
                    flagReason.trim() || "Raw file / edit error"
                  );
                  setFlagModal(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm Red Flag
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BM Red Remark & Revision Re-assign Modal */}
      {bmRemarkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-600">
              Mark Red & Add Remark — {bmRemarkModal.showName} EP{" "}
              {bmRemarkModal.epNo}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Turns the Sheet link RED and assigns a revision task (0.5 weight).
            </p>

            <label className="mt-3 block text-[11px] font-semibold text-slate-700">
              QC Remark
            </label>
            <textarea
              rows={3}
              value={bmRemarkModal.existingRemark}
              onChange={(e) =>
                setBmRemarkModal((prev) =>
                  prev ? { ...prev, existingRemark: e.target.value } : null
                )
              }
              placeholder="e.g. Audio sync off at 01:12, subtitle spelling fix..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] p-3 text-xs text-slate-900 focus:border-rose-400 focus:bg-white focus:outline-none"
              autoFocus
            />

            <label className="mt-3 block text-[11px] font-semibold text-slate-700">
              Assign Revision Editor (Optional)
            </label>
            <select
              value={bmRemarkModal.assignEditorId}
              onChange={(e) =>
                setBmRemarkModal((prev) =>
                  prev ? { ...prev, assignEditorId: e.target.value } : null
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-800 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
            >
              <option value="">— Do not assign revision yet —</option>
              {assignableEditors.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                  {u.seniority === "Junior" ? " · Jr" : ""} ({u.editorId})
                </option>
              ))}
            </select>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBmRemarkModal(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setEpisodeBmState(bmRemarkModal.episodeId, null);
                  bmReviewVideo(
                    bmRemarkModal.episodeId,
                    "edit1",
                    "REMARK",
                    bmRemarkModal.existingRemark.trim() ||
                      "Changes requested in QC",
                    bmRemarkModal.assignEditorId || null
                  );
                  setBmRemarkModal(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Mark Red & Notify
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
