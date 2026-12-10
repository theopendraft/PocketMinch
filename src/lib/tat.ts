import { EditorBandwidth, EpisodeTask, ShowPriority, ShowTab } from "@/types/apex";
import { WEIGHT_EDIT1 } from "@/lib/bandwidth";

/**
 * Returns how many hours an active/pending episode has been sitting in its current stage.
 * Returns null if episode is already Uploaded or Unassigned.
 */
export function getEpisodeAgingHours(ep: EpisodeTask): number | null {
  if (ep.uploadStatus === "YES") return null;
  if (!ep.edit1EditorId && ep.edit1Status === "UNASSIGNED") return null;

  const nowMs = Date.now();
  let refIso: string | undefined;

  // Waiting for BM QC review (edit1 is DONE but not marked Green/Red yet)
  if (ep.edit1Status === "DONE" && ep.edit1LinkColor === "NONE") {
    refIso = ep.submittedAt || ep.updatedAt;
  } else if (
    ep.edit1Status === "ASSIGNED" ||
    ep.edit1Status === "IN_PROGRESS" ||
    ep.edit1Status === "PAUSED"
  ) {
    refIso = ep.assignedAt || ep.updatedAt;
  } else if (ep.rev1Status === "ASSIGNED" || ep.rev1Status === "IN_PROGRESS") {
    refIso = ep.reviewedAt || ep.updatedAt;
  }

  if (!refIso) return null;
  const diffMs = nowMs - new Date(refIso).getTime();
  if (diffMs <= 0) return 0;
  return Math.round(diffMs / (1000 * 60 * 60));
}

export function getAgingBadge(ep: EpisodeTask): {
  label: string;
  severity: "amber" | "red";
} | null {
  const hrs = getEpisodeAgingHours(ep);
  if (hrs === null || hrs < 12) return null;
  const stageHint =
    ep.edit1Status === "DONE" && ep.edit1LinkColor === "NONE"
      ? "In QC"
      : "Editing";
  if (hrs >= 24) {
    return { label: `${stageHint} · ${hrs}h`, severity: "red" };
  }
  return { label: `${stageHint} · ${hrs}h`, severity: "amber" };
}

/**
 * Computes studio-wide average Edit TAT (Assigned -> Submitted) and
 * average BM QC Review TAT (Submitted -> Reviewed) in hours.
 */
export function computeStudioTat(episodes: EpisodeTask[]): {
  avgEditHours: number | null;
  avgQcHours: number | null;
  overdueCount: number;
} {
  let editSum = 0;
  let editCount = 0;
  let qcSum = 0;
  let qcCount = 0;
  let overdueCount = 0;

  for (const ep of episodes) {
    if (ep.assignedAt && ep.submittedAt) {
      const h =
        (new Date(ep.submittedAt).getTime() - new Date(ep.assignedAt).getTime()) /
        (1000 * 60 * 60);
      if (h >= 0) {
        editSum += h;
        editCount += 1;
      }
    }
    if (ep.submittedAt && ep.reviewedAt) {
      const h =
        (new Date(ep.reviewedAt).getTime() - new Date(ep.submittedAt).getTime()) /
        (1000 * 60 * 60);
      if (h >= 0) {
        qcSum += h;
        qcCount += 1;
      }
    }
    const aging = getEpisodeAgingHours(ep);
    if (aging !== null && aging >= 24) overdueCount += 1;
  }

  return {
    avgEditHours: editCount > 0 ? Number((editSum / editCount).toFixed(1)) : null,
    avgQcHours: qcCount > 0 ? Number((qcSum / qcCount).toFixed(1)) : null,
    overdueCount,
  };
}

export interface AutoAssignProposal {
  episodeId: string;
  showId: string;
  showName: string;
  showPriority: ShowPriority;
  epNo: string;
  taskId: string;
  editorId: string;
  editorName: string;
  editorTag: string;
  editorSeniority?: "Senior" | "Junior";
  loadBefore: number;
  loadAfter: number;
  capacity: number;
}

const PRIORITY_RANK: Record<ShowPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

/**
 * Smart Auto-Assign Planner:
 * Sorts unassigned episodes by Show Priority (HIGH -> MEDIUM -> LOW) first,
 * then balances across Available editors with open daily capacity, always
 * picking the editor with the highest remaining capacity next.
 */
export function planSmartAutoAssign(
  unassignedEpisodes: EpisodeTask[],
  bandwidths: EditorBandwidth[],
  shows: ShowTab[] = []
): AutoAssignProposal[] {
  const pool = bandwidths
    .filter(
      (b) =>
        b.editor.role === "editor" &&
        b.editor.active &&
        b.editor.presenceStatus === "available" &&
        b.remainingLoad >= WEIGHT_EDIT1
    )
    .map((b) => ({
      editor: b.editor,
      used: b.totalDailyLoad,
      capacity: b.capacity,
    }));

  if (pool.length === 0) return [];

  const showMap = new Map(shows.map((s) => [s.id, s]));

  // Prioritize HIGH -> MEDIUM -> LOW shows, then sheet row order
  const prioritizedEpisodes = [...unassignedEpisodes].sort((a, b) => {
    const pA: ShowPriority = showMap.get(a.showId)?.priority || "MEDIUM";
    const pB: ShowPriority = showMap.get(b.showId)?.priority || "MEDIUM";
    if (PRIORITY_RANK[pA] !== PRIORITY_RANK[pB]) {
      return PRIORITY_RANK[pA] - PRIORITY_RANK[pB];
    }
    return a.sheetRowNumber - b.sheetRowNumber;
  });

  const proposals: AutoAssignProposal[] = [];

  for (const ep of prioritizedEpisodes) {
    // Pick available editor with most remaining capacity
    const eligible = pool
      .filter((p) => p.capacity - p.used >= WEIGHT_EDIT1)
      .sort((a, b) => b.capacity - b.used - (a.capacity - a.used));

    if (eligible.length === 0) break;

    const chosen = eligible[0];
    const before = chosen.used;
    const after = Number((chosen.used + WEIGHT_EDIT1).toFixed(1));
    chosen.used = after;

    const show = showMap.get(ep.showId);

    proposals.push({
      episodeId: ep.id,
      showId: ep.showId,
      showName: show?.tabName || "Show",
      showPriority: show?.priority || "MEDIUM",
      epNo: ep.epNo,
      taskId: ep.taskId,
      editorId: chosen.editor.id,
      editorName: chosen.editor.name,
      editorTag: chosen.editor.editorId,
      editorSeniority: chosen.editor.seniority,
      loadBefore: before,
      loadAfter: after,
      capacity: chosen.capacity,
    });
  }

  return proposals;
}
