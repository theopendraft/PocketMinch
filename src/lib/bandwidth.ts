import { EditorBandwidth, EpisodeTask, UserProfile } from "@/types/apex";

export const WEIGHT_EDIT1 = 1.0;
export const WEIGHT_REVISION = 0.5;
export const WEIGHT_QC = 0.5;

const ACTIVE_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS", "PAUSED"]);

/**
 * Computes Daily Expected Output Bandwidth & Efficiency for every active editor.
 *
 * Key rule:
 * - Bandwidth = Daily Expected Output (e.g., 4.0/day).
 * - Both ACTIVE and COMPLETED tasks count toward `totalDailyLoad` so completing
 *   4 videos shows `4.0 / 4.0` (Target Met) — and assigning a 5th shows `5.0 / 4.0`.
 * - FLAGGED tasks do NOT count against the editor (raw file errors free the slot).
 * - Weighting: 1st Edit = 1.0, Revision/Remark = 0.5, QC-only = 0.5.
 */
export function calculateEditorBandwidths(
  users: UserProfile[],
  episodes: EpisodeTask[]
): EditorBandwidth[] {
  // Include Editors, BMs, and editing Admins (dailyCapacity > 0) in team workload tracking
  const teamMembers = users.filter(
    (u) =>
      u.active &&
      (u.role === "editor" || u.role === "bm" || u.dailyCapacity > 0)
  );

  return teamMembers.map((editor) => {
    let activeEdit1Count = 0;
    let completedEdit1Count = 0;
    let activeRevCount = 0;
    let completedRevCount = 0;
    let activeQcCount = 0;
    let completedQcCount = 0;
    let flaggedCount = 0;
    let firstPassGreenCount = 0;
    let firstPassRedCount = 0;

    for (const ep of episodes) {
      // Stage 1: 1st Edit (1.0)
      if (ep.edit1EditorId === editor.id) {
        if (ACTIVE_STATUSES.has(ep.edit1Status)) {
          activeEdit1Count += 1;
        } else if (ep.edit1Status === "DONE") {
          completedEdit1Count += 1;
          if (ep.edit1LinkColor === "GREEN") firstPassGreenCount += 1;
          else if (ep.edit1LinkColor === "RED") firstPassRedCount += 1;
        } else if (ep.edit1Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // Stage 2: Revision 1 (0.5)
      if (ep.rev1EditorId === editor.id) {
        if (ACTIVE_STATUSES.has(ep.rev1Status)) {
          activeRevCount += 1;
        } else if (ep.rev1Status === "DONE") {
          completedRevCount += 1;
        } else if (ep.rev1Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // Stage 3: Revision 2 (0.5)
      if (ep.rev2EditorId === editor.id) {
        if (ACTIVE_STATUSES.has(ep.rev2Status)) {
          activeRevCount += 1;
        } else if (ep.rev2Status === "DONE") {
          completedRevCount += 1;
        } else if (ep.rev2Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // QC-only task (0.5) — count qcEditorId OR BM Final QC reviews (qc1By)
      const isAssignedQc =
        ep.qcEditorId === editor.id && ep.edit1EditorId !== editor.id;
      const isFinalQcByMember =
        editor.role === "bm" &&
        ep.qc1By.trim().toLowerCase() === editor.name.trim().toLowerCase();

      if (isAssignedQc) {
        if (ep.initialQcStatus === "Qc done") {
          completedQcCount += 1;
        } else {
          activeQcCount += 1;
        }
      } else if (isFinalQcByMember) {
        completedQcCount += 1;
      }
    }

    const activeLoad = Number(
      (
        activeEdit1Count * WEIGHT_EDIT1 +
        activeRevCount * WEIGHT_REVISION +
        activeQcCount * WEIGHT_QC
      ).toFixed(1)
    );
    const completedLoad = Number(
      (
        completedEdit1Count * WEIGHT_EDIT1 +
        completedRevCount * WEIGHT_REVISION +
        completedQcCount * WEIGHT_QC
      ).toFixed(1)
    );
    const totalDailyLoad = Number((activeLoad + completedLoad).toFixed(1));
    const capacity = editor.dailyCapacity;
    const remainingLoad = Number((capacity - totalDailyLoad).toFixed(1));
    const utilizationPct =
      capacity > 0 ? Math.round((totalDailyLoad / capacity) * 100) : 0;

    let status: EditorBandwidth["status"] = "on_track";
    if (totalDailyLoad > capacity) status = "over_target";
    else if (totalDailyLoad === capacity && capacity > 0) status = "target_met";
    else if (utilizationPct < 50) status = "under_target";

    const reviewedCount = firstPassGreenCount + firstPassRedCount;
    const firstPassApprovalPct =
      reviewedCount > 0
        ? Math.round((firstPassGreenCount / reviewedCount) * 100)
        : null;

    return {
      editor,
      activeEdit1Count,
      completedEdit1Count,
      activeRevCount,
      completedRevCount,
      activeQcCount,
      completedQcCount,
      activeLoad,
      completedLoad,
      totalDailyLoad,
      usedLoad: totalDailyLoad,
      capacity,
      remainingLoad,
      utilizationPct,
      status,
      completedTodayCount:
        completedEdit1Count + completedRevCount + completedQcCount,
      flaggedCount,
      firstPassGreenCount,
      firstPassRedCount,
      firstPassApprovalPct,
    };
  });
}

/**
 * Checks if assigning a task of `stageWeight` (1.0 or 0.5) to `targetEditorId`
 * will exceed their daily expected output cap, and suggests available editors
 * prioritizing those whose manual status is "available" and have remaining capacity.
 */
export function checkAllocationWarning(
  bandwidths: EditorBandwidth[],
  targetEditorId: string,
  stageWeight: number
): {
  wouldExceed: boolean;
  projectedLoad: number;
  capacity: number;
  targetName: string;
  targetPresence: string;
  suggestions: EditorBandwidth[];
} | null {
  const target = bandwidths.find((b) => b.editor.id === targetEditorId);
  if (!target) return null;

  const projectedLoad = Number((target.totalDailyLoad + stageWeight).toFixed(1));
  const wouldExceed = projectedLoad > target.capacity;

  const suggestions = bandwidths
    .filter(
      (b) =>
        b.editor.id !== targetEditorId &&
        b.editor.presenceStatus !== "offline" &&
        (b.remainingLoad >= stageWeight || b.editor.presenceStatus === "available")
    )
    .sort((a, b) => {
      // Prioritize Available presence + most remaining capacity
      const aAvail = a.editor.presenceStatus === "available" ? 1 : 0;
      const bAvail = b.editor.presenceStatus === "available" ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;
      return b.remainingLoad - a.remainingLoad;
    })
    .slice(0, 3);

  return {
    wouldExceed,
    projectedLoad,
    capacity: target.capacity,
    targetName: `${target.editor.name} (${target.editor.editorId})`,
    targetPresence: target.editor.presenceStatus,
    suggestions,
  };
}
