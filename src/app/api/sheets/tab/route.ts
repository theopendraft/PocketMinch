import { NextRequest, NextResponse } from "next/server";
import {
  appendRowsToGoogleSheet,
  createTabInGoogleSheet,
  getServiceAccountConfig,
} from "@/lib/googleSheetsApi";

/**
 * POST /api/sheets/tab
 * Creates a new Show tab (with the 19-column PocketMinch template) or appends
 * new episode rows directly into an attached Google Sheet.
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
    const action = String(body.action || "");
    const spreadsheetId = String(body.spreadsheetId || "").trim();
    const tabName = String(body.tabName || "").trim();
    const rows: string[][] = Array.isArray(body.rows) ? body.rows : [];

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
    if (rows.length > 500) {
      return NextResponse.json(
        { ok: false, error: "Maximum 500 rows per append request" },
        { status: 400 }
      );
    }

    if (action === "create_tab") {
      const result = await createTabInGoogleSheet(spreadsheetId, tabName, rows);
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (action === "append_rows") {
      const result = await appendRowsToGoogleSheet(spreadsheetId, tabName, rows);
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    return NextResponse.json(
      { ok: false, error: `Unknown action "${action}"` },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Google Sheet tab operation failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
