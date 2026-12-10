"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useApexStore } from "@/context/ApexStoreContext";
import { UserProfile } from "@/types/apex";
import { getInitials, getPresenceDot } from "@/components/AppShell";
import {
  ArrowRight,
  Clapperboard,
  FileSpreadsheet,
  ShieldCheck,
  Video,
} from "lucide-react";

export default function LoginPage() {
  const { users, loginAsUser } = useApexStore();
  const router = useRouter();

  const handleLogin = (user: UserProfile) => {
    loginAsUser(user.id);
    if (user.role === "editor") router.push("/my-tasks");
    else if (user.role === "bm") router.push("/sheet");
    else router.push("/overview");
  };

  const admins = users.filter((u) => u.role === "admin" && u.active);
  const bms = users.filter((u) => u.role === "bm" && u.active);
  const editors = users.filter((u) => u.role === "editor" && u.active);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F6FA] px-4 py-12 text-slate-900">
      <div className="w-full max-w-4xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5B5FC7] text-white shadow-md shadow-[#5B5FC7]/30">
            <Clapperboard className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sign in to Apex Studio OS
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Choose your role-isolated workspace — inspired by Microsoft Teams,
            Jira, Slack & GitHub.
          </p>
        </div>

        {/* 3 Clean White Fluent Cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Senior Manager / Admin */}
          <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#5B5FC7]">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider">
                Senior Manager
              </span>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Full control over team roles, bandwidth caps, all shows, Team MIS,
              and studio health analytics.
            </p>
            <div className="mt-auto space-y-2">
              {admins.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleLogin(u)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left text-xs transition hover:border-[#5B5FC7]/50 hover:bg-[#EEF2FF]/60"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF2FF] font-bold text-[#5B5FC7]">
                      {getInitials(u.name)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {u.editorId}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>

          {/* Brand Manager */}
          <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-indigo-600">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider">
                Brand Manager
              </span>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              In-app Google Sheet replica for assigned shows, bulk paste, QC
              Green/Red reviews, and Team MIS.
            </p>
            <div className="mt-auto space-y-2">
              {bms.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleLogin(u)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left text-xs transition hover:border-[#5B5FC7]/50 hover:bg-[#EEF2FF]/60"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 font-bold text-indigo-600">
                      {getInitials(u.name)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {u.editorId} • {u.managedShowIds?.length || 0} Shows
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>

          {/* Video Editor */}
          <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-emerald-600">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50">
                <Video className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider">
                Video Editor
              </span>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Daily Tasks Kanban board, Teams presence status, GitHub work
              history tiles, and 1-click EOD.
            </p>
            <div className="mt-auto max-h-56 space-y-2 overflow-y-auto pr-1">
              {editors.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleLogin(u)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs transition hover:border-emerald-400 hover:bg-emerald-50/50"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 font-bold text-emerald-700">
                      {getInitials(u.name)}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${getPresenceDot(
                          u.presenceStatus
                        )}`}
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {u.editorId} • Target {u.dailyCapacity.toFixed(1)}/day
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
