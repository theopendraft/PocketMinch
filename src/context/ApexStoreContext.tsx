"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  AppNotification,
  ConnectedWorkbook,
  EditorBandwidth,
  EodSubmission,
  EpisodeComment,
  EpisodeTask,
  PipelineStage,
  PresenceStatus,
  ShowPriority,
  ShowTab,
  TaskEvent,
  TaskRequest,
  UserProfile,
  UserRole,
} from "@/types/apex";
import {
  SEED_COMMENTS,
  SEED_EPISODES,
  SEED_EVENTS,
  SEED_NOTIFICATIONS,
  SEED_SHOWS,
  SEED_TASK_REQUESTS,
  SEED_USERS,
} from "@/lib/seedData";
import { calculateEditorBandwidths, getLocalTodayStr } from "@/lib/bandwidth";

const STORAGE_KEY = "apex_task_hub_state_v7";

interface ApexStoreContextValue {
  hydrated: boolean;
  currentUser: UserProfile | null;
  users: UserProfile[];
  shows: ShowTab[];
  authorizedShows: ShowTab[];
  episodes: EpisodeTask[];
  bandwidths: EditorBandwidth[];
  notifications: AppNotification[];
  myNotifications: AppNotification[];
  events: TaskEvent[];
  eodSubmissions: EodSubmission[];
  comments: EpisodeComment[];
  taskRequests: TaskRequest[];
  brands: string[];
  workbooks: ConnectedWorkbook[];
  syncStatus: string;

  // Auth & Presence
  loginAsUser: (userId: string) => void;
  logout: () => void;
  setMyPresence: (status: PresenceStatus) => void;

  // Phase 2: Comments, Task Requests & Multi-Brand
  addEpisodeComment: (episodeId: string, message: string, timestampTag?: string) => void;
  requestNextTask: (note?: string) => void;
  fulfillTaskRequest: (requestId: string) => { ok: boolean; message: string };
  addBrand: (brandName: string) => void;

  // Admin Team Management
  addUser: (payload: {
    name: string;
    email: string;
    editorId: string;
    role: UserRole;
    seniority?: "Senior" | "Junior";
    dailyCapacity: number;
    managedShowIds?: string[];
  }) => { ok: boolean; error?: string };
  updateUser: (userId: string, patch: Partial<UserProfile>) => void;

  // Show & Sheet Management (BM & Admin)
  addShowTab: (
    tabName: string,
    brandName: string,
    targetEpisodes: number,
    priority?: ShowPriority
  ) => ShowTab | null;
  updateShowPriority: (showId: string, priority: ShowPriority) => void;
  renameShowTab: (showId: string, newName: string) => void;
  duplicateShowTab: (showId: string) => ShowTab | null;
  deleteShowTab: (showId: string) => void;
  reorderShowTabs: (sourceId: string, targetId: string) => void;
  bulkAddEpisodes: (
    showId: string,
    rows: Array<{
      epNo: string;
      taskId: string;
      rawVideoUrl?: string;
      scriptUrl?: string;
      edit1EditorTag?: string;
    }>
  ) => number;
  assignEditor: (
    episodeId: string,
    stage: "qc" | "edit1" | "rev1" | "rev2",
    editorId: string | null,
    isOverride?: boolean
  ) => void;
  bulkAssignEditor: (
    episodeIds: string[],
    stage: "edit1" | "rev1" | "rev2",
    editorId: string
  ) => void;
  bmReviewVideo: (
    episodeId: string,
    stage: "edit1" | "rev1",
    decision: "APPROVE" | "REMARK",
    remark?: string,
    assignNextEditorId?: string | null
  ) => void;
  updateEpisodeCell: (
    episodeId: string,
    patch: Partial<EpisodeTask>,
    summary: string,
    stage: PipelineStage
  ) => void;

  // Editor Actions (Strictly own tasks only)
  editorUpdateMyTask: (
    episodeId: string,
    stage: "qc" | "edit1" | "rev1" | "rev2",
    status: "ASSIGNED" | "IN_PROGRESS" | "PAUSED" | "DONE" | "FLAG",
    link?: string,
    flagReason?: string
  ) => { ok: boolean; error?: string };
  submitEod: (notes: string, endShift?: boolean) => void;

  // Notifications & Sync
  connectGoogleSheet: (
    sheetUrl: string
  ) => Promise<{ ok: boolean; message: string; workbookTitle?: string }>;
  syncWorkbook: (
    workbookId: string
  ) => Promise<{ ok: boolean; message: string }>;
  toggleArchiveWorkbook: (workbookId: string) => void;
  syncFromGoogleSheet: () => Promise<{ ok: boolean; message: string }>;
  markAllNotificationsRead: () => void;
  clearMyNotifications: () => void;
  resetDemoData: () => void;
}

const ApexStoreContext = createContext<ApexStoreContextValue | null>(null);

export function ApexStoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [users, setUsers] = useState<UserProfile[]>(SEED_USERS);
  const [shows, setShows] = useState<ShowTab[]>(SEED_SHOWS);
  const [episodes, setEpisodes] = useState<EpisodeTask[]>(SEED_EPISODES);
  const [notifications, setNotifications] = useState<AppNotification[]>(SEED_NOTIFICATIONS);
  const [events, setEvents] = useState<TaskEvent[]>(SEED_EVENTS);
  const [eodSubmissions, setEodSubmissions] = useState<EodSubmission[]>([]);
  const [comments, setComments] = useState<EpisodeComment[]>(SEED_COMMENTS);
  const [taskRequests, setTaskRequests] =
    useState<TaskRequest[]>(SEED_TASK_REQUESTS);
  const [extraBrands, setExtraBrands] = useState<string[]>([
    "Pocket - Apex Internal 2",
  ]);
  const [workbooks, setWorkbooks] = useState<ConnectedWorkbook[]>([]);
  const [syncStatus, setSyncStatus] = useState<string>(
    isSupabaseConfigured ? "Connecting to Supabase..." : "Local Demo Mode"
  );
  const isRemoteApplyingRef = useRef(false);
  const initialMountSyncedRef = useRef(false);
  const lastLocalMutationAtRef = useRef<number>(0);
  const clientIdRef = useRef(`c-${Math.random().toString(36).slice(2, 10)}`);

  // 1. Load from localStorage first (instant paint), then hydrate & subscribe to Supabase Realtime
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.users) setUsers(parsed.users);
        if (parsed.shows) setShows(parsed.shows);
        if (parsed.episodes) setEpisodes(parsed.episodes);
        if (parsed.notifications) setNotifications(parsed.notifications);
        if (parsed.events) setEvents(parsed.events);
        if (parsed.eodSubmissions) setEodSubmissions(parsed.eodSubmissions);
        if (parsed.comments) setComments(parsed.comments);
        if (parsed.taskRequests) setTaskRequests(parsed.taskRequests);
        if (parsed.extraBrands) setExtraBrands(parsed.extraBrands);
        if (parsed.workbooks) setWorkbooks(parsed.workbooks);
        if (parsed.currentUserId) setCurrentUserId(parsed.currentUserId);
      }
    } catch {
      // Ignore corrupt storage
    }

    if (!supabase) {
      setHydrated(true);
      return;
    }

    let cancelled = false;
    const applyRemoteState = (remote: Record<string, unknown>) => {
      if (!remote || remote._sender === clientIdRef.current) return;
      isRemoteApplyingRef.current = true;
      if (Array.isArray(remote.users)) setUsers(remote.users as UserProfile[]);
      if (Array.isArray(remote.shows)) setShows(remote.shows as ShowTab[]);
      if (Array.isArray(remote.episodes)) setEpisodes(remote.episodes as EpisodeTask[]);
      if (Array.isArray(remote.notifications))
        setNotifications(remote.notifications as AppNotification[]);
      if (Array.isArray(remote.events)) setEvents(remote.events as TaskEvent[]);
      if (Array.isArray(remote.eodSubmissions))
        setEodSubmissions(remote.eodSubmissions as EodSubmission[]);
      if (Array.isArray(remote.comments))
        setComments(remote.comments as EpisodeComment[]);
      if (Array.isArray(remote.taskRequests))
        setTaskRequests(remote.taskRequests as TaskRequest[]);
      if (Array.isArray(remote.extraBrands))
        setExtraBrands(remote.extraBrands as string[]);
      if (Array.isArray(remote.workbooks))
        setWorkbooks(remote.workbooks as ConnectedWorkbook[]);
      setTimeout(() => {
        isRemoteApplyingRef.current = false;
      }, 150);
    };

    // Fetch initial cloud state
    supabase
      .from("workspace_sync")
      .select("state")
      .eq("id", "apex-prod-v2")
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && data?.state) {
          applyRemoteState(data.state as Record<string, unknown>);
          setSyncStatus("Live • Supabase Realtime");
        } else {
          setSyncStatus("Live • Supabase Ready");
        }
        setHydrated(true);
      });

    // Helper to bind a Supabase Google OAuth session to a PocketMinch user
    const bindOAuthEmail = (emailRaw?: string, fullName?: string) => {
      const email = emailRaw?.toLowerCase();
      if (!email || cancelled) return;
      setUsers((prev) => {
        const existing = prev.find((u) => u.email.toLowerCase() === email);
        if (existing) {
          setCurrentUserId(existing.id);
          return prev;
        }
        const newUser: UserProfile = {
          id: `u-g-${Date.now()}`,
          email,
          name: fullName || email.split("@")[0],
          editorId: `ED-${prev.length + 1}`,
          sheetAlias: (fullName || email.split("@")[0]).split(" ")[0],
          role: "editor",
          seniority: "Junior",
          dailyCapacity: 5.0,
          presenceStatus: "available",
          active: true,
        };
        setCurrentUserId(newUser.id);
        return [...prev, newUser];
      });
    };

    // Listen for initial session AND live OAuth callback events
    supabase.auth.getSession().then(({ data }) => {
      bindOAuthEmail(
        data.session?.user?.email,
        data.session?.user?.user_metadata?.full_name as string | undefined
      );
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user?.email) {
          bindOAuthEmail(
            session.user.email,
            session.user.user_metadata?.full_name as string | undefined
          );
        }
      }
    );

    // Reliable HTTPS polling sync (avoids noisy WebSocket errors & race conditions with local edits)
    let lastSeenUpdatedAt = "";
    const pollInterval = setInterval(() => {
      if (cancelled || document.visibilityState !== "visible") return;
      // Skip applying remote poll if user just made a local edit within the last 4 seconds
      if (Date.now() - lastLocalMutationAtRef.current < 4000) return;
      supabase
        ?.from("workspace_sync")
        .select("state, updated_at")
        .eq("id", "apex-prod-v2")
        .maybeSingle()
        .then(({ data, error }) => {
          if (cancelled || error || !data?.state) return;
          if (Date.now() - lastLocalMutationAtRef.current < 4000) return;
          if (data.updated_at && data.updated_at === lastSeenUpdatedAt) return;
          lastSeenUpdatedAt = data.updated_at || "";
          applyRemoteState(data.state as Record<string, unknown>);
          setSyncStatus("Live - Synced");
        });
    }, 12000);

    return () => {
      cancelled = true;
      authListener?.subscription.unsubscribe();
      clearInterval(pollInterval);
    };
  }, []);

  // 2. Persist locally AND push debounced snapshot to Supabase Realtime
  useEffect(() => {
    if (!hydrated) return;
    const snapshot = {
      _sender: clientIdRef.current,
      users,
      shows,
      episodes,
      notifications,
      events,
      eodSubmissions,
      comments,
      taskRequests,
      extraBrands,
      workbooks,
    };

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...snapshot, currentUserId })
      );
    } catch {
      // Ignore quota
    }

    if (!supabase || isRemoteApplyingRef.current) return;
    // Skip the very first hydration pass so a newly opened tab never overwrites Supabase cloud state
    if (!initialMountSyncedRef.current) {
      initialMountSyncedRef.current = true;
      return;
    }

    lastLocalMutationAtRef.current = Date.now();

    const timer = setTimeout(() => {
      supabase
        ?.from("workspace_sync")
        .upsert({
          id: "apex-prod-v2",
          state: snapshot,
          updated_at: new Date().toISOString(),
        })
        .then(({ error }) => {
          if (!error) setSyncStatus("Live • Supabase Realtime");
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [
    hydrated,
    currentUserId,
    users,
    shows,
    episodes,
    notifications,
    events,
    eodSubmissions,
    comments,
    taskRequests,
    extraBrands,
    workbooks,
  ]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || null,
    [users, currentUserId]
  );

  const authorizedShows = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === "admin") return shows;
    if (currentUser.role === "bm") {
      const owned = new Set(currentUser.managedShowIds || []);
      return shows.filter((s) => s.ownerBmId === currentUser.id || owned.has(s.id));
    }
    return [];
  }, [currentUser, shows]);

  const bandwidths = useMemo(
    () => calculateEditorBandwidths(users, episodes),
    [users, episodes]
  );

  const myNotifications = useMemo(
    () => (currentUser ? notifications.filter((n) => n.userId === currentUser.id) : []),
    [notifications, currentUser]
  );

  const pushNotification = (
    userId: string,
    type: AppNotification["type"],
    title: string,
    message: string,
    episodeId?: string
  ) => {
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        episodeId,
        type,
        title,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const pushEvent = (
    episodeId: string,
    epNo: string,
    showName: string,
    stage: PipelineStage | "sync",
    eventType: TaskEvent["eventType"],
    summary: string
  ) => {
    setEvents((prev) => [
      {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        episodeId,
        epNo,
        showName,
        actorName: currentUser ? `${currentUser.name} (${currentUser.editorId})` : "System",
        stage,
        eventType,
        summary,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const pushToSheetWebhook = (
    tabName: string,
    sheetRowNumber: number,
    updates: Record<string, unknown>,
    meta?: { spreadsheetId?: string; taskId?: string; epNo?: string }
  ) => {
    const matchedShow = shows.find((s) => s.tabName === tabName);
    const spreadsheetId = meta?.spreadsheetId || matchedShow?.spreadsheetId;

    // Preferred path: Direct Google Sheets API v4 (zero Apps Script, Task-ID matched + Green/Red colors!)
    if (spreadsheetId) {
      const matchedEp = episodes.find(
        (e) =>
          e.showId === matchedShow?.id &&
          (meta?.taskId
            ? e.taskId === meta.taskId
            : e.sheetRowNumber === sheetRowNumber)
      );
      setSyncStatus(`Writing ${tabName} to Google Sheets...`);
      fetch("/api/sheets/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spreadsheetId,
          tabName,
          taskId: meta?.taskId || matchedEp?.taskId,
          epNo: meta?.epNo || matchedEp?.epNo,
          fallbackRowNumber: sheetRowNumber,
          patch: updates,
          users,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          setSyncStatus(
            d.ok
              ? `Synced ${tabName} (Row #${d.rowNumber || sheetRowNumber}) to Google Sheets`
              : `Saved in PocketMinch`
          );
        })
        .catch(() => setSyncStatus("Saved in PocketMinch"));
      return;
    }

    // Legacy fallback if show isn't connected via Google Sheets API yet
    setSyncStatus(`Syncing ${tabName} Row #${sheetRowNumber}...`);
    fetch("/api/sync/sheet-webhook", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tabName, sheetRowNumber, updates }),
    })
      .then((r) => r.json())
      .then((d) => {
        setSyncStatus(
          d.mode === "live-sheet"
            ? `Synced ${tabName} Row #${sheetRowNumber} to Google Sheets`
            : `Saved ${tabName} Row #${sheetRowNumber} • Live in App`
        );
      })
      .catch(() => setSyncStatus("Saved locally"));
  };

  const connectGoogleSheet: ApexStoreContextValue["connectGoogleSheet"] = async (
    sheetUrl
  ) => {
    setSyncStatus("Connecting Google Sheet...");
    try {
      const res = await fetch("/api/sheets/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sheetUrl,
          users,
          ownerBmId: currentUser?.id || "u-akram",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSyncStatus("Google Sheet connection failed");
        return {
          ok: false,
          message: data.error || "Could not connect Google Sheet.",
        };
      }

      const wb = data.workbook as ConnectedWorkbook;
      const incomingShows = (data.shows || []) as ShowTab[];
      const incomingEpisodes = (data.episodes || []) as EpisodeTask[];

      setWorkbooks((prev) => [
        wb,
        ...prev.filter((w) => w.spreadsheetId !== wb.spreadsheetId),
      ]);

      setExtraBrands((prev) =>
        prev.includes(wb.title) ? prev : [...prev, wb.title]
      );

      // Non-destructive merge of shows (preserve existing priorities)
      setShows((prev) => {
        const existingMap = new Map(prev.map((s) => [s.id, s]));
        const next = [...prev];
        for (const inc of incomingShows) {
          const ex = existingMap.get(inc.id);
          if (ex) {
            const idx = next.findIndex((s) => s.id === inc.id);
            if (idx >= 0) {
              next[idx] = {
                ...ex,
                tabName: inc.tabName,
                brandName: inc.brandName,
                workbookId: wb.id,
                spreadsheetId: wb.spreadsheetId,
                sheetGid: inc.sheetGid,
                targetEpisodes: Math.max(ex.targetEpisodes, inc.targetEpisodes),
              };
            }
          } else {
            next.push(inc);
          }
        }
        return next;
      });

      // Non-destructive merge of episodes (matched by showId::taskId, never wipes in-app edits!)
      let addedCount = 0;
      setEpisodes((prev) => {
        const byKey = new Map<string, number>();
        prev.forEach((ep, i) => {
          byKey.set(`${ep.showId}::${ep.taskId || ep.sheetRowNumber}`, i);
        });
        const next = [...prev];
        for (const inc of incomingEpisodes) {
          const key = `${inc.showId}::${inc.taskId || inc.sheetRowNumber}`;
          const exIdx = byKey.get(key);
          if (exIdx === undefined) {
            next.push(inc);
            addedCount += 1;
          } else {
            const ex = next[exIdx];
            next[exIdx] = {
              ...ex,
              sheetRowNumber: inc.sheetRowNumber,
              rawVideoUrl: ex.rawVideoUrl || inc.rawVideoUrl,
              scriptUrl: ex.scriptUrl || inc.scriptUrl,
              lastSyncedAt: inc.lastSyncedAt,
            };
          }
        }
        return next;
      });

      setSyncStatus(`Connected "${wb.title}" • Google Sheets API`);
      return {
        ok: true,
        workbookTitle: wb.title,
        message:
          addedCount > 0
            ? `Connected "${wb.title}" - ${incomingShows.length} tab(s), ${addedCount} new episode(s) imported.`
            : `Synced "${wb.title}" - all ${incomingShows.length} tab(s) up to date (in-app edits preserved).`,
      };
    } catch {
      setSyncStatus("Google Sheet connection failed");
      return {
        ok: false,
        message: "Network error while connecting to Google Sheets API.",
      };
    }
  };

  const syncWorkbook: ApexStoreContextValue["syncWorkbook"] = async (
    workbookId
  ) => {
    const wb = workbooks.find((w) => w.id === workbookId);
    if (!wb) return { ok: false, message: "Workbook not found." };
    return connectGoogleSheet(wb.sheetUrl);
  };

  const toggleArchiveWorkbook = (workbookId: string) => {
    setWorkbooks((prev) =>
      prev.map((w) =>
        w.id === workbookId ? { ...w, archived: !w.archived } : w
      )
    );
  };

  const loginAsUser = (userId: string) => setCurrentUserId(userId);
  const logout = () => {
    setCurrentUserId(null);
    supabase?.auth.signOut();
  };

  const setMyPresence = (status: PresenceStatus) => {
    if (!currentUser) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id ? { ...u, presenceStatus: status } : u
      )
    );
  };

  const addUser: ApexStoreContextValue["addUser"] = (payload) => {
    if (currentUser?.role !== "admin") {
      return { ok: false, error: "Only Admins can add team members." };
    }
    const cleanId = payload.editorId.trim().toUpperCase();
    if (users.some((u) => u.editorId.toUpperCase() === cleanId)) {
      return { ok: false, error: `ID "${cleanId}" is already in use.` };
    }
    const newUser: UserProfile = {
      id: `u-${Date.now()}`,
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      editorId: cleanId,
      sheetAlias: payload.name.trim(),
      role: payload.role,
      seniority:
        payload.role === "editor" ? payload.seniority || "Senior" : undefined,
      dailyCapacity: payload.role === "editor" ? payload.dailyCapacity : 0,
      presenceStatus: "available",
      managedShowIds: payload.role === "bm" ? payload.managedShowIds || [] : undefined,
      active: true,
    };
    setUsers((prev) => [...prev, newUser]);
    pushEvent(
      "system",
      "-",
      "Team",
      "sync",
      "team_change",
      `Added ${newUser.name} (${newUser.editorId}) as ${newUser.role.toUpperCase()}`
    );
    return { ok: true };
  };

  const updateUser = (userId: string, patch: Partial<UserProfile>) => {
    if (currentUser?.role !== "admin") return;
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
  };

  const addShowTab = (
    tabName: string,
    brandName: string,
    targetEpisodes: number,
    priority: ShowPriority = "MEDIUM"
  ) => {
    if (!currentUser || currentUser.role === "editor") return null;
    const cleanBrand = brandName.trim() || "Pocket - Apex Internal 2";
    const matchedWb = workbooks.find(
      (w) => w.title.trim().toLowerCase() === cleanBrand.toLowerCase()
    );
    const newShow: ShowTab = {
      id: `show-${Date.now()}`,
      tabName: tabName.trim(),
      brandName: cleanBrand,
      targetEpisodes: targetEpisodes || 20,
      ownerBmId: currentUser.id,
      priority,
      workbookId: matchedWb?.id,
      spreadsheetId: matchedWb?.spreadsheetId,
    };
    setShows((prev) => [...prev, newShow]);
    if (currentUser.role === "bm") {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, managedShowIds: [...(u.managedShowIds || []), newShow.id] }
            : u
        )
      );
    }

    // Automatically create the real Show tab + 19-column template in the attached Google Sheet!
    if (matchedWb?.spreadsheetId) {
      setSyncStatus(`Creating tab "${newShow.tabName}" in Google Sheets...`);
      fetch("/api/sheets/tab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_tab",
          spreadsheetId: matchedWb.spreadsheetId,
          tabName: newShow.tabName,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          setSyncStatus(
            d.ok
              ? `Created "${newShow.tabName}" tab in Google Sheets`
              : `Created "${newShow.tabName}" in PocketMinch`
          );
        })
        .catch(() => {});
    }

    return newShow;
  };

  const updateShowPriority = (showId: string, priority: ShowPriority) => {
    if (!currentUser || currentUser.role === "editor") return;
    setShows((prev) =>
      prev.map((s) => (s.id === showId ? { ...s, priority } : s))
    );
  };

  const renameShowTab = (showId: string, newName: string) => {
    const clean = newName.trim();
    if (!currentUser || currentUser.role === "editor" || !clean) return;
    setShows((prev) =>
      prev.map((s) => (s.id === showId ? { ...s, tabName: clean } : s))
    );
  };

  const duplicateShowTab = (showId: string): ShowTab | null => {
    if (!currentUser || currentUser.role === "editor") return null;
    const src = shows.find((s) => s.id === showId);
    if (!src) return null;
    const copyId = `show-${Date.now()}`;
    const copyShow: ShowTab = {
      ...src,
      id: copyId,
      tabName: `${src.tabName} (Copy)`,
      sheetGid: undefined,
    };
    const srcEpisodes = episodes.filter((e) => e.showId === showId);
    const now = new Date().toISOString();
    const clonedEps: EpisodeTask[] = srcEpisodes.map((ep, idx) => ({
      ...ep,
      id: `ep-${Date.now()}-${idx}`,
      showId: copyId,
      updatedAt: now,
    }));

    setShows((prev) => {
      const idx = prev.findIndex((s) => s.id === showId);
      const next = [...prev];
      next.splice(idx + 1, 0, copyShow);
      return next;
    });
    if (clonedEps.length > 0) {
      setEpisodes((prev) => [...prev, ...clonedEps]);
    }
    if (currentUser.role === "bm") {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, managedShowIds: [...(u.managedShowIds || []), copyId] }
            : u
        )
      );
    }
    return copyShow;
  };

  const deleteShowTab = (showId: string) => {
    if (!currentUser || currentUser.role === "editor") return;
    setShows((prev) => prev.filter((s) => s.id !== showId));
    setEpisodes((prev) => prev.filter((e) => e.showId !== showId));
  };

  const reorderShowTabs = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setShows((prev) => {
      const fromIdx = prev.findIndex((s) => s.id === sourceId);
      const toIdx = prev.findIndex((s) => s.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const bulkAddEpisodes: ApexStoreContextValue["bulkAddEpisodes"] = (showId, rows) => {
    if (!currentUser || currentUser.role === "editor") return 0;
    const show = shows.find((s) => s.id === showId);
    if (!show) return 0;

    const existingMaxRow = episodes
      .filter((e) => e.showId === showId)
      .reduce((m, e) => Math.max(m, e.sheetRowNumber), 1);

    const now = new Date().toISOString();
    const created: EpisodeTask[] = rows.map((r, idx) => {
      const matchedEditor = r.edit1EditorTag
        ? users.find(
            (u) =>
              u.role === "editor" &&
              (u.editorId.toLowerCase() === r.edit1EditorTag!.toLowerCase() ||
                u.sheetAlias.toLowerCase() === r.edit1EditorTag!.toLowerCase() ||
                u.name.toLowerCase() === r.edit1EditorTag!.toLowerCase())
          )
        : undefined;

      return {
        id: `ep-${Date.now()}-${idx}`,
        showId,
        sheetRowNumber: existingMaxRow + idx + 1,
        epNo: r.epNo.trim(),
        taskId: r.taskId.trim(),
        remarks: matchedEditor ? "IN_PROGRESS" : "UNASSIGNED",
        rawVideoUrl: r.rawVideoUrl?.trim() || "",
        scriptUrl: r.scriptUrl?.trim() || "",
        initialQcBy: "",
        qcEditorId: null,
        initialQcStatus: "Pending",
        edit1EditorId: matchedEditor?.id || null,
        edit1Status: matchedEditor ? "ASSIGNED" : "UNASSIGNED",
        edit1Link: "",
        edit1LinkColor: "NONE",
        qc1By: "",
        rev1EditorId: null,
        rev1Status: "NONE",
        rev1Link: "",
        rev1LinkColor: "NONE",
        rev2InputLink: "",
        qc2By: "",
        rev2EditorId: null,
        rev2Status: "NONE",
        rev2Link: "",
        rev2LinkColor: "NONE",
        uploadStatus: "PENDING",
        uploadedById: null,
        updatedAt: now,
      };
    });

    setEpisodes((prev) => [...prev, ...created]);
    pushEvent(
      created[0]?.id || "bulk",
      `${created[0]?.epNo || ""}–${created[created.length - 1]?.epNo || ""}`,
      show.tabName,
      "sync",
      "sheet_sync",
      `Bulk imported ${created.length} episodes into ${show.tabName}`
    );

    // Append newly added episodes directly into the attached Google Sheet tab!
    if (show.spreadsheetId && created.length > 0) {
      const sheetRows = created.map((ep) => {
        const editorName = ep.edit1EditorId
          ? users.find((u) => u.id === ep.edit1EditorId)?.sheetAlias || ""
          : "";
        return [
          ep.epNo,
          ep.taskId,
          ep.remarks,
          ep.rawVideoUrl,
          ep.scriptUrl,
          ep.initialQcBy,
          ep.initialQcStatus,
          editorName,
          ep.edit1Status,
          ep.edit1Link,
          ep.qc1By,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
        ];
      });
      fetch("/api/sheets/tab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "append_rows",
          spreadsheetId: show.spreadsheetId,
          tabName: show.tabName,
          rows: sheetRows,
        }),
      }).catch(() => {});
    }

    return created.length;
  };

  const assignEditor = (
    episodeId: string,
    stage: "qc" | "edit1" | "rev1" | "rev2",
    editorId: string | null,
    isOverride = false
  ) => {
    if (!currentUser || currentUser.role === "editor") return;
    const ep = episodes.find((e) => e.id === episodeId);
    if (!ep) return;
    const show = shows.find((s) => s.id === ep.showId);
    if (!show) return;

    if (
      currentUser.role === "bm" &&
      show.ownerBmId !== currentUser.id &&
      !(currentUser.managedShowIds || []).includes(show.id)
    ) {
      return;
    }

    const prevEditorId =
      stage === "qc"
        ? ep.qcEditorId || null
        : stage === "edit1"
        ? ep.edit1EditorId
        : stage === "rev1"
        ? ep.rev1EditorId
        : ep.rev2EditorId;
    const newEditor = users.find((u) => u.id === editorId);
    const isRealloc = Boolean(prevEditorId && prevEditorId !== editorId);

    setEpisodes((prev) =>
      prev.map((item) => {
        if (item.id !== episodeId) return item;
        if (stage === "qc") {
          return {
            ...item,
            qcEditorId: editorId,
            initialQcBy: newEditor?.name || "",
            initialQcStatus: editorId ? "Pending" : "Pending",
            updatedAt: new Date().toISOString(),
          };
        }
        if (stage === "edit1") {
          return {
            ...item,
            edit1EditorId: editorId,
            edit1Status: editorId ? "ASSIGNED" : "UNASSIGNED",
            remarks: editorId ? "IN_PROGRESS" : "UNASSIGNED",
            updatedAt: new Date().toISOString(),
          };
        }
        if (stage === "rev1") {
          return {
            ...item,
            rev1EditorId: editorId,
            rev1Status: editorId ? "ASSIGNED" : "NONE",
            updatedAt: new Date().toISOString(),
          };
        }
        return {
          ...item,
          rev2EditorId: editorId,
          rev2Status: editorId ? "ASSIGNED" : "NONE",
          updatedAt: new Date().toISOString(),
        };
      })
    );

    const stageLabel =
      stage === "qc"
        ? "QC Task (0.5)"
        : stage === "edit1"
        ? "1st Edit (1.0)"
        : stage === "rev1"
        ? "Rev 1 / Remarks (0.5)"
        : "Rev 2 (0.5)";

    pushEvent(
      ep.id,
      ep.epNo,
      show.tabName,
      stage,
      isRealloc ? "reallocated" : "assigned",
      newEditor
        ? `${isRealloc ? "Reallocated" : "Assigned"} ${stageLabel} to ${newEditor.name} (${newEditor.editorId})${
            isOverride ? " [Over Target]" : ""
          }`
        : `Unassigned ${stageLabel}`
    );

    if (newEditor) {
      pushNotification(
        newEditor.id,
        isRealloc ? "reallocated" : "assigned",
        `${isRealloc ? "Task Reallocated" : "New Task"} - ${show.tabName} EP ${ep.epNo}`,
        `${currentUser.name} assigned you ${stageLabel} (Task #${ep.taskId}).`,
        ep.id
      );
    }

    if (isRealloc && prevEditorId) {
      pushNotification(
        prevEditorId,
        "reallocated",
        `Task Reallocated - EP ${ep.epNo}`,
        `${show.tabName} EP ${ep.epNo} (${stageLabel}) moved to ${newEditor?.name || "Unassigned"}.`,
        ep.id
      );
    }

    const assignPatch: Partial<EpisodeTask> =
      stage === "qc"
        ? { qcEditorId: editorId, initialQcBy: newEditor?.name || "" }
        : stage === "edit1"
        ? {
            edit1EditorId: editorId,
            edit1Status: editorId ? "ASSIGNED" : "UNASSIGNED",
            remarks: editorId ? "IN_PROGRESS" : "UNASSIGNED",
          }
        : stage === "rev1"
        ? { rev1EditorId: editorId }
        : { rev2EditorId: editorId };

    pushToSheetWebhook(show.tabName, ep.sheetRowNumber, assignPatch, {
      spreadsheetId: show.spreadsheetId,
      taskId: ep.taskId,
      epNo: ep.epNo,
    });
  };

  const bulkAssignEditor = (
    episodeIds: string[],
    stage: "edit1" | "rev1" | "rev2",
    editorId: string
  ) => {
    for (const id of episodeIds) {
      assignEditor(id, stage, editorId, true);
    }
  };

  const bmReviewVideo: ApexStoreContextValue["bmReviewVideo"] = (
    episodeId,
    stage,
    decision,
    remark,
    assignNextEditorId
  ) => {
    if (!currentUser || currentUser.role === "editor") return;
    const ep = episodes.find((e) => e.id === episodeId);
    if (!ep) return;
    const show = shows.find((s) => s.id === ep.showId);
    if (!show) return;

    const nowIso = new Date().toISOString();
    const todayDateStr = getLocalTodayStr();
    const patch: Partial<EpisodeTask> = {
      reviewedAt: nowIso,
      completedDate: todayDateStr,
    };
    if (stage === "edit1") {
      patch.qc1By = currentUser.name;
      if (decision === "APPROVE") {
        patch.edit1LinkColor = "GREEN";
        patch.qc1Remark = "";
      } else {
        patch.edit1LinkColor = "RED";
        patch.qc1Remark = remark?.trim() || "Changes requested by BM";
        if (assignNextEditorId) {
          patch.rev1EditorId = assignNextEditorId;
          patch.rev1Status = "ASSIGNED";
        }
      }
    } else {
      patch.qc2By = currentUser.name;
      if (decision === "APPROVE") {
        patch.rev1LinkColor = "GREEN";
      } else {
        patch.rev1LinkColor = "RED";
        if (assignNextEditorId) {
          patch.rev2EditorId = assignNextEditorId;
          patch.rev2Status = "ASSIGNED";
        }
      }
    }

    setEpisodes((prev) =>
      prev.map((item) =>
        item.id === episodeId
          ? { ...item, ...patch, updatedAt: new Date().toISOString() }
          : item
      )
    );

    const nextEditor = assignNextEditorId
      ? users.find((u) => u.id === assignNextEditorId)
      : null;

    pushEvent(
      ep.id,
      ep.epNo,
      show.tabName,
      stage,
      decision === "APPROVE" ? "qc_approved" : "qc_rejected",
      decision === "APPROVE"
        ? `BM Approved ${stage.toUpperCase()} -> Marked GREEN`
        : `BM Marked ${stage.toUpperCase()} RED ("${remark || "Changes needed"}")${
            nextEditor ? ` & assigned revision to ${nextEditor.name}` : ""
          }`
    );

    if (decision === "REMARK" && nextEditor) {
      pushNotification(
        nextEditor.id,
        "qc_remark",
        `Revision Remarks Assigned - ${show.tabName} EP ${ep.epNo}`,
        `${currentUser.name} marked ${stage.toUpperCase()} RED with remark: "${
          remark || "Changes requested"
        }" and assigned you the revision (0.5 slot).`,
        ep.id
      );
    }

    pushToSheetWebhook(show.tabName, ep.sheetRowNumber, patch);
  };

  const updateEpisodeCell = (
    episodeId: string,
    patch: Partial<EpisodeTask>,
    summary: string,
    stage: PipelineStage
  ) => {
    if (!currentUser || currentUser.role === "editor") return;
    const ep = episodes.find((e) => e.id === episodeId);
    if (!ep) return;
    const show = shows.find((s) => s.id === ep.showId);
    if (!show) return;

    setEpisodes((prev) =>
      prev.map((item) =>
        item.id === episodeId
          ? { ...item, ...patch, updatedAt: new Date().toISOString() }
          : item
      )
    );
    pushEvent(ep.id, ep.epNo, show.tabName, stage, "status_changed", summary);
    pushToSheetWebhook(show.tabName, ep.sheetRowNumber, patch);
  };

  const editorUpdateMyTask: ApexStoreContextValue["editorUpdateMyTask"] = (
    episodeId,
    stage,
    status,
    link,
    flagReason
  ) => {
    if (!currentUser) return { ok: false, error: "Not logged in" };
    const ep = episodes.find((e) => e.id === episodeId);
    if (!ep) return { ok: false, error: "Episode not found" };

    const assignedOwner =
      stage === "qc"
        ? ep.qcEditorId
        : stage === "edit1"
        ? ep.edit1EditorId
        : stage === "rev1"
        ? ep.rev1EditorId
        : ep.rev2EditorId;

    if (assignedOwner !== currentUser.id) {
      return {
        ok: false,
        error: "Unauthorized: You can only update tasks assigned to your Editor ID.",
      };
    }

    const show = shows.find((s) => s.id === ep.showId);
    const patch: Partial<EpisodeTask> = {};
    const todayDateStr = getLocalTodayStr();

    if (stage === "qc") {
      patch.initialQcStatus =
        status === "DONE"
          ? "Qc done"
          : status === "IN_PROGRESS"
          ? "IN_PROGRESS"
          : status === "PAUSED"
          ? "PAUSED"
          : status === "FLAG"
          ? "FLAG"
          : "Pending";
      if (status === "FLAG") {
        patch.edit1FlagReason = flagReason || "Flagged during QC";
        patch.remarks = "FLAGGED";
      }
      if (status === "DONE") patch.completedDate = todayDateStr;
    } else if (stage === "edit1") {
      patch.edit1Status = status;
      if (link !== undefined) patch.edit1Link = link;
      if (status === "FLAG") {
        patch.edit1LinkColor = "RED";
        patch.edit1FlagReason = flagReason;
        patch.remarks = "FLAGGED";
      } else if (status === "DONE") {
        // Leave link color NONE until BM reviews & marks Green or Red!
        patch.edit1LinkColor = "NONE";
        patch.remarks = "IN_PROGRESS";
        patch.completedDate = todayDateStr;
      }
    } else if (stage === "rev1") {
      patch.rev1Status = status;
      if (link !== undefined) patch.rev1Link = link;
      if (status === "FLAG") {
        patch.rev1LinkColor = "RED";
        patch.rev1FlagReason = flagReason;
        patch.remarks = "FLAGGED";
      } else if (status === "DONE") {
        patch.rev1LinkColor = "NONE";
        patch.completedDate = todayDateStr;
      }
    } else {
      patch.rev2Status = status;
      if (link !== undefined) patch.rev2Link = link;
      if (status === "FLAG") patch.rev2LinkColor = "RED";
      else if (status === "DONE") {
        patch.rev2LinkColor = "NONE";
        patch.completedDate = todayDateStr;
      }
    }

    setEpisodes((prev) =>
      prev.map((item) =>
        item.id === episodeId
          ? { ...item, ...patch, updatedAt: new Date().toISOString() }
          : item
      )
    );

    if (show) {
      pushEvent(
        ep.id,
        ep.epNo,
        show.tabName,
        stage,
        status === "FLAG" ? "flagged" : "status_changed",
        status === "FLAG"
          ? `Flagged ${stage.toUpperCase()}: ${flagReason}`
          : status === "DONE"
          ? `Submitted ${stage.toUpperCase()} for BM Review`
          : `Set ${stage.toUpperCase()} -> ${status}`
      );

      if (status === "FLAG") {
        pushNotification(
          show.ownerBmId,
          "flagged",
          `Red Flag - ${show.tabName} EP ${ep.epNo}`,
          `${currentUser.name} (${currentUser.editorId}) flagged ${stage.toUpperCase()}: "${flagReason}".`,
          ep.id
        );
      } else if (status === "DONE" && stage !== "qc") {
        pushNotification(
          show.ownerBmId,
          "assigned",
          `Ready for Review - ${show.tabName} EP ${ep.epNo}`,
          `${currentUser.name} submitted ${stage.toUpperCase()} link for your QC approval.`,
          ep.id
        );
      }

      pushToSheetWebhook(show.tabName, ep.sheetRowNumber, patch);
    }

    return { ok: true };
  };

  const submitEod = (notes: string, endShift = true) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    const myNameLower = currentUser.name.trim().toLowerCase();

    const edit1Completed = episodes.filter(
      (e) => e.edit1EditorId === currentUser.id && e.edit1Status === "DONE"
    ).length;

    const revCompleted = episodes.filter(
      (e) =>
        (e.rev1EditorId === currentUser.id && e.rev1Status === "DONE") ||
        (e.rev2EditorId === currentUser.id && e.rev2Status === "DONE")
    ).length;

    // Initial QC done by this user (counts 0.5 even if they also did 1st edit -> 0.5 + 0.5 = 1.0!)
    const initialQcDone = episodes.filter(
      (e) =>
        (e.qcEditorId === currentUser.id ||
          (e.initialQcBy && e.initialQcBy.trim().toLowerCase() === myNameLower)) &&
        (e.initialQcStatus === "Qc done" || e.edit1Status === "DONE")
    ).length;

    // Final BM QC reviews done by this user (0.5 each)
    const bmQcReviewed = episodes.filter(
      (e) =>
        (e.qc1By &&
          e.qc1By.trim().toLowerCase() === myNameLower &&
          (e.edit1LinkColor === "GREEN" || e.edit1LinkColor === "RED")) ||
        (e.qc2By &&
          e.qc2By.trim().toLowerCase() === myNameLower &&
          (e.rev1LinkColor === "GREEN" || e.rev1LinkColor === "RED"))
    ).length;

    const qcCompleted = initialQcDone + bmQcReviewed;

    const flaggedCount = episodes.filter(
      (e) =>
        (e.edit1EditorId === currentUser.id && e.edit1Status === "FLAG") ||
        (e.rev1EditorId === currentUser.id && e.rev1Status === "FLAG") ||
        (e.qcEditorId === currentUser.id && e.initialQcStatus === "FLAG")
    ).length;

    const weightedPoints = Number(
      (edit1Completed * 0.5 + revCompleted * 0.5 + qcCompleted * 0.5).toFixed(1)
    );

    const entry: EodSubmission = {
      id: `eod-${Date.now()}`,
      editorId: currentUser.id,
      editorName: currentUser.name,
      editorTag: currentUser.editorId,
      submitterRole: currentUser.role,
      logDate: new Date().toISOString().slice(0, 10),
      edit1Completed,
      revCompleted,
      qcCompleted,
      bmQcReviewed,
      flaggedCount,
      weightedPoints,
      notes,
      submittedAt: new Date().toISOString(),
    };

    setEodSubmissions((prev) => [
      entry,
      ...prev.filter(
        (x) => !(x.editorId === currentUser.id && x.logDate === entry.logDate)
      ),
    ]);

    // End shift resets today's completed count to 0 while keeping any unfinished/pending tasks in the stack!
    if (endShift) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id ? { ...u, lastShiftEndedAt: nowIso } : u
        )
      );
    }

    users
      .filter((u) => (u.role === "bm" || u.role === "admin") && u.id !== currentUser.id)
      .forEach((mgr) =>
        pushNotification(
          mgr.id,
          "eod",
          `EOD Submitted - ${currentUser.name} (${currentUser.editorId})`,
          `${edit1Completed} Edits, ${qcCompleted} QCs, ${revCompleted} Revisions (${entry.weightedPoints} pts).`
        )
      );
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.userId === currentUser.id ? { ...n, read: true } : n))
    );
  };

  const clearMyNotifications = () => {
    if (!currentUser) return;
    setNotifications((prev) => prev.filter((n) => n.userId !== currentUser.id));
  };

  const brands = useMemo(() => {
    const set = new Set<string>(extraBrands);
    shows.forEach((s) => set.add(s.brandName));
    return Array.from(set);
  }, [extraBrands, shows]);

  const addBrand = (brandName: string) => {
    const clean = brandName.trim();
    if (!clean) return;
    setExtraBrands((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
  };

  const addEpisodeComment = (
    episodeId: string,
    message: string,
    timestampTag?: string
  ) => {
    if (!currentUser || !message.trim()) return;
    const ep = episodes.find((e) => e.id === episodeId);
    if (!ep) return;
    const show = shows.find((s) => s.id === ep.showId);

    const newComment: EpisodeComment = {
      id: `c-${Date.now()}`,
      episodeId,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      timestampTag: timestampTag?.trim() || undefined,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    setComments((prev) => [...prev, newComment]);

    // Notify the other party (BM <-> Editor)
    if (currentUser.role === "editor" && show) {
      pushNotification(
        show.ownerBmId,
        "qc_remark",
        `New Comment - ${show.tabName} EP ${ep.epNo}`,
        `${currentUser.name}: "${newComment.message}"`,
        ep.id
      );
    } else if (ep.edit1EditorId && ep.edit1EditorId !== currentUser.id) {
      pushNotification(
        ep.edit1EditorId,
        "qc_remark",
        `Comment on EP ${ep.epNo}${newComment.timestampTag ? ` (${newComment.timestampTag})` : ""}`,
        `${currentUser.name}: "${newComment.message}"`,
        ep.id
      );
    }
  };

  const requestNextTask = (note?: string) => {
    if (!currentUser || currentUser.role !== "editor") return;
    const req: TaskRequest = {
      id: `req-${Date.now()}`,
      editorId: currentUser.id,
      editorName: currentUser.name,
      editorTag: currentUser.editorId,
      note: note?.trim() || "Available for next episode!",
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    setTaskRequests((prev) => [req, ...prev]);

    users
      .filter((u) => u.role === "bm" || u.role === "admin")
      .forEach((mgr) =>
        pushNotification(
          mgr.id,
          "assigned",
          `Task Requested - ${currentUser.name} (${currentUser.editorId})`,
          `${currentUser.name} is ready for work: "${req.note}"`
        )
      );
  };

  const fulfillTaskRequest = (
    requestId: string
  ): { ok: boolean; message: string } => {
    if (!currentUser || currentUser.role === "editor") {
      return { ok: false, message: "Only BMs/Admins can fulfill task requests." };
    }
    const req = taskRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, message: "Request not found." };

    const authShowIds = new Set(authorizedShows.map((s) => s.id));
    const nextUnassigned = episodes.find(
      (e) => authShowIds.has(e.showId) && !e.edit1EditorId
    );
    if (!nextUnassigned) {
      return {
        ok: false,
        message: "No unassigned episodes left in your authorized shows.",
      };
    }

    const showName =
      shows.find((s) => s.id === nextUnassigned.showId)?.tabName || "Show";
    assignEditor(nextUnassigned.id, "edit1", req.editorId, true);

    setTaskRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: "fulfilled",
              assignedEpSummary: `${showName} EP ${nextUnassigned.epNo}`,
            }
          : r
      )
    );
    return {
      ok: true,
      message: `Assigned ${showName} EP ${nextUnassigned.epNo} to ${req.editorName}.`,
    };
  };

  const syncFromGoogleSheet = async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    setSyncStatus("Pulling live Google Sheet...");
    try {
      const res = await fetch("/api/sync/sheet-webhook", {
        method: "GET",
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSyncStatus("Google Sheet sync error");
        return { ok: false, message: data.error || "Sync failed" };
      }

      isRemoteApplyingRef.current = true;
      if (Array.isArray(data.users)) setUsers(data.users);
      if (Array.isArray(data.shows)) setShows(data.shows);
      if (Array.isArray(data.episodes)) setEpisodes(data.episodes);
      if (data.brandName) setExtraBrands([data.brandName]);
      setTimeout(() => {
        isRemoteApplyingRef.current = false;
      }, 200);

      setSyncStatus(
        `Synced ${data.showCount} tabs • ${data.episodeCount} episodes`
      );
      return {
        ok: true,
        message: `Loaded ${data.showCount} tabs & ${data.episodeCount} episodes from ${data.brandName}!`,
      };
    } catch {
      setSyncStatus("Sync network error");
      return { ok: false, message: "Network error while pulling sheet" };
    }
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUsers(SEED_USERS);
    setShows(SEED_SHOWS);
    setEpisodes(SEED_EPISODES);
    setNotifications(SEED_NOTIFICATIONS);
    setEvents(SEED_EVENTS);
    setEodSubmissions([]);
    setComments(SEED_COMMENTS);
    setTaskRequests(SEED_TASK_REQUESTS);
    setExtraBrands(["Pocket - Apex Internal 2"]);
  };

  return (
    <ApexStoreContext.Provider
      value={{
        hydrated,
        currentUser,
        users,
        shows,
        authorizedShows,
        episodes,
        bandwidths,
        notifications,
        myNotifications,
        events,
        eodSubmissions,
        comments,
        taskRequests,
        brands,
        workbooks,
        syncStatus,
        loginAsUser,
        logout,
        setMyPresence,
        addEpisodeComment,
        requestNextTask,
        fulfillTaskRequest,
        addBrand,
        addUser,
        updateUser,
        addShowTab,
        updateShowPriority,
        renameShowTab,
        duplicateShowTab,
        deleteShowTab,
        reorderShowTabs,
        bulkAddEpisodes,
        assignEditor,
        bulkAssignEditor,
        bmReviewVideo,
        updateEpisodeCell,
        editorUpdateMyTask,
        submitEod,
        connectGoogleSheet,
        syncWorkbook,
        toggleArchiveWorkbook,
        syncFromGoogleSheet,
        markAllNotificationsRead,
        clearMyNotifications,
        resetDemoData,
      }}
    >
      {children}
    </ApexStoreContext.Provider>
  );
}

export function useApexStore() {
  const ctx = useContext(ApexStoreContext);
  if (!ctx) throw new Error("useApexStore must be used inside ApexStoreProvider");
  return ctx;
}
