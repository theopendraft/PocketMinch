import { NextRequest, NextResponse } from "next/server";
import {
  extractSpreadsheetId,
  fetchWorkbookFromGoogleSheets,
  getPublicShareEmail,
  getServiceAccountConfig,
  initializeEmptyTabWithTemplate,
} from "@/lib/googleSheetsApi";
import { ConnectedWorkbook, EpisodeTask, ShowTab, UserProfile } from "@/types/apex";
import { SEED_USERS } from "@/lib/seedData";

function normalizeName(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchUserId(rawName: string, users: UserProfile[]): string | null {
  const clean = normalizeName(rawName);
  if (!clean) return null;
  const exact = users.find(
    (u) =>
      normalizeName(u.name) === clean ||
      normalizeName(u.sheetAlias) === clean ||
      normalizeName(u.editorId) === clean
  );
  if (exact) return exact.id;
  // Partial first-name match (e.g. "Sahil" -> "Sahil B")
  const partial = users.find(
    (u) =>
      normalizeName(u.name).startsWith(clean) ||
      clean.startsWith(normalizeName(u.name))
  );
  return partial ? partial.id : null;
}

function normalizeStageStatus(
  raw: string,
  hasEditor: boolean,
  hasLink: boolean
): EpisodeTask["edit1Status"] {
  const s = raw.trim().toUpperCase();
  if (s === "DONE" || s === "COMPLETED") return "DONE";
  if (s.includes("FLAG")) return "FLAG";
  if (s.includes("PAUSE")) return "PAUSED";
  if (s.includes("PROGRESS") || s === "WIP") return "IN_PROGRESS";
  if (hasLink) return "DONE";
  if (hasEditor) return "ASSIGNED";
  return "UNASSIGNED";
}

function normalizeRevStatus(
  rawLink: string,
  hasEditor: boolean
): EpisodeTask["rev1Status"] {
  if (rawLink.trim()) return "DONE";
  if (hasEditor) return "ASSIGNED";
  return "NONE";
}

/**
 * GET /api/sheets/connect
 * Returns Service Account configuration status & share email for the 2-step UI.
 */
export async function GET() {
  const cfg = getServiceAccountConfig();
  return NextResponse.json({
    configured: Boolean(cfg),
    shareEmail: getPublicShareEmail(),
  });
}

/**
 * POST /api/sheets/connect
 * Connects a Google Sheet URL via Google Sheets API v4 (zero Apps Script needed).
 * Reads all tabs and returns parsed ConnectedWorkbook, ShowTabs, and EpisodeTasks.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const sheetUrl = String(body.sheetUrl || "").trim();
    const ownerBmId = String(body.ownerBmId || "u-akram");
    const users: UserProfile[] =
      Array.isArray(body.users) && body.users.length > 0
        ? body.users
        : SEED_USERS;

    const spreadsheetId = extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Please paste a valid Google Sheets URL (e.g. https://docs.google.com/spreadsheets/d/.../edit).",
        },
        { status: 400 }
      );
    }

    const payload = await fetchWorkbookFromGoogleSheets(spreadsheetId);
    const nowIso = new Date().toISOString();
    const workbookId = `wb-${spreadsheetId.slice(0, 12)}`;

    const workbook: ConnectedWorkbook = {
      id: workbookId,
      spreadsheetId,
      sheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      title: payload.title,
      archived: false,
      connectedAt: nowIso,
      lastSyncedAt: nowIso,
    };

    const shows: ShowTab[] = [];
    const episodes: EpisodeTask[] = [];
    let initializedEmptyTabs = 0;

    for (const tab of payload.tabs) {
      // If the tab is completely blank (brand-new Google Sheet), stamp the 19-column PocketMinch template onto it!
      if (tab.rows.length === 0) {
        await initializeEmptyTabWithTemplate(
          spreadsheetId,
          tab.sheetId,
          tab.title
        );
        initializedEmptyTabs += 1;
        shows.push({
          id: `show-${spreadsheetId.slice(0, 8)}-${tab.sheetId}`,
          brandName: payload.title,
          tabName: tab.title,
          targetEpisodes: 20,
          ownerBmId,
          priority: "MEDIUM",
          workbookId,
          spreadsheetId,
          sheetGid: tab.sheetId,
        });
        continue;
      }

      // Find header row (usually row 1 or 2 containing "EP" or "Task")
      let headerIdx = -1;
      for (let i = 0; i < Math.min(5, tab.rows.length); i++) {
        const joined = tab.rows[i].values.join(" ").toLowerCase();
        if (
          joined.includes("ep no") ||
          joined.includes("task id") ||
          joined.includes("raw video") ||
          joined.includes("editor")
        ) {
          headerIdx = i;
          break;
        }
      }

      // Skip non-episode tabs (e.g. Instructions, Dashboard, Summary)
      if (headerIdx === -1) continue;

      const showId = `show-${spreadsheetId.slice(0, 8)}-${tab.sheetId}`;
      const dataRows = tab.rows.slice(headerIdx + 1);
      const tabEpisodes: EpisodeTask[] = [];

      for (const row of dataRows) {
        const c = row.values;
        const epNo = (c[0] || "").trim();
        const taskId = (c[1] || "").trim();
        if (!epNo && !taskId) continue;

        const remarksRaw = (c[2] || "").trim().toUpperCase();
        const rawVideoUrl = (c[3] || "").trim();
        const scriptUrl = (c[4] || "").trim();
        const initialQcBy = (c[5] || "").trim();
        const initialQcStatus = (c[6] || "").trim() || "Pending";
        const edit1EditorName = (c[7] || "").trim();
        const edit1StatusRaw = (c[8] || "").trim();
        const edit1Link = (c[9] || "").trim();
        const qc1By = (c[10] || "").trim();
        const rev1EditorName = (c[11] || "").trim();
        const rev1Link = (c[12] || "").trim();
        const rev2InputLink = (c[13] || "").trim();
        const qc2By = (c[14] || "").trim();
        const rev2EditorName = (c[15] || "").trim();
        const rev2Link = (c[16] || "").trim();
        const uploadStatusRaw = (c[17] || "").trim().toUpperCase();
        const uploadedByName = (c[18] || "").trim();

        const qcEditorId = matchUserId(initialQcBy, users);
        const edit1EditorId = matchUserId(edit1EditorName, users);
        const rev1EditorId = matchUserId(rev1EditorName, users);
        const rev2EditorId = matchUserId(rev2EditorName, users);
        const uploadedById = matchUserId(uploadedByName, users);

        const edit1Status = normalizeStageStatus(
          edit1StatusRaw,
          Boolean(edit1EditorId),
          Boolean(edit1Link)
        );
        const rev1Status = normalizeRevStatus(rev1Link, Boolean(rev1EditorId));
        const rev2Status = normalizeRevStatus(rev2Link, Boolean(rev2EditorId));
        const uploadStatus: EpisodeTask["uploadStatus"] =
          uploadStatusRaw === "YES" || uploadStatusRaw === "DONE"
            ? "YES"
            : "PENDING";

        let remarks: EpisodeTask["remarks"] = "UNASSIGNED";
        if (remarksRaw.includes("COMPLET") || uploadStatus === "YES") {
          remarks = "COMPLETED";
        } else if (remarksRaw.includes("FLAG") || edit1Status === "FLAG") {
          remarks = "FLAGGED";
        } else if (edit1EditorId || edit1Status !== "UNASSIGNED") {
          remarks = "IN_PROGRESS";
        }

        const edit1LinkColor: EpisodeTask["edit1LinkColor"] =
          edit1Status === "FLAG"
            ? "RED"
            : uploadStatus === "YES" && !rev1Link
            ? "GREEN"
            : rev1EditorId || rev1Link
            ? "RED"
            : "NONE";

        const rev1LinkColor: EpisodeTask["rev1LinkColor"] = rev1Link
          ? uploadStatus === "YES"
            ? "GREEN"
            : "NONE"
          : "NONE";

        tabEpisodes.push({
          id: `ep-${spreadsheetId.slice(0, 8)}-${tab.sheetId}-${taskId || row.rowNumber}`,
          showId,
          sheetRowNumber: row.rowNumber,
          epNo: epNo || String(row.rowNumber - 1),
          taskId: taskId || `ROW-${row.rowNumber}`,
          remarks,
          rawVideoUrl,
          scriptUrl,
          initialQcBy,
          qcEditorId,
          initialQcStatus,
          edit1EditorId,
          edit1Status,
          edit1Link,
          edit1LinkColor,
          qc1By,
          rev1EditorId,
          rev1Status,
          rev1Link,
          rev1LinkColor,
          rev2InputLink,
          qc2By,
          rev2EditorId,
          rev2Status,
          rev2Link,
          rev2LinkColor: "NONE",
          uploadStatus,
          uploadedById,
          updatedAt: nowIso,
          lastSyncedAt: nowIso,
        });
      }

      shows.push({
        id: showId,
        brandName: payload.title,
        tabName: tab.title,
        targetEpisodes: Math.max(tabEpisodes.length, 20),
        ownerBmId,
        priority: "MEDIUM",
        workbookId,
        spreadsheetId,
        sheetGid: tab.sheetId,
      });

      episodes.push(...tabEpisodes);
    }

    return NextResponse.json({
      ok: true,
      workbook,
      shows,
      episodes,
      message:
        initializedEmptyTabs > 0 && episodes.length === 0
          ? `Connected "${payload.title}" — stamped the 19-column PocketMinch template onto ${initializedEmptyTabs} empty tab(s). Ready to add episodes!`
          : `Connected "${payload.title}" — ${shows.length} show tab(s), ${episodes.length} episode(s).`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to connect Google Sheet";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
