import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SEED_USERS } from "@/lib/seedData";
import { EpisodeTask, ShowTab, UserProfile } from "@/types/apex";

function timingSafeMatch(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/**
 * GET /api/sync/sheet-webhook
 * Pulls ALL tabs & rows from the live Google Sheet (via Apps Script doGet)
 * and syncs them directly into Supabase `workspace_sync` (apex-prod-v2).
 */
export async function GET() {
  try {
    const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const secret = process.env.SHEET_WEBHOOK_SECRET || "";

    if (!appsScriptUrl || appsScriptUrl.includes("your-deployment-id") || !secret) {
      return NextResponse.json(
        { error: "Google Apps Script webhook is not configured on server." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${appsScriptUrl}?secret=${encodeURIComponent(secret)}`,
      { method: "GET", redirect: "follow", cache: "no-store" }
    );
    const rawText = await res.text();
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawText);
    } catch {
      const hint = rawText.includes("doGet")
        ? "Apps Script is still on Version 1 (missing doGet). Paste the updated apps-script-sync.gs into Code.gs, save, and click Deploy -> Manage deployments -> Edit -> New version -> Deploy."
        : "Google Apps Script returned HTML instead of JSON. Ensure Web App access is set to 'Anyone' and redeploy a New version.";
      return NextResponse.json({ error: hint }, { status: 400 });
    }

    if (!payload.ok || !Array.isArray(payload.tabs)) {
      return NextResponse.json(
        {
          error:
            payload.error ||
            "Apps Script doGet returned unexpected format. Make sure you updated Code.gs and created a New Version deployment!",
        },
        { status: 400 }
      );
    }

    const sb = getSupabaseServer();
    if (!sb) {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 500 }
      );
    }

    const { data: existingRow } = await sb
      .from("workspace_sync")
      .select("state")
      .eq("id", "apex-prod-v2")
      .maybeSingle();

    const prevState = (existingRow?.state || {}) as Record<string, unknown>;
    const users: UserProfile[] =
      Array.isArray(prevState.users) && prevState.users.length > 0
        ? (prevState.users as UserProfile[])
        : SEED_USERS;

    const matchUser = (rawName?: string) => {
      const clean = (rawName || "").trim().toLowerCase();
      if (!clean) return null;
      return (
        users.find(
          (u) =>
            u.name.toLowerCase() === clean ||
            u.sheetAlias.toLowerCase() === clean ||
            u.editorId.toLowerCase() === clean
        ) || null
      );
    };

    const nowIso = new Date().toISOString();
    const brandName = String(payload.spreadsheetName || "PocketMinch");
    const shows: ShowTab[] = [];
    const episodes: EpisodeTask[] = [];
    const defaultBmId = users.find((u) => u.role === "bm")?.id || "u-bm";

    const prevEpisodes: EpisodeTask[] = Array.isArray(prevState.episodes)
      ? (prevState.episodes as EpisodeTask[])
      : [];
    const prevByKey = new Map<string, EpisodeTask>();
    for (const pe of prevEpisodes) {
      prevByKey.set(`${pe.showId}::${pe.taskId || pe.sheetRowNumber}`, pe);
    }

    for (const tab of payload.tabs as Array<{
      tabName: string;
      rows: Array<Record<string, string | number>>;
    }>) {
      const showId = `show-${tab.tabName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}`;
      shows.push({
        id: showId,
        brandName,
        tabName: tab.tabName,
        targetEpisodes: tab.rows.length,
        ownerBmId: defaultBmId,
      });

      for (const r of tab.rows) {
        const key = `${showId}::${String(r.taskId || r.sheetRowNumber)}`;
        const existingEp = prevByKey.get(key);
        // Non-destructive merge: if this episode already exists in PocketMinch,
        // keep all newer in-app edits and only backfill empty fields from Sheet!
        if (existingEp) {
          episodes.push({
            ...existingEp,
            rawVideoUrl: existingEp.rawVideoUrl || String(r.rawVideoUrl || ""),
            scriptUrl: existingEp.scriptUrl || String(r.scriptUrl || ""),
          });
          continue;
        }

        const edit1User = matchUser(String(r.edit1Editor || ""));
        const rev1User = matchUser(String(r.rev1Editor || ""));
        const rev2User = matchUser(String(r.rev2Editor || ""));
        const uploadUser = matchUser(String(r.uploadedBy || ""));
        const rawStatus = String(r.edit1Status || "").toUpperCase();
        const isUploaded = String(r.uploadStatus || "").toUpperCase() === "YES";

        const edit1Status = rawStatus.includes("DONE")
          ? "DONE"
          : rawStatus.includes("FLAG")
          ? "FLAG"
          : rawStatus.includes("PAUSE")
          ? "PAUSED"
          : rawStatus.includes("PROG")
          ? "IN_PROGRESS"
          : edit1User
          ? "ASSIGNED"
          : "UNASSIGNED";

        const epRemarks = isUploaded
          ? "COMPLETED"
          : edit1Status === "FLAG"
          ? "FLAGGED"
          : edit1User
          ? "IN_PROGRESS"
          : "UNASSIGNED";

        episodes.push({
          id: `ep-${showId}-${r.sheetRowNumber}`,
          showId,
          sheetRowNumber: Number(r.sheetRowNumber),
          epNo: String(r.epNo || ""),
          taskId: String(r.taskId || ""),
          remarks: epRemarks,
          rawVideoUrl: String(r.rawVideoUrl || ""),
          scriptUrl: String(r.scriptUrl || ""),
          initialQcBy: String(r.initialQcBy || ""),
          initialQcStatus: String(r.initialQcStatus || "Pending"),
          edit1EditorId: edit1User?.id || null,
          edit1Status,
          edit1Link: String(r.edit1Link || ""),
          edit1LinkColor: (String(r.edit1LinkColor || "NONE") as "NONE" | "RED" | "GREEN"),
          qc1By: String(r.qc1By || ""),
          rev1EditorId: rev1User?.id || null,
          rev1Status: rev1User
            ? String(r.rev1Link || "")
              ? "DONE"
              : "ASSIGNED"
            : "NONE",
          rev1Link: String(r.rev1Link || ""),
          rev1LinkColor: (String(r.rev1LinkColor || "NONE") as "NONE" | "RED" | "GREEN"),
          rev2InputLink: String(r.rev2InputLink || ""),
          qc2By: String(r.qc2By || ""),
          rev2EditorId: rev2User?.id || null,
          rev2Status: rev2User
            ? String(r.rev2Link || "")
              ? "DONE"
              : "ASSIGNED"
            : "NONE",
          rev2Link: String(r.rev2Link || ""),
          rev2LinkColor: "NONE",
          uploadStatus: isUploaded ? "YES" : "PENDING",
          uploadedById: uploadUser?.id || null,
          updatedAt: nowIso,
          lastSyncedAt: nowIso,
        });
      }
    }

    // Ensure all BMs can access imported shows
    const showIds = shows.map((s) => s.id);
    const updatedUsers = users.map((u) =>
      u.role === "bm" ? { ...u, managedShowIds: showIds } : u
    );

    const { error: upsertErr } = await sb.from("workspace_sync").upsert({
      id: "apex-prod-v2",
      state: {
        ...prevState,
        _sender: "sheet-full-pull",
        users: updatedUsers,
        shows,
        episodes,
        extraBrands: [brandName],
      },
      updated_at: nowIso,
    });

    if (upsertErr) {
      return NextResponse.json(
        { error: `Supabase save failed: ${upsertErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      brandName,
      showCount: shows.length,
      episodeCount: episodes.length,
      users: updatedUsers,
      shows,
      episodes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Full sheet pull failed" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sync/sheet-webhook
 * Receives real-time row edits from Google Apps Script (scripts/apps-script-sync.gs)
 * when a Brand Manager edits any row in "Apex Internal 2", updates Supabase
 * `workspace_sync`, and broadcasts live to all connected browsers via Realtime!
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const expectedSecret = process.env.SHEET_WEBHOOK_SECRET || "";

    if (
      !expectedSecret ||
      typeof body.secret !== "string" ||
      !timingSafeMatch(body.secret, expectedSecret)
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { tabName, sheetRowNumber, editedColumn, row } = body;

    if (!tabName || !sheetRowNumber || !row) {
      return NextResponse.json(
        { error: "Missing tabName, sheetRowNumber, or row payload" },
        { status: 400 }
      );
    }

    const sb = getSupabaseServer();
    if (!sb) {
      return NextResponse.json({
        ok: true,
        mode: "no-supabase",
        syncedAt: new Date().toISOString(),
      });
    }

    // Load current workspace snapshot from Supabase
    const { data: existingRow } = await sb
      .from("workspace_sync")
      .select("state")
      .eq("id", "apex-prod-v2")
      .maybeSingle();

    const state = (existingRow?.state || {}) as {
      _sender?: string;
      users?: UserProfile[];
      shows?: ShowTab[];
      episodes?: EpisodeTask[];
      notifications?: Array<Record<string, unknown>>;
      events?: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };

    const users: UserProfile[] = Array.isArray(state.users) ? state.users : [];
    const shows: ShowTab[] = Array.isArray(state.shows) ? [...state.shows] : [];
    const episodes: EpisodeTask[] = Array.isArray(state.episodes)
      ? [...state.episodes]
      : [];
    const notifications = Array.isArray(state.notifications)
      ? [...state.notifications]
      : [];

    // 1. Find or create Show tab
    let show = shows.find(
      (s) => s.tabName.trim().toLowerCase() === String(tabName).trim().toLowerCase()
    );
    if (!show) {
      show = {
        id: `show-gs-${Date.now()}`,
        brandName: "Pocket - Apex Internal 2",
        tabName: String(tabName).trim(),
        targetEpisodes: 30,
        ownerBmId: users.find((u) => u.role === "bm")?.id || "u-bm",
      };
      shows.push(show);
    }

    // Helper to match Sheet editor name / Editor ID
    const matchUser = (rawName?: string) => {
      const clean = (rawName || "").trim().toLowerCase();
      if (!clean) return null;
      return (
        users.find(
          (u) =>
            u.name.toLowerCase() === clean ||
            u.sheetAlias.toLowerCase() === clean ||
            u.editorId.toLowerCase() === clean
        ) || null
      );
    };

    const edit1User = matchUser(row.edit1Editor);
    const rev1User = matchUser(row.rev1Editor);
    const rev2User = matchUser(row.rev2Editor);
    const uploadUser = matchUser(row.uploadedBy);

    // 2. Find existing Episode by (showId + sheetRowNumber) or (showId + taskId)
    const idx = episodes.findIndex(
      (e) =>
        e.showId === show!.id &&
        (e.sheetRowNumber === Number(sheetRowNumber) ||
          (row.taskId && e.taskId === String(row.taskId).trim()))
    );

    const nowIso = new Date().toISOString();
    const epNo = String(row.epNo || "").trim() || String(sheetRowNumber - 1);
    const taskId = String(row.taskId || "").trim() || `GS-${sheetRowNumber}`;

    const mapStatus = (raw?: string) => {
      const s = (raw || "").trim().toUpperCase();
      if (s.includes("DONE")) return "DONE" as const;
      if (s.includes("FLAG")) return "FLAG" as const;
      if (s.includes("PAUSE")) return "PAUSED" as const;
      if (s.includes("PROG")) return "IN_PROGRESS" as const;
      return edit1User ? ("ASSIGNED" as const) : ("UNASSIGNED" as const);
    };

    const updatedEpisode: EpisodeTask =
      idx >= 0
        ? {
            ...episodes[idx],
            epNo,
            taskId,
            rawVideoUrl: row.rawVideoUrl || episodes[idx].rawVideoUrl,
            scriptUrl: row.scriptUrl || episodes[idx].scriptUrl,
            initialQcBy: row.initialQcBy || episodes[idx].initialQcBy,
            edit1EditorId: edit1User ? edit1User.id : episodes[idx].edit1EditorId,
            edit1Status: row.edit1Status
              ? mapStatus(row.edit1Status)
              : edit1User && episodes[idx].edit1Status === "UNASSIGNED"
              ? "ASSIGNED"
              : episodes[idx].edit1Status,
            edit1Link: row.edit1Link ?? episodes[idx].edit1Link,
            edit1LinkColor: row.edit1LinkColor || episodes[idx].edit1LinkColor,
            qc1By: row.qc1By || episodes[idx].qc1By,
            rev1EditorId: rev1User ? rev1User.id : episodes[idx].rev1EditorId,
            rev1Status:
              rev1User && episodes[idx].rev1Status === "NONE"
                ? "ASSIGNED"
                : episodes[idx].rev1Status,
            rev1Link: row.rev1Link ?? episodes[idx].rev1Link,
            rev1LinkColor: row.rev1LinkColor || episodes[idx].rev1LinkColor,
            rev2EditorId: rev2User ? rev2User.id : episodes[idx].rev2EditorId,
            uploadStatus:
              String(row.uploadStatus || "").toUpperCase() === "YES"
                ? "YES"
                : episodes[idx].uploadStatus,
            uploadedById: uploadUser ? uploadUser.id : episodes[idx].uploadedById,
            updatedAt: nowIso,
            lastSyncedAt: nowIso,
          }
        : {
            id: `ep-gs-${Date.now()}-${sheetRowNumber}`,
            showId: show.id,
            sheetRowNumber: Number(sheetRowNumber),
            epNo,
            taskId,
            remarks:
              String(row.uploadStatus || "").toUpperCase() === "YES"
                ? "COMPLETED"
                : edit1User
                ? "IN_PROGRESS"
                : "UNASSIGNED",
            rawVideoUrl: row.rawVideoUrl || "",
            scriptUrl: row.scriptUrl || "",
            initialQcBy: row.initialQcBy || "",
            initialQcStatus: row.initialQcStatus || "Pending",
            edit1EditorId: edit1User?.id || null,
            edit1Status: mapStatus(row.edit1Status),
            edit1Link: row.edit1Link || "",
            edit1LinkColor: row.edit1LinkColor || "NONE",
            qc1By: row.qc1By || "",
            rev1EditorId: rev1User?.id || null,
            rev1Status: rev1User ? "ASSIGNED" : "NONE",
            rev1Link: row.rev1Link || "",
            rev1LinkColor: row.rev1LinkColor || "NONE",
            rev2InputLink: row.rev2InputLink || "",
            qc2By: row.qc2By || "",
            rev2EditorId: rev2User?.id || null,
            rev2Status: rev2User ? "ASSIGNED" : "NONE",
            rev2Link: row.rev2Link || "",
            rev2LinkColor: "NONE",
            uploadStatus:
              String(row.uploadStatus || "").toUpperCase() === "YES"
                ? "YES"
                : "PENDING",
            uploadedById: uploadUser?.id || null,
            assignedAt: edit1User ? nowIso : undefined,
            updatedAt: nowIso,
            lastSyncedAt: nowIso,
          };

    if (idx >= 0) episodes[idx] = updatedEpisode;
    else episodes.push(updatedEpisode);

    // Notify tagged editor if Col H (8) or Col L (12) was edited
    if (Number(editedColumn) === 8 && edit1User) {
      notifications.unshift({
        id: `n-gs-${Date.now()}`,
        userId: edit1User.id,
        episodeId: updatedEpisode.id,
        type: "assigned",
        title: `Tagged in Google Sheet - EP ${epNo}`,
        message: `You (${edit1User.editorId}) were assigned 1st Edit on ${show.tabName} Row #${sheetRowNumber}.`,
        read: false,
        createdAt: nowIso,
      });
    } else if (Number(editedColumn) === 12 && rev1User) {
      notifications.unshift({
        id: `n-gs-${Date.now()}`,
        userId: rev1User.id,
        episodeId: updatedEpisode.id,
        type: "assigned",
        title: `Revision Tagged in Sheet - EP ${epNo}`,
        message: `You (${rev1User.editorId}) were assigned Rev 1 on ${show.tabName} Row #${sheetRowNumber}.`,
        read: false,
        createdAt: nowIso,
      });
    }

    // Save back to Supabase workspace_sync -> triggers live Realtime broadcast!
    await sb.from("workspace_sync").upsert({
      id: "apex-prod-v2",
      state: {
        ...state,
        _sender: "sheet-webhook",
        shows,
        episodes,
        notifications,
      },
      updated_at: nowIso,
    });

    return NextResponse.json({
      ok: true,
      syncedAt: nowIso,
      tabName: show.tabName,
      sheetRowNumber,
      epNo,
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
 * (requires GOOGLE_APPS_SCRIPT_WEBHOOK_URL in Vercel env).
 */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const secret =
      process.env.SHEET_WEBHOOK_SECRET || "apex-pocket-sync-2026-secure-key";

    if (!appsScriptUrl || appsScriptUrl.includes("your-deployment-id")) {
      return NextResponse.json({
        ok: true,
        mode: "supabase-only",
        message:
          "Saved to Supabase Realtime. Add GOOGLE_APPS_SCRIPT_WEBHOOK_URL on Vercel to also push edits back into Google Sheets.",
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
