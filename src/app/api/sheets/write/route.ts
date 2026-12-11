import { NextRequest, NextResponse } from "next/server";
import {
  getServiceAccountConfig,
  writeEpisodeToGoogleSheet,
} from "@/lib/googleSheetsApi";
import { EpisodeTask, UserProfile } from "@/types/apex";

/**
 * POST /api/sheets/write
 * Instant write-back from PocketMinch to Google Sheets API v4.
 * Matches row by Task ID (Col B) or EP NO (Col A) so rows never mismatch,
 * and applies Green/Red cell background colors automatically!
 */
export async function POST(req: NextRequest) {
  try {
    if (!getServiceAccountConfig()) {
      return NextResponse.json({
        ok: false,
        skipped: true,
        reason: "Google Service Account not configured",
      });
    }

    const body = await req.json().catch(() => ({}));
    const spreadsheetId = String(body.spreadsheetId || "").trim();
    const tabName = String(body.tabName || "").trim();
    const taskId = body.taskId ? String(body.taskId) : undefined;
    const epNo = body.epNo ? String(body.epNo) : undefined;
    const fallbackRowNumber =
      typeof body.fallbackRowNumber === "number"
        ? body.fallbackRowNumber
        : undefined;
    const patch: Partial<EpisodeTask> = body.patch || {};
    const users: UserProfile[] = Array.isArray(body.users) ? body.users : [];

    if (
      !spreadsheetId ||
      !/^[a-zA-Z0-9-_]{20,120}$/.test(spreadsheetId) ||
      !tabName ||
      tabName.length > 100
    ) {
      return NextResponse.json(
        { ok: false, error: "Valid spreadsheetId and tabName are required" },
        { status: 400 }
      );
    }

    const resolveName = (userId: string | null | undefined): string => {
      if (!userId) return "";
      const u = users.find((item) => item.id === userId);
      return u ? u.sheetAlias || u.name : "";
    };

    const cellUpdates: Record<number, string> = {};
    const colorUpdates: Record<number, "GREEN" | "RED" | "NONE"> = {};

    // Map EpisodeTask fields to exact Sheet Columns A (0) through S (18)
    if (patch.epNo !== undefined) cellUpdates[0] = patch.epNo;
    if (patch.taskId !== undefined) cellUpdates[1] = patch.taskId;
    if (patch.remarks !== undefined) cellUpdates[2] = patch.remarks;
    if (patch.rawVideoUrl !== undefined) cellUpdates[3] = patch.rawVideoUrl;
    if (patch.scriptUrl !== undefined) cellUpdates[4] = patch.scriptUrl;
    if (patch.initialQcBy !== undefined) cellUpdates[5] = patch.initialQcBy;
    if (patch.qcEditorId !== undefined && patch.initialQcBy === undefined) {
      cellUpdates[5] = resolveName(patch.qcEditorId);
    }
    if (patch.initialQcStatus !== undefined)
      cellUpdates[6] = patch.initialQcStatus;
    if (patch.edit1EditorId !== undefined) {
      cellUpdates[7] = resolveName(patch.edit1EditorId);
    }
    if (patch.edit1Status !== undefined) cellUpdates[8] = patch.edit1Status;
    if (patch.edit1Link !== undefined) cellUpdates[9] = patch.edit1Link;
    if (patch.edit1LinkColor !== undefined) {
      colorUpdates[9] = patch.edit1LinkColor;
    }
    if (patch.qc1By !== undefined) cellUpdates[10] = patch.qc1By;
    if (patch.rev1EditorId !== undefined) {
      cellUpdates[11] = resolveName(patch.rev1EditorId);
    }
    if (patch.rev1Link !== undefined) cellUpdates[12] = patch.rev1Link;
    if (patch.rev1LinkColor !== undefined) {
      colorUpdates[12] = patch.rev1LinkColor;
    }
    if (patch.rev2InputLink !== undefined) cellUpdates[13] = patch.rev2InputLink;
    if (patch.qc2By !== undefined) cellUpdates[14] = patch.qc2By;
    if (patch.rev2EditorId !== undefined) {
      cellUpdates[15] = resolveName(patch.rev2EditorId);
    }
    if (patch.rev2Link !== undefined) cellUpdates[16] = patch.rev2Link;
    if (patch.uploadStatus !== undefined) {
      cellUpdates[17] = patch.uploadStatus === "YES" ? "YES" : "";
    }
    if (patch.uploadedById !== undefined) {
      cellUpdates[18] = resolveName(patch.uploadedById);
    }

    if (
      Object.keys(cellUpdates).length === 0 &&
      Object.keys(colorUpdates).length === 0
    ) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const result = await writeEpisodeToGoogleSheet({
      spreadsheetId,
      tabName,
      taskId,
      epNo,
      fallbackRowNumber,
      cellUpdates,
      colorUpdates,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Google Sheet write-back failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
