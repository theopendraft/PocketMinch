"use client";

import React, { useMemo, useState } from "react";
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

export default function MyTasksPage() {
  const {
    currentUser,
    episodes,
    shows,
    comments,
    bandwidths,
    editorUpdateMyTask,
    requestNextTask,
  } = useApexStore();
  const [layout, setLayout] = useState<"BOARD" | "LIST">("BOARD");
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

  const myBandwidth = useMemo(
    () => bandwidths.find((b) => b.editor.id === currentUser?.id),
    [bandwidths, currentUser]
  );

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
        items.push({
          ep,
          stage: "edit1",
          weight: 1.0,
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

  const getShowName = (showId: string) =>
    shows.find((s) => s.id === showId)?.tabName || "Show";

  const columns: Array<{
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
      items: myQueue.filter((i) => i.status === "PAUSED" || i.status === "FLAG"),
    },
    {
      key: "DONE",
      title: "Completed",
      pillBg: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      badgeBg: "bg-emerald-500 text-white",
      items: myQueue.filter((i) => i.status === "DONE"),
    },
  ];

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

  const renderCard = (item: QueueItem) => {
    const key = `${item.ep.id}-${item.stage}`;
    const draftLink = linkDrafts[key] !== undefined ? linkDrafts[key] : item.link;
    const isDragging = draggingKey === key;

    const stagePill =
      item.stage === "edit1"
        ? "bg-[#5B5FC7] text-white"
        : item.stage === "qc"
        ? "bg-sky-500 text-white"
        : "bg-rose-500 text-white";

    const stageLabel =
      item.stage === "edit1"
        ? "1st Edit · 1.0"
        : item.stage === "qc"
        ? "QC Check · 0.5"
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
                editorUpdateMyTask(item.ep.id, item.stage, "IN_PROGRESS", draftLink)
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
      title="Daily Tasks"
      subtitle="Drag and drop tiles across columns — updates sync live with Brand Managers"
      allowedRoles={["editor"]}
      headerRight={
        <div className="flex items-center gap-2">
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

          {myBandwidth && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
              <span className="hidden text-slate-500 sm:inline">Daily Target:</span>
              <span
                className={`font-mono font-bold ${
                  myBandwidth.status === "over_target"
                    ? "text-rose-600"
                    : myBandwidth.status === "target_met"
                    ? "text-emerald-600"
                    : "text-[#5B5FC7]"
                }`}
              >
                {myBandwidth.totalDailyLoad.toFixed(1)} /{" "}
                {myBandwidth.capacity.toFixed(1)}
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((col) => {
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
                    col.items.map(renderCard)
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
            myQueue.map(renderCard)
          )}
        </div>
      )}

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
      <EpisodeDrawer
        episodeId={drawerEpisodeId}
        onClose={() => setDrawerEpisodeId(null)}
      />
    </AppShell>
  );
}
