import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/sync/sheet-webhook
 * Receives real-time row edits from Google Apps Script (scripts/apps-script-sync.gs)
 * when a Brand Manager tags an Editor ID or updates a row in "Apex Internal 2".
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const expectedSecret =
      process.env.SHEET_WEBHOOK_SECRET || "apex-sync-secret-change-me";

    if (body.secret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { tabName, sheetRowNumber, editedColumn, row } = body;

    if (!tabName || !sheetRowNumber || !row) {
      return NextResponse.json(
        { error: "Missing tabName, sheetRowNumber, or row payload" },
        { status: 400 }
      );
    }

    // In live Supabase mode, upsert into `shows` & `episodes`, compute weighted bandwidth,
    // create a `notifications` row for the tagged editor, and return any soft bandwidthWarning.
    // Here we return a structured acknowledgment ready for Apps Script cell-note feedback.
    const normalizedEdit1 = (row.edit1Editor || "").trim();
    const normalizedRev1 = (row.rev1Editor || "").trim();

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
      tabName,
      sheetRowNumber,
      editedColumn,
      detectedEditors: {
        edit1: normalizedEdit1 || null,
        rev1: normalizedRev1 || null,
      },
      bandwidthWarning: null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid payload" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/sync/sheet-webhook
 * Pushes an App -> Sheet update to the configured Google Apps Script Web App URL
 * (if GOOGLE_APPS_SCRIPT_WEBHOOK_URL is set in .env).
 */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const secret =
      process.env.SHEET_WEBHOOK_SECRET || "apex-sync-secret-change-me";

    if (!appsScriptUrl || appsScriptUrl.includes("your-deployment-id")) {
      return NextResponse.json({
        ok: true,
        mode: "demo-local",
        message:
          "Saved locally. Configure GOOGLE_APPS_SCRIPT_WEBHOOK_URL in .env to push live to Google Sheets.",
      });
    }

    const res = await fetch(appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        tabName: body.tabName,
        sheetRowNumber: body.sheetRowNumber,
        updates: body.updates,
      }),
    });

    const data = await res.json();
    return NextResponse.json({ ok: res.ok, mode: "live-sheet", result: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sheet push failed" },
      { status: 500 }
    );
  }
}
