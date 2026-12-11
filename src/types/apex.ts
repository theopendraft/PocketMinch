export type UserRole = "editor" | "bm" | "admin";

export type PresenceStatus = "available" | "busy" | "away" | "offline";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  editorId: string; // Unique short ID, e.g. "ED-01", "BM-01", "ADM-01"
  sheetAlias: string; // Normalized Sheet matching name, e.g. "Pankaj"
  role: UserRole;
  seniority?: "Senior" | "Junior";
  bandwidthLabel?: string; // e.g. "10/12" (Realistic / Animation)
  dailyCapacity: number; // Max daily expected output
  presenceStatus: PresenceStatus; // MS Teams-style manual status
  lastShiftEndedAt?: string; // ISO timestamp when member ended their shift (resets completed daily count while keeping pending stack)
  managedShowIds?: string[]; // Scopes which shows a BM owns/manages
  active: boolean;
}

export type StageStatus =
  | "UNASSIGNED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "PAUSED"
  | "FLAG"
  | "DONE";

export type RevisionStatus =
  | "NONE"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "PAUSED"
  | "FLAG"
  | "DONE";

export type LinkColor = "NONE" | "RED" | "GREEN";
export type UploadStatus = "PENDING" | "YES";
export type PipelineStage = "qc" | "edit1" | "rev1" | "rev2" | "upload";

export type ShowPriority = "HIGH" | "MEDIUM" | "LOW";

export interface ConnectedWorkbook {
  id: string;
  spreadsheetId: string;
  sheetUrl: string;
  title: string;
  archived?: boolean;
  connectedAt: string;
  lastSyncedAt?: string;
}

export interface ShowTab {
  id: string;
  brandName: string;
  tabName: string;
  targetEpisodes: number;
  ownerBmId: string;
  priority?: ShowPriority;
  workbookId?: string;
  spreadsheetId?: string;
  sheetGid?: number;
}

export interface EpisodeTask {
  id: string;
  showId: string;
  sheetRowNumber: number;

  // Cols A-E
  epNo: string;
  taskId: string;
  remarks: "COMPLETED" | "IN_PROGRESS" | "FLAGGED" | "UNASSIGNED";
  rawVideoUrl: string;
  scriptUrl: string;

  // Cols F-G (Initial QC — can be assigned to an editor as QC-only or same editor!)
  initialQcBy: string;
  qcEditorId?: string | null;
  initialQcStatus: string; // "Pending" | "IN_PROGRESS" | "Qc done"

  // Cols H-J (Stage 1: 1st Edit -> 1.0 slot)
  edit1EditorId: string | null;
  edit1Status: StageStatus;
  edit1Link: string;
  edit1LinkColor: LinkColor;
  edit1FlagReason?: string;

  // Cols K-M (Stage 2: BM Review / 1st Final QC & Revision 1 -> 0.5 slot)
  qc1By: string;
  qc1Remark?: string; // BM remark when marking 1st Link RED
  rev1EditorId: string | null;
  rev1Status: RevisionStatus;
  rev1Link: string;
  rev1LinkColor: LinkColor;
  rev1FlagReason?: string;

  // Cols N-Q (Stage 3: 2nd Final QC & Revision 2 -> 0.5 slot)
  rev2InputLink: string;
  qc2By: string;
  rev2EditorId: string | null;
  rev2Status: RevisionStatus;
  rev2Link: string;
  rev2LinkColor: LinkColor;

  // Cols R-S (Stage 4: Upload)
  uploadStatus: UploadStatus;
  uploadedById: string | null;

  // Phase 2: SLA / TAT Timestamps
  assignedAt?: string;
  submittedAt?: string;
  reviewedAt?: string;

  completedDate?: string; // YYYY-MM-DD for GitHub Activity Calendar & Date Picker
  updatedAt: string;
  lastSyncedAt?: string;
}

export interface EpisodeComment {
  id: string;
  episodeId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  timestampTag?: string; // e.g., "02:14"
  message: string;
  createdAt: string;
}

export interface TaskRequest {
  id: string;
  editorId: string;
  editorName: string;
  editorTag: string;
  note?: string;
  status: "pending" | "fulfilled";
  assignedEpSummary?: string;
  createdAt: string;
}

export interface TaskEvent {
  id: string;
  episodeId: string;
  epNo: string;
  showName: string;
  actorName: string;
  stage: PipelineStage | "sync";
  eventType:
    | "assigned"
    | "reallocated"
    | "status_changed"
    | "flagged"
    | "qc_approved"
    | "qc_rejected"
    | "link_submitted"
    | "uploaded"
    | "sheet_sync"
    | "team_change";
  summary: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  episodeId?: string;
  type: "assigned" | "reallocated" | "flagged" | "qc_remark" | "bandwidth_warning" | "eod";
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface EodSubmission {
  id: string;
  editorId: string;
  editorName: string;
  editorTag: string;
  submitterRole?: UserRole;
  logDate: string;
  edit1Completed: number;
  revCompleted: number;
  qcCompleted: number;
  bmQcReviewed?: number;
  flaggedCount: number;
  weightedPoints: number;
  notes: string;
  submittedAt: string;
}

export interface EditorBandwidth {
  editor: UserProfile;
  // Daily Expected Output tracking (Active + Completed today; Flagged excluded)
  activeEdit1Count: number;
  completedEdit1Count: number;
  activeRevCount: number;
  completedRevCount: number;
  activeQcCount: number;
  completedQcCount: number;
  activeLoad: number; // Currently open work
  completedLoad: number; // Completed today
  totalDailyLoad: number; // activeLoad + completedLoad (e.g., 4.0 / 4.0 or 5.0 / 4.0!)
  usedLoad: number; // Alias for totalDailyLoad so UI shows 4.0/4.0, 5.0/4.0
  capacity: number;
  remainingLoad: number;
  utilizationPct: number;
  status: "under_target" | "on_track" | "target_met" | "over_target";
  completedTodayCount: number;
  flaggedCount: number;
  // Efficiency metrics
  firstPassGreenCount: number;
  firstPassRedCount: number;
  firstPassApprovalPct: number | null;
}
