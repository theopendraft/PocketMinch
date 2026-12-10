"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Bell, Database, FileSpreadsheet, RotateCcw, User } from "lucide-react";

export default function SettingsPage() {
  const { currentUser, resetDemoData } = useApexStore();
  const [pushStatus, setPushStatus] = useState<string>(
    "Click to enable real-time browser push notifications"
  );

  const enablePush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPushStatus("Browser notifications not supported here.");
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(
      perm === "granted"
        ? "Browser push notifications enabled."
        : `Permission status: ${perm}`
    );
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Account profile, notifications, and Google Sheets two-way sync configuration"
      allowedRoles={["editor", "bm", "admin"]}
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <User className="h-4 w-4 text-[#5B5FC7]" />
            Account Profile
          </div>
          <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <p className="text-slate-400">Name</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {currentUser?.name}
              </p>
            </div>
            <div>
              <p className="text-slate-400">ID Tag</p>
              <p className="mt-0.5 font-mono font-semibold text-[#5B5FC7]">
                {currentUser?.editorId}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Role</p>
              <p className="mt-0.5 font-semibold uppercase text-slate-700">
                {currentUser?.role}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Email</p>
              <p className="mt-0.5 truncate text-slate-600">
                {currentUser?.email}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Bell className="h-4 w-4 text-emerald-500" />
                Browser Push Notifications
              </div>
              <p className="mt-1 text-xs text-slate-500">{pushStatus}</p>
            </div>
            <button
              type="button"
              onClick={enablePush}
              className="rounded-xl bg-[#5B5FC7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
            >
              Enable Push Alerts
            </button>
          </div>
        </section>

        {currentUser?.role !== "editor" && (
          <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Google Sheets Two-Way Sync (Apex Internal 2)
            </div>
            <p className="text-xs text-slate-500">
              In-app spreadsheet edits sync automatically to{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                /api/sync/sheet-webhook
              </code>
              . Paste{" "}
              <code className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[#5B5FC7]">
                scripts/apps-script-sync.gs
              </code>{" "}
              into Google Sheets → Extensions → Apps Script to enable live sync.
            </p>
            <div className="flex items-center gap-2 text-xs">
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-slate-500">Database Mode:</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                {isSupabaseConfigured
                  ? "Supabase PostgreSQL Live"
                  : "Local Persistent Demo"}
              </span>
            </div>
          </section>
        )}

        {currentUser?.role === "admin" && (
          <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-rose-600">
                  Reset Local Demo Dataset
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Restores default Apex Internal 2 shows, episodes, and team members.
                </p>
              </div>
              <button
                type="button"
                onClick={resetDemoData}
                className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Data
              </button>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
