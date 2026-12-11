import crypto from "crypto";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export const POCKETMINCH_HEADERS = [
  "EP NO",
  "Task Id",
  "Remarks",
  "Raw video",
  "Script",
  "QC'ed by",
  "FINAL QC STATUS",
  "EDITOR",
  "Edit status",
  "1st Links",
  "1st Final QC'ed by",
  "Rev 1 EDITOR",
  "Changes link",
  "2nd LINKS",
  "2nd Final QC'ed by",
  "Rev 2 EDITOR",
  "Changes link 2",
  "Upload status",
  "Uploaded by",
];

let cachedToken: { token: string; expiresAt: number } | null = null;

export function getServiceAccountConfig(): {
  email: string;
  privateKey: string;
} | null {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          email: String(parsed.client_email).trim(),
          privateKey: String(parsed.private_key).replace(/\\n/g, "\n"),
        };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!email || !rawKey) return null;

  return {
    email,
    privateKey: rawKey.replace(/\\n/g, "\n"),
  };
}

export function getPublicShareEmail(): string {
  const cfg = getServiceAccountConfig();
  return (
    cfg?.email ||
    process.env.NEXT_PUBLIC_GOOGLE_SHARE_EMAIL?.trim() ||
    "pocketminch-sync@pocketminch-517316.iam.gserviceaccount.com"
  );
}

/**
 * Extracts the Google Spreadsheet ID from any Google Sheets URL or raw ID.
 */
export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  // Allow raw spreadsheet IDs directly (usually 30+ chars)
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/**
 * Mints a short-lived OAuth2 access token using RS256 JWT (zero external deps).
 */
export async function getGoogleAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.token;
  }

  const cfg = getServiceAccountConfig();
  if (!cfg) {
    throw new Error(
      "Google Service Account is not configured yet. Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY (or GOOGLE_SERVICE_ACCOUNT_JSON) to Vercel Environment Variables."
    );
  }

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: cfg.email,
      scope: SHEETS_SCOPE,
      aud: TOKEN_URL,
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Google Auth failed: ${data.error_description || data.error || res.statusText}`
    );
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: now + (Number(data.expires_in) || 3500),
  };
  return data.access_token;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export interface SheetRowValues {
  rowNumber: number; // 1-indexed sheet row
  values: string[];
}

export interface ParsedWorkbookPayload {
  spreadsheetId: string;
  title: string;
  tabs: Array<{
    sheetId: number;
    title: string;
    rows: SheetRowValues[];
  }>;
}

/**
 * Fetches workbook metadata + all visible tab values in 2 fast API calls.
 */
export async function fetchWorkbookFromGoogleSheets(
  spreadsheetId: string
): Promise<ParsedWorkbookPayload> {
  const token = await getGoogleAccessToken();

  // 1) Fetch spreadsheet metadata (title + sheet tab names)
  const metaRes = await fetch(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=properties.title,sheets(properties(sheetId,title,hidden))`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  const metaJson = await metaRes.json();
  if (!metaRes.ok) {
    if (metaRes.status === 403 || metaRes.status === 404) {
      throw new Error(
        `Cannot access this Google Sheet. Make sure you shared it as "Editor" with ${getPublicShareEmail()}.`
      );
    }
    throw new Error(
      metaJson?.error?.message || `Google Sheets API error (${metaRes.status})`
    );
  }

  const title: string = metaJson.properties?.title || "Connected Google Sheet";
  const allSheets: Array<{
    properties: { sheetId: number; title: string; hidden?: boolean };
  }> = metaJson.sheets || [];

  const visibleSheets = allSheets
    .filter((s) => !s.properties.hidden)
    .map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
    }));

  if (visibleSheets.length === 0) {
    return { spreadsheetId, title, tabs: [] };
  }

  // 2) Batch-get A1:S500 for every visible tab in ONE request
  const rangesParam = visibleSheets
    .map((s) => `ranges=${encodeURIComponent(`'${s.title.replace(/'/g, "''")}'!A1:S500`)}`)
    .join("&");

  const valuesRes = await fetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values:batchGet?${rangesParam}&valueRenderOption=FORMATTED_VALUE`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  const valuesJson = await valuesRes.json();
  if (!valuesRes.ok) {
    throw new Error(
      valuesJson?.error?.message ||
        `Failed to read sheet values (${valuesRes.status})`
    );
  }

  const valueRanges: Array<{ values?: string[][] }> =
    valuesJson.valueRanges || [];

  const tabs = visibleSheets.map((meta, idx) => {
    const rawGrid = valueRanges[idx]?.values || [];
    const rows: SheetRowValues[] = [];
    rawGrid.forEach((r, rIdx) => {
      const normalized = r.map((cell) => String(cell ?? "").trim());
      if (normalized.some((c) => c.length > 0)) {
        rows.push({ rowNumber: rIdx + 1, values: normalized });
      }
    });
    return {
      sheetId: meta.sheetId,
      title: meta.title,
      rows,
    };
  });

  return { spreadsheetId, title, tabs };
}

export interface CellWriteRequest {
  spreadsheetId: string;
  tabName: string;
  taskId?: string;
  epNo?: string;
  fallbackRowNumber?: number;
  /** Column index (0 = A, 1 = B ... 18 = S) -> new string value */
  cellUpdates: Record<number, string>;
  /** Column index (0 = A ... 18 = S) -> "GREEN" | "RED" | "NONE" */
  colorUpdates?: Record<number, "GREEN" | "RED" | "NONE">;
}

function colIndexToLetter(colIdx: number): string {
  let n = colIdx;
  let letter = "";
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/**
 * Finds the exact row by Task ID (Col B) or EP NO (Col A) so rows NEVER mismatch,
 * then writes cell values AND optional Green/Red background colors in Google Sheets!
 */
export async function writeEpisodeToGoogleSheet(
  req: CellWriteRequest
): Promise<{ ok: boolean; rowNumber?: number; error?: string }> {
  const token = await getGoogleAccessToken();
  const escapedTab = `'${req.tabName.replace(/'/g, "''")}'`;

  // 1) Read Col A:B to locate exact row by Task ID (primary) or EP NO (fallback)
  const lookupRes = await fetch(
    `${SHEETS_API_BASE}/${req.spreadsheetId}/values/${encodeURIComponent(
      `${escapedTab}!A1:B500`
    )}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  const lookupJson = await lookupRes.json();
  if (!lookupRes.ok) {
    return {
      ok: false,
      error: lookupJson?.error?.message || `Lookup failed (${lookupRes.status})`,
    };
  }

  const rows: string[][] = lookupJson.values || [];
  let targetRow: number | null = null;
  const cleanTaskId = req.taskId?.trim().toLowerCase();
  const cleanEpNo = req.epNo?.trim().toLowerCase();

  if (cleanTaskId) {
    for (let i = 0; i < rows.length; i++) {
      if ((rows[i]?.[1] || "").trim().toLowerCase() === cleanTaskId) {
        targetRow = i + 1;
        break;
      }
    }
  }
  if (!targetRow && cleanEpNo) {
    for (let i = 0; i < rows.length; i++) {
      if ((rows[i]?.[0] || "").trim().toLowerCase() === cleanEpNo) {
        targetRow = i + 1;
        break;
      }
    }
  }
  if (!targetRow && req.fallbackRowNumber && req.fallbackRowNumber > 1) {
    targetRow = req.fallbackRowNumber;
  }
  if (!targetRow) {
    return { ok: false, error: "Matching row not found in Google Sheet" };
  }

  // 2) Batch-update cell values
  const dataEntries = Object.entries(req.cellUpdates).map(([colStr, val]) => {
    const colLetter = colIndexToLetter(Number(colStr));
    return {
      range: `${escapedTab}!${colLetter}${targetRow}`,
      values: [[val]],
    };
  });

  if (dataEntries.length > 0) {
    const writeRes = await fetch(
      `${SHEETS_API_BASE}/${req.spreadsheetId}/values:batchUpdate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          valueInputOption: "USER_ENTERED",
          data: dataEntries,
        }),
      }
    );
    if (!writeRes.ok) {
      const errJson = await writeRes.json().catch(() => ({}));
      return {
        ok: false,
        error: errJson?.error?.message || `Write failed (${writeRes.status})`,
      };
    }
  }

  // 3) Apply Green / Red / Clear background colors if requested
  if (req.colorUpdates && Object.keys(req.colorUpdates).length > 0) {
    // Need numeric sheetId for batchUpdate repeatCell
    const metaRes = await fetch(
      `${SHEETS_API_BASE}/${req.spreadsheetId}?fields=sheets(properties(sheetId,title))`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    const metaJson = await metaRes.json();
    const matchedSheet = (metaJson.sheets || []).find(
      (s: { properties: { sheetId: number; title: string } }) =>
        s.properties.title.trim().toLowerCase() ===
        req.tabName.trim().toLowerCase()
    );

    if (matchedSheet) {
      const sheetId = matchedSheet.properties.sheetId;
      const requests = Object.entries(req.colorUpdates).map(
        ([colStr, color]) => {
          const colIdx = Number(colStr);
          const bg =
            color === "GREEN"
              ? { red: 0.29, green: 0.87, blue: 0.5 } // Emerald-400
              : color === "RED"
              ? { red: 0.94, green: 0.27, blue: 0.27 } // Rose-500
              : { red: 1, green: 1, blue: 1 }; // White

          return {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: targetRow! - 1,
                endRowIndex: targetRow!,
                startColumnIndex: colIdx,
                endColumnIndex: colIdx + 1,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: bg,
                },
              },
              fields: "userEnteredFormat.backgroundColor",
            },
          };
        }
      );

      await fetch(`${SHEETS_API_BASE}/${req.spreadsheetId}:batchUpdate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ requests }),
      });
    }
  }

  return { ok: true, rowNumber: targetRow };
}

/**
 * Stamps the 19-column PocketMinch production template (A1:S1) onto an empty
 * Google Sheet tab, styles Row 1 bold with a light header fill, and freezes Row 1.
 */
export async function initializeEmptyTabWithTemplate(
  spreadsheetId: string,
  sheetId: number,
  tabName: string
): Promise<{ ok: boolean; error?: string }> {
  const token = await getGoogleAccessToken();
  const escapedTab = `'${tabName.replace(/'/g, "''")}'`;

  const writeRes = await fetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(
      `${escapedTab}!A1:S1`
    )}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [POCKETMINCH_HEADERS] }),
    }
  );
  if (!writeRes.ok) {
    const err = await writeRes.json().catch(() => ({}));
    return { ok: false, error: err?.error?.message || "Header write failed" };
  }

  // Format header row (bold + soft yellow/cream fill + freeze row 1)
  await fetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          updateSheetProperties: {
            properties: {
              sheetId,
              gridProperties: { frozenRowCount: 1 },
            },
            fields: "gridProperties.frozenRowCount",
          },
        },
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: POCKETMINCH_HEADERS.length,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.99, green: 0.96, blue: 0.72 },
                textFormat: { bold: true },
              },
            },
            fields: "userEnteredFormat(backgroundColor,textFormat.bold)",
          },
        },
      ],
    }),
  });

  return { ok: true };
}

/**
 * Creates a brand-new Show tab in an attached Google Sheet, stamps the 19-column
 * PocketMinch template headers, and optionally appends initial episode rows.
 */
export async function createTabInGoogleSheet(
  spreadsheetId: string,
  tabName: string,
  rows?: string[][]
): Promise<{ ok: boolean; sheetId?: number; error?: string }> {
  const token = await getGoogleAccessToken();

  const addRes = await fetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      requests: [{ addSheet: { properties: { title: tabName } } }],
    }),
  });
  const addJson = await addRes.json().catch(() => ({}));
  if (!addRes.ok) {
    return {
      ok: false,
      error: addJson?.error?.message || `Could not create tab "${tabName}"`,
    };
  }

  const sheetId: number | undefined =
    addJson?.replies?.[0]?.addSheet?.properties?.sheetId;

  if (typeof sheetId === "number") {
    await initializeEmptyTabWithTemplate(spreadsheetId, sheetId, tabName);
  }

  if (rows && rows.length > 0) {
    await appendRowsToGoogleSheet(spreadsheetId, tabName, rows);
  }

  return { ok: true, sheetId };
}

/**
 * Appends new episode rows (Cols A-S) to an existing tab in Google Sheets.
 */
export async function appendRowsToGoogleSheet(
  spreadsheetId: string,
  tabName: string,
  rows: string[][]
): Promise<{ ok: boolean; error?: string }> {
  if (rows.length === 0) return { ok: true };
  const token = await getGoogleAccessToken();
  const escapedTab = `'${tabName.replace(/'/g, "''")}'`;

  const res = await fetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(
      `${escapedTab}!A:S`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: rows }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return { ok: false, error: err?.error?.message || "Row append failed" };
  }
  return { ok: true };
}
