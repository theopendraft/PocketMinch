import { EditorBandwidth, EpisodeTask, UserProfile } from "@/types/apex";

export const WEIGHT_EDIT_ONLY = 0.5;
export const WEIGHT_QC_ONLY = 0.5;
export const WEIGHT_QC_AND_EDIT = 1.0;
export const WEIGHT_REVISION = 0.5;
// Default weight for soft-cap check when assigning a new 1st Edit
export const WEIGHT_EDIT1 = 0.5;

const ACTIVE_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS", "PAUSED"]);

/**
 * Computes Daily Expected Output Bandwidth & Efficiency for every active team member.
 *
 * Exact Weighting Rule:
 * - Edit only = 0.5
 * - QC only = 0.5
 * - QC + Edit (Prod) by the same person = 1.0 (0.5 + 0.5)
 * - Revision / Remarks (Rev 1 / Rev 2) = 0.5
 * - Flagged tasks do NOT count against the editor (raw file errors free the slot).
 */
export function calculateEditorBandwidths(
  users: UserProfile[],
  episodes: EpisodeTask[]
): EditorBandwidth[] {
  const teamMembers = users.filter(
    (u) =>
      u.active &&
      (u.role === "editor" || u.role === "bm" || u.dailyCapacity > 0)
  );

  return teamMembers.map((member) => {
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
      // 1st Edit = 0.5
      if (ep.edit1EditorId === member.id) {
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

      // QC = 0.5 (if same person also did 1st Edit, 0.5 + 0.5 = 1.0 total!)
      const isInitialQc =
        ep.qcEditorId === member.id ||
        (ep.initialQcBy &&
          ep.initialQcBy.trim().toLowerCase() === member.name.trim().toLowerCase());
      const isFinalQc =
        ep.qc1By &&
        ep.qc1By.trim().toLowerCase() === member.name.trim().toLowerCase();

      if (isInitialQc) {
        if (ep.initialQcStatus === "Qc done" || ep.edit1Status === "DONE") {
          completedQcCount += 1;
        } else {
          activeQcCount += 1;
        }
      } else if (isFinalQc) {
        completedQcCount += 1;
      }

      // Revision 1 = 0.5
      if (ep.rev1EditorId === member.id) {
        if (ACTIVE_STATUSES.has(ep.rev1Status)) {
          activeRevCount += 1;
        } else if (ep.rev1Status === "DONE") {
          completedRevCount += 1;
        } else if (ep.rev1Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // Revision 2 = 0.5
      if (ep.rev2EditorId === member.id) {
        if (ACTIVE_STATUSES.has(ep.rev2Status)) {
          activeRevCount += 1;
        } else if (ep.rev2Status === "DONE") {
          completedRevCount += 1;
        } else if (ep.rev2Status === "FLAG") {
          flaggedCount += 1;
        }
      }
    }

    const activeLoad = Number(
      (
        activeEdit1Count * WEIGHT_EDIT_ONLY +
        activeQcCount * WEIGHT_QC_ONLY +
        activeRevCount * WEIGHT_REVISION
      ).toFixed(1)
    );
    const completedLoad = Number(
      (
        completedEdit1Count * WEIGHT_EDIT_ONLY +
        completedQcCount * WEIGHT_QC_ONLY +
        completedRevCount * WEIGHT_REVISION
      ).toFixed(1)
    );
    const totalDailyLoad = Number((activeLoad + completedLoad).toFixed(1));
    const capacity = member.dailyCapacity;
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
      editor: member,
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
