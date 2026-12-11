import { EditorBandwidth, EpisodeTask, UserProfile } from "@/types/apex";

export const WEIGHT_EDIT_ONLY = 0.5;
export const WEIGHT_QC_ONLY = 0.5;
export const WEIGHT_QC_AND_EDIT = 1.0;
export const WEIGHT_REVISION = 0.5;
// Default weight for soft-cap check when assigning a new 1st Edit
export const WEIGHT_EDIT1 = 0.5;

const ACTIVE_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS", "PAUSED"]);

export function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isoToLocalDateStr(iso?: string): string {
  if (!iso) return "";
  // If already a plain YYYY-MM-DD date string, return as-is
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function matchesMemberName(raw: string | undefined, member: UserProfile): boolean {
  if (!raw) return false;
  const clean = raw.trim().toLowerCase();
  if (!clean) return false;
  return (
    clean === member.name.trim().toLowerCase() ||
    clean === member.sheetAlias.trim().toLowerCase() ||
    clean === member.editorId.trim().toLowerCase()
  );
}

/**
 * Returns true if a completed task belongs to the member's CURRENT daily shift:
 * - Completed on today's local date (using local timezone, not UTC), AND
 * - If the member ended their shift today (via EOD / End Shift), completed AFTER lastShiftEndedAt.
 */
function isCompletedInCurrentShift(
  ep: EpisodeTask,
  member: UserProfile,
  todayStr: string,
  preferReviewedAt = false
): boolean {
  const refIso = preferReviewedAt
    ? ep.reviewedAt || ep.updatedAt
    : ep.updatedAt;
  const localRefDate = isoToLocalDateStr(refIso);
  const compDate = ep.completedDate || localRefDate;
  if (compDate !== todayStr && localRefDate !== todayStr) return false;
  if (member.lastShiftEndedAt && refIso <= member.lastShiftEndedAt) {
    return false;
  }
  return true;
}

/**
 * Computes Daily Expected Output Bandwidth & Efficiency for every active team member.
 *
 * Shift & Stack Rule:
 * - Pending/Active tasks (ASSIGNED, IN_PROGRESS, PAUSED) ALWAYS stay in the stack (carry over across shifts).
 * - Completed tasks count ONLY for today's active shift and reset to 0 on a new day or after "Submit EOD & End Shift".
 * - Edit only = 0.5 | QC only = 0.5 | QC + Edit (same person) = 1.0 | Revision = 0.5
 * - Flagged tasks do NOT count against the editor.
 */
export function calculateEditorBandwidths(
  users: UserProfile[],
  episodes: EpisodeTask[]
): EditorBandwidth[] {
  const todayStr = getLocalTodayStr();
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
      const inCurrentShift = isCompletedInCurrentShift(ep, member, todayStr);

      // 1st Edit = 0.5
      if (ep.edit1EditorId === member.id) {
        if (ACTIVE_STATUSES.has(ep.edit1Status)) {
          activeEdit1Count += 1;
        } else if (ep.edit1Status === "DONE") {
          if (inCurrentShift) completedEdit1Count += 1;
          if (ep.edit1LinkColor === "GREEN") firstPassGreenCount += 1;
          else if (ep.edit1LinkColor === "RED") firstPassRedCount += 1;
        } else if (ep.edit1Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // QC = 0.5 (if same person also did 1st Edit, 0.5 + 0.5 = 1.0 total!)
      const isInitialQc =
        ep.qcEditorId === member.id ||
        matchesMemberName(ep.initialQcBy, member);
      const isFinalQc1 =
        matchesMemberName(ep.qc1By, member) &&
        (ep.edit1LinkColor === "GREEN" || ep.edit1LinkColor === "RED");
      const isFinalQc2 =
        matchesMemberName(ep.qc2By, member) &&
        (ep.rev1LinkColor === "GREEN" || ep.rev1LinkColor === "RED");

      if (isInitialQc) {
        if (ep.initialQcStatus === "Qc done" || ep.edit1Status === "DONE") {
          if (inCurrentShift) completedQcCount += 1;
        } else if (ep.initialQcStatus !== "FLAG") {
          activeQcCount += 1;
        }
      }
      if (isFinalQc1 && isCompletedInCurrentShift(ep, member, todayStr, true)) {
        completedQcCount += 1;
      }
      if (isFinalQc2 && isCompletedInCurrentShift(ep, member, todayStr, true)) {
        completedQcCount += 1;
      }

      // Revision 1 = 0.5
      if (ep.rev1EditorId === member.id) {
        if (ACTIVE_STATUSES.has(ep.rev1Status)) {
          activeRevCount += 1;
        } else if (ep.rev1Status === "DONE") {
          if (inCurrentShift) completedRevCount += 1;
        } else if (ep.rev1Status === "FLAG") {
          flaggedCount += 1;
        }
      }

      // Revision 2 = 0.5
      if (ep.rev2EditorId === member.id) {
        if (ACTIVE_STATUSES.has(ep.rev2Status)) {
          activeRevCount += 1;
        } else if (ep.rev2Status === "DONE") {
          if (inCurrentShift) completedRevCount += 1;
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
