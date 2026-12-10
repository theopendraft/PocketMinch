/**
 * ============================================================================
 * Apex Task Hub — Two-Way Google Sheets Sync (Google Apps Script)
 * Paste into Extensions -> Apps Script inside your "Apex Internal 2" Sheet.
 *
 * SETUP:
 * 1. Set APP_WEBHOOK_URL to your deployed Apex Task Hub URL
 *    (e.g., https://your-app.vercel.app/api/sync/sheet-webhook)
 * 2. Set WEBHOOK_SECRET to match SHEET_WEBHOOK_SECRET in your .env
 * 3. Add an Installable Trigger: Triggers -> Add Trigger ->
 *    Choose function: onSheetEditInstalled -> Event type: On edit
 * 4. Deploy -> New deployment -> Web app (Execute as: Me, Access: Anyone)
 *    and paste the Web App URL into GOOGLE_APPS_SCRIPT_WEBHOOK_URL in .env
 * ============================================================================
 */

const APP_WEBHOOK_URL = "https://pocketiminch.vercel.app/api/sync/sheet-webhook";
const WEBHOOK_SECRET = "apex-pocket-sync-2026-secure-key";

// Exact column numbers (1-indexed) matching Apex Internal 2 (Cols A-S)
const COLS = {
  EP_NO: 1,            // A
  TASK_ID: 2,          // B
  REMARKS: 3,          // C
  RAW_VIDEO: 4,        // D
  SCRIPT: 5,           // E
  INITIAL_QC_BY: 6,    // F
  INITIAL_QC_STATUS: 7,// G
  EDIT1_EDITOR: 8,     // H
  EDIT1_STATUS: 9,     // I
  EDIT1_LINK: 10,      // J (RED = Flag/Changes, GREEN = Approved)
  QC1_BY: 11,          // K
  REV1_EDITOR: 12,     // L
  REV1_LINK: 13,       // M (GREEN = Approved, RED = Needs Rev 2)
  REV2_INPUT_LINK: 14, // N
  QC2_BY: 15,          // O
  REV2_EDITOR: 16,     // P
  REV2_LINK: 17,       // Q
  UPLOAD_STATUS: 18,   // R
  UPLOADED_BY: 19,     // S
};

const COLOR_RED = "#ff0000";
const COLOR_GREEN = "#00ff00";
const COLOR_CLEAR = null;

/**
 * DIRECTION 1: Sheet -> App (Installable onEdit Trigger)
 * Detects when a BM assigns/reallocates an Editor ID or updates a row in any Show tab.
 */
function onSheetEditInstalled(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  const row = e.range.getRow();
  if (row <= 1) return; // Skip header row

  // Prevent infinite loop when App -> Sheet writes back
  const cache = CacheService.getScriptCache();
  if (cache.get("APEX_SYNC_LOCK_" + sheet.getName() + "_" + row)) {
    return;
  }

  const values = sheet.getRange(row, 1, 1, 19).getValues()[0];
  const bgEdit1 = sheet.getRange(row, COLS.EDIT1_LINK).getBackground();
  const bgRev1 = sheet.getRange(row, COLS.REV1_LINK).getBackground();

  const payload = {
    secret: WEBHOOK_SECRET,
    spreadsheetId: SpreadsheetApp.getActiveSpreadsheet().getId(),
    tabName: sheet.getName(),
    sheetRowNumber: row,
    editedColumn: e.range.getColumn(),
    oldValue: e.oldValue || null,
    newValue: e.value || null,
    row: {
      epNo: String(values[COLS.EP_NO - 1] || "").trim(),
      taskId: String(values[COLS.TASK_ID - 1] || "").trim(),
      remarks: String(values[COLS.REMARKS - 1] || "").trim(),
      rawVideoUrl: String(values[COLS.RAW_VIDEO - 1] || "").trim(),
      scriptUrl: String(values[COLS.SCRIPT - 1] || "").trim(),
      initialQcBy: String(values[COLS.INITIAL_QC_BY - 1] || "").trim(),
      initialQcStatus: String(values[COLS.INITIAL_QC_STATUS - 1] || "").trim(),
      edit1Editor: String(values[COLS.EDIT1_EDITOR - 1] || "").trim(),
      edit1Status: String(values[COLS.EDIT1_STATUS - 1] || "").trim(),
      edit1Link: String(values[COLS.EDIT1_LINK - 1] || "").trim(),
      edit1LinkColor: classifyBgColor(bgEdit1),
      qc1By: String(values[COLS.QC1_BY - 1] || "").trim(),
      rev1Editor: String(values[COLS.REV1_EDITOR - 1] || "").trim(),
      rev1Link: String(values[COLS.REV1_LINK - 1] || "").trim(),
      rev1LinkColor: classifyBgColor(bgRev1),
      rev2InputLink: String(values[COLS.REV2_INPUT_LINK - 1] || "").trim(),
      qc2By: String(values[COLS.QC2_BY - 1] || "").trim(),
      rev2Editor: String(values[COLS.REV2_EDITOR - 1] || "").trim(),
      rev2Link: String(values[COLS.REV2_LINK - 1] || "").trim(),
      uploadStatus: String(values[COLS.UPLOAD_STATUS - 1] || "").trim(),
      uploadedBy: String(values[COLS.UPLOADED_BY - 1] || "").trim(),
    },
  };

  try {
    const res = UrlFetchApp.fetch(APP_WEBHOOK_URL, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    const body = JSON.parse(res.getContentText() || "{}");

    // Soft bandwidth warning right inside Google Sheets as a cell note!
    if (body.bandwidthWarning) {
      e.range.setNote("⚠️ Apex Bandwidth Warning:\n" + body.bandwidthWarning);
    } else if (
      e.range.getColumn() === COLS.EDIT1_EDITOR ||
      e.range.getColumn() === COLS.REV1_EDITOR ||
      e.range.getColumn() === COLS.REV2_EDITOR
    ) {
      e.range.clearNote();
    }
  } catch (err) {
    Logger.log("Apex Sync Error: " + err.message);
  }
}

/**
 * DIRECTION 2: App -> Sheet (Deployed Web App doPost endpoint)
 * Receives updates from Apex Task Hub (Editor status, links, Red Flags, BM grid edits)
 * and writes them back to the exact Show tab & row with automatic Red/Green coloring.
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.secret !== WEBHOOK_SECRET) {
      return jsonResponse({ error: "Unauthorized" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(data.tabName);
    if (!sheet) {
      return jsonResponse({ error: "Tab not found: " + data.tabName });
    }

    const row = Number(data.sheetRowNumber);
    if (!row || row <= 1) {
      return jsonResponse({ error: "Invalid row number" });
    }

    // Set 10-second sync lock so our write doesn't echo back to the App
    const cache = CacheService.getScriptCache();
    cache.put("APEX_SYNC_LOCK_" + data.tabName + "_" + row, "1", 10);

    const updates = data.updates || {};
    if (updates.remarks !== undefined) sheet.getRange(row, COLS.REMARKS).setValue(updates.remarks);
    if (updates.edit1Editor !== undefined) sheet.getRange(row, COLS.EDIT1_EDITOR).setValue(updates.edit1Editor);
    if (updates.edit1Status !== undefined) sheet.getRange(row, COLS.EDIT1_STATUS).setValue(updates.edit1Status);
    if (updates.edit1Link !== undefined) sheet.getRange(row, COLS.EDIT1_LINK).setValue(updates.edit1Link);
    if (updates.edit1LinkColor !== undefined) {
      applyLinkColor(sheet.getRange(row, COLS.EDIT1_LINK), updates.edit1LinkColor, updates.edit1FlagReason);
    }
    if (updates.qc1By !== undefined) sheet.getRange(row, COLS.QC1_BY).setValue(updates.qc1By);
    if (updates.rev1Editor !== undefined) sheet.getRange(row, COLS.REV1_EDITOR).setValue(updates.rev1Editor);
    if (updates.rev1Link !== undefined) sheet.getRange(row, COLS.REV1_LINK).setValue(updates.rev1Link);
    if (updates.rev1LinkColor !== undefined) {
      applyLinkColor(sheet.getRange(row, COLS.REV1_LINK), updates.rev1LinkColor, updates.rev1FlagReason);
    }
    if (updates.rev2Editor !== undefined) sheet.getRange(row, COLS.REV2_EDITOR).setValue(updates.rev2Editor);
    if (updates.rev2Link !== undefined) sheet.getRange(row, COLS.REV2_LINK).setValue(updates.rev2Link);
    if (updates.uploadStatus !== undefined) sheet.getRange(row, COLS.UPLOAD_STATUS).setValue(updates.uploadStatus);
    if (updates.uploadedBy !== undefined) sheet.getRange(row, COLS.UPLOADED_BY).setValue(updates.uploadedBy);

    return jsonResponse({ ok: true, tabName: data.tabName, row: row });
  } catch (err) {
    return jsonResponse({ error: err.message });
  }
}

/**
 * DIRECTION 3: Full Sheet Export (doGet endpoint)
 * Lets PocketMinch pull ALL Show tabs & rows from this Google Sheet in 1 click!
 */
function doGet(e) {
  try {
    const secret = (e && e.parameter && e.parameter.secret) || "";
    if (secret !== WEBHOOK_SECRET) {
      return jsonResponse({ error: "Unauthorized" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const allSheets = ss.getSheets();
    const tabs = [];

    for (let s = 0; s < allSheets.length; s++) {
      const sheet = allSheets[s];
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) continue;

      const maxCols = Math.min(19, Math.max(sheet.getLastColumn(), 1));
      const values = sheet.getRange(2, 1, lastRow - 1, maxCols).getValues();
      const bgsJ =
        maxCols >= COLS.EDIT1_LINK
          ? sheet.getRange(2, COLS.EDIT1_LINK, lastRow - 1, 1).getBackgrounds()
          : [];
      const bgsM =
        maxCols >= COLS.REV1_LINK
          ? sheet.getRange(2, COLS.REV1_LINK, lastRow - 1, 1).getBackgrounds()
          : [];

      const rows = [];
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        const epNo = String(v[COLS.EP_NO - 1] || "").trim();
        const taskId = String(v[COLS.TASK_ID - 1] || "").trim();
        if (!epNo && !taskId) continue;

        rows.push({
          sheetRowNumber: i + 2,
          epNo: epNo,
          taskId: taskId,
          remarks: String(v[COLS.REMARKS - 1] || "").trim(),
          rawVideoUrl: String(v[COLS.RAW_VIDEO - 1] || "").trim(),
          scriptUrl: String(v[COLS.SCRIPT - 1] || "").trim(),
          initialQcBy: String(v[COLS.INITIAL_QC_BY - 1] || "").trim(),
          initialQcStatus: String(v[COLS.INITIAL_QC_STATUS - 1] || "").trim(),
          edit1Editor: String(v[COLS.EDIT1_EDITOR - 1] || "").trim(),
          edit1Status: String(v[COLS.EDIT1_STATUS - 1] || "").trim(),
          edit1Link: String(v[COLS.EDIT1_LINK - 1] || "").trim(),
          edit1LinkColor: bgsJ[i] ? classifyBgColor(bgsJ[i][0]) : "NONE",
          qc1By: String(v[COLS.QC1_BY - 1] || "").trim(),
          rev1Editor: String(v[COLS.REV1_EDITOR - 1] || "").trim(),
          rev1Link: String(v[COLS.REV1_LINK - 1] || "").trim(),
          rev1LinkColor: bgsM[i] ? classifyBgColor(bgsM[i][0]) : "NONE",
          rev2InputLink: String(v[COLS.REV2_INPUT_LINK - 1] || "").trim(),
          qc2By: String(v[COLS.QC2_BY - 1] || "").trim(),
          rev2Editor: String(v[COLS.REV2_EDITOR - 1] || "").trim(),
          rev2Link: String(v[COLS.REV2_LINK - 1] || "").trim(),
          uploadStatus: String(v[COLS.UPLOAD_STATUS - 1] || "").trim(),
          uploadedBy: String(v[COLS.UPLOADED_BY - 1] || "").trim(),
        });
      }

      tabs.push({ tabName: sheet.getName(), rows: rows });
    }

    return jsonResponse({
      ok: true,
      spreadsheetName: ss.getName(),
      tabs: tabs,
    });
  } catch (err) {
    return jsonResponse({ error: err.message });
  }
}

function applyLinkColor(range, colorCode, flagReason) {
  if (colorCode === "RED") {
    range.setBackground(COLOR_RED).setFontColor("#ffffff");
    if (flagReason) range.setNote("🚩 Flagged: " + flagReason);
  } else if (colorCode === "GREEN") {
    range.setBackground(COLOR_GREEN).setFontColor("#000000");
    range.clearNote();
  } else {
    range.setBackground(COLOR_CLEAR).setFontColor("#1155cc");
  }
}

function classifyBgColor(hex) {
  if (!hex) return "NONE";
  const h = hex.toLowerCase();
  if (h === "#ff0000" || h === "#ea4335" || h === "#e06666" || h === "#cc0000") return "RED";
  if (h === "#00ff00" || h === "#34a853" || h === "#6aa84f" || h === "#93c47d") return "GREEN";
  return "NONE";
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
