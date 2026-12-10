"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  FileSpreadsheet,
  Gauge,
  Kanban,
  ShieldCheck,
  Video,
} from "lucide-react";

type ShowcaseTab = "SHEET" | "BANDWIDTH" | "KANBAN" | "ACTIVITY";

export default function LandingPage() {
  const { currentUser } = useApexStore();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("SHEET");
  const [demoQcApproved, setDemoQcApproved] = useState(true);

  const workspaceHref = currentUser
    ? currentUser.role === "editor"
      ? "/my-tasks"
      : currentUser.role === "bm"
      ? "/sheet"
      : "/overview"
    : "/login";

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Apple / Fluent Minimal Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5B5FC7] text-white shadow-xs">
              <Clapperboard className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              Apex Studio
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-slate-500 md:flex">
            <a href="#showcase" className="transition hover:text-slate-900">
              Preview
            </a>
            <a href="#bento" className="transition hover:text-slate-900">
              Highlights
            </a>
            <a href="#roles" className="transition hover:text-slate-900">
              Workspaces
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href={workspaceHref}
              className="flex items-center gap-1.5 rounded-full bg-[#5B5FC7] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4B4FB5]"
            >
              {currentUser ? "Open App" : "Get Started"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section — Apple-level restraint + Fluent Acrylic Backdrop */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F5F7FF] via-white to-white px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#5B5FC7]/15 via-sky-300/15 to-emerald-300/15 blur-3xl" />

        <div className="relative mx-auto max-w-5xl text-center animate-slide-up">
          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.06]">
            Production, in{" "}
            <span className="bg-gradient-to-r from-[#5B5FC7] via-indigo-500 to-sky-500 bg-clip-text text-transparent">
              perfect sync.
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base text-slate-500 sm:text-lg">
            Sheets speed. Teams clarity. Zero WhatsApp chaos.
          </p>

          <div className="mt-7 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="flex items-center gap-2 rounded-full bg-[#5B5FC7] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#5B5FC7]/25 transition hover:-translate-y-0.5 hover:bg-[#4B4FB5]"
            >
              Sign in to Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#showcase"
              className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Try Interactive Preview
            </a>
          </div>

          {/* Interactive 4-Tab Live UI Showcase */}
          <div id="showcase" className="mx-auto mt-14 max-w-5xl">
            {/* Pill Tab Switcher */}
            <div className="mb-5 inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-slate-200/90 bg-white/90 p-1.5 shadow-sm backdrop-blur-md">
              {[
                { key: "SHEET" as const, label: "Production Sheet", icon: FileSpreadsheet },
                { key: "BANDWIDTH" as const, label: "Bandwidth Rings", icon: Gauge },
                { key: "KANBAN" as const, label: "Editor Kanban", icon: Kanban },
                { key: "ACTIVITY" as const, label: "Activity Tiles", icon: CalendarDays },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[#5B5FC7] text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Floating macOS / Fluent Window Frame */}
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-300/50">
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8F9FC] px-5 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="rounded-full bg-white px-3 py-0.5 font-mono text-[10px] font-medium text-slate-400 ring-1 ring-slate-200/80">
                  apex-studio.os / {activeTab.toLowerCase()}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Synced
                </span>
              </div>

              {/* Tab 1: Interactive Sheet Preview */}
              {activeTab === "SHEET" && (
                <div className="animate-fade-in p-5 text-left sm:p-7">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[#EEF2FF] px-2.5 py-1 text-xs font-bold text-[#5B5FC7]">
                        Pheonix System
                      </span>
                      <span className="text-xs text-slate-400">
                        Click the QC pill to test live status sync
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                      Two-Way Google Sheets Sync
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full min-w-[560px] text-left text-xs">
                      <thead className="bg-[#F8F9FA] text-[11px] font-bold text-slate-500">
                        <tr className="border-b border-slate-200">
                          <th className="px-4 py-2.5">EP NO</th>
                          <th className="px-4 py-2.5">1st Editor</th>
                          <th className="px-4 py-2.5">1st Link (QC)</th>
                          <th className="px-4 py-2.5">Revision</th>
                          <th className="px-4 py-2.5">Upload</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr>
                          <td className="px-4 py-3 font-bold">EP 181</td>
                          <td className="px-4 py-3">Pankaj · ED-01</td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setDemoQcApproved((v) => !v)}
                              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                                demoQcApproved
                                  ? "bg-emerald-500 text-white"
                                  : "bg-rose-500 text-white"
                              }`}
                            >
                              {demoQcApproved ? "✓ Green Approved" : "✕ Red Remarks"}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-500">Joy · ED-05</td>
                          <td className="px-4 py-3 font-bold text-emerald-600">YES</td>
                        </tr>
                        <tr className="bg-rose-50/40">
                          <td className="px-4 py-3 font-bold">EP 216</td>
                          <td className="px-4 py-3">Ayush · ED-04</td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold text-white">
                              🚩 Red Flagged
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-400">Slot Freed</td>
                          <td className="px-4 py-3 text-slate-400">PENDING</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-3 font-bold">EP 219</td>
                          <td className="px-4 py-3 text-[#5B5FC7] font-semibold">
                            ⚡ Auto-Assign Ready
                          </td>
                          <td className="px-4 py-3 text-slate-300">—</td>
                          <td className="px-4 py-3 text-slate-300">—</td>
                          <td className="px-4 py-3 text-slate-400">PENDING</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 2: Circular Bandwidth Progress Rings */}
              {activeTab === "BANDWIDTH" && (
                <div className="animate-fade-in p-6 sm:p-10">
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                    {[
                      { name: "Joy", init: "JY", load: "0.0 / 4.0", pct: 0, color: "#CBD5E1", dot: "bg-emerald-500", tag: "Available" },
                      { name: "Ayush", init: "AY", load: "2.5 / 5.0", pct: 50, color: "#F59E0B", dot: "bg-emerald-500", tag: "Active" },
                      { name: "Pankaj", init: "PK", load: "4.0 / 4.0", pct: 100, color: "#10B981", dot: "bg-emerald-500", tag: "Target Met" },
                      { name: "Sushmita", init: "SU", load: "3.5 / 3.0", pct: 100, color: "#EF4444", dot: "bg-rose-500", tag: "Over Cap" },
                    ].map((ed) => {
                      const r = 34;
                      const c = 2 * Math.PI * r;
                      const offset = ed.pct === 0 ? c : c - (ed.pct / 100) * c;
                      return (
                        <div
                          key={ed.name}
                          className="flex flex-col items-center rounded-2xl border border-slate-100 bg-[#F8F9FC] p-5"
                        >
                          <div className="relative flex h-20 w-20 items-center justify-center">
                            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                              <circle cx="40" cy="40" r={r} stroke="#E2E8F0" strokeWidth="5" fill="none" />
                              <circle
                                cx="40"
                                cy="40"
                                r={r}
                                stroke={ed.color}
                                strokeWidth="5"
                                strokeLinecap="round"
                                fill="none"
                                strokeDasharray={c}
                                strokeDashoffset={offset}
                              />
                            </svg>
                            <div className="absolute flex h-14 w-14 items-center justify-center rounded-full bg-white text-sm font-bold text-[#5B5FC7] shadow-xs">
                              {ed.init}
                            </div>
                            <span
                              className={`absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-white ${ed.dot}`}
                            />
                          </div>
                          <p className="mt-3 text-sm font-bold text-slate-900">{ed.name}</p>
                          <p className="font-mono text-xs font-semibold text-slate-600">{ed.load}</p>
                          <span className="mt-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                            {ed.tag}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 3: Editor Kanban Board */}
              {activeTab === "KANBAN" && (
                <div className="animate-fade-in grid grid-cols-1 gap-4 p-6 text-left sm:grid-cols-3">
                  {[
                    {
                      col: "To Do",
                      pill: "bg-amber-50 text-amber-700",
                      card: { ep: "EP 218", show: "Pheonix System", stage: "Revision · 0.5", color: "bg-rose-500" },
                    },
                    {
                      col: "In Progress",
                      pill: "bg-sky-50 text-sky-700",
                      card: { ep: "EP 217", show: "Pheonix System", stage: "1st Edit · 1.0", color: "bg-[#5B5FC7]" },
                    },
                    {
                      col: "Completed",
                      pill: "bg-emerald-50 text-emerald-700",
                      card: { ep: "EP 184", show: "Pheonix System", stage: "Approved Green", color: "bg-emerald-600" },
                    },
                  ].map((k) => (
                    <div key={k.col} className="space-y-3 rounded-2xl bg-[#F8F9FC] p-3.5">
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${k.pill}`}>
                        {k.col}
                      </span>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${k.card.color}`}>
                          {k.card.stage}
                        </span>
                        <p className="mt-2.5 text-sm font-bold text-slate-900">
                          {k.card.show} — {k.card.ep}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Drag tile to update live Sheet
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: GitHub Emerald Activity Tiles */}
              {activeTab === "ACTIVITY" && (
                <div className="animate-fade-in p-6 sm:p-10">
                  <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-[#F8F9FC] p-6">
                    <div className="mb-4 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        Pankaj (ED-01) — Daily Output Heatmap
                      </span>
                      <span className="font-mono font-bold text-emerald-600">
                        18.5 pts this week
                      </span>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      {[
                        0, 2, 3, 4, 1, 4, 3, 2, 0, 4, 4, 3,
                        1, 3, 4, 2, 4, 3, 0, 4, 2, 3, 4, 4,
                        2, 0, 3, 4, 3, 4, 4, 1, 3, 4, 2, 4,
                      ].map((lvl, idx) => (
                        <div
                          key={idx}
                          className={`aspect-square rounded-md ${
                            lvl === 0
                              ? "bg-[#EBEDF0]"
                              : lvl === 1
                              ? "bg-[#9BE9A8]"
                              : lvl === 2
                              ? "bg-[#40C463]"
                              : lvl === 3
                              ? "bg-[#30A14E]"
                              : "bg-[#216E39]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Apple-Style Minimal Impact Numbers */}
      <section className="border-y border-slate-100 bg-[#F8F9FC] px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 text-center sm:grid-cols-4">
          {[
            { num: "0", label: "WhatsApp task pings" },
            { num: "1", label: "Live source of truth" },
            { num: "4", label: "Synced video stages" },
            { num: "100%", label: "Role-isolated access" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-3xl font-extrabold tracking-tight text-[#5B5FC7] sm:text-4xl">
                {stat.num}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Visual Bento Grid (Show, Don't Tell) */}
      <section id="bento" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Designed like the tools you love.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Wide Visual Card 1: 4-Stage Pipeline */}
          <div className="rounded-3xl border border-slate-200/80 bg-[#F8F9FC] p-7 md:col-span-7">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5B5FC7]">
              End-to-End Pipeline
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              Every cut, remark, and upload in one row.
            </h3>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-xl bg-white px-3.5 py-2.5 text-slate-700 shadow-xs ring-1 ring-slate-200">
                1. Raw &amp; Script
              </span>
              <ArrowRight className="h-4 w-4 text-slate-300" />
              <span className="rounded-xl bg-[#5B5FC7] px-3.5 py-2.5 text-white shadow-xs">
                2. 1st Edit (1.0)
              </span>
              <ArrowRight className="h-4 w-4 text-slate-300" />
              <span className="rounded-xl bg-amber-400 px-3.5 py-2.5 text-slate-950 shadow-xs">
                3. QC &amp; Rev (0.5)
              </span>
              <ArrowRight className="h-4 w-4 text-slate-300" />
              <span className="rounded-xl bg-emerald-500 px-3.5 py-2.5 text-white shadow-xs">
                4. Uploaded ✓
              </span>
            </div>
          </div>

          {/* Visual Card 2: Frame.io Timecode Chip */}
          <div className="rounded-3xl border border-slate-200/80 bg-[#F8F9FC] p-7 md:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600">
              Timestamped QC
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              Pinpoint feedback, zero confusion.
            </h3>
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                  02:14
                </span>
                <span className="text-xs font-medium text-slate-700">
                  Duck BGM by -4dB on dialogue
                </span>
              </div>
            </div>
          </div>

          {/* Visual Card 3: Smart Auto-Assign */}
          <div className="rounded-3xl border border-slate-200/80 bg-[#F8F9FC] p-7 md:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Fair Workload
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              1-click Smart Auto-Assign.
            </h3>
            <div className="mt-5 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 shadow-xs ring-1 ring-slate-200/80">
                <span className="font-bold text-slate-800">EP 219</span>
                <span className="font-semibold text-[#5B5FC7]">→ Joy (2.0 → 3.0)</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 shadow-xs ring-1 ring-slate-200/80">
                <span className="font-bold text-slate-800">EP 220</span>
                <span className="font-semibold text-[#5B5FC7]">→ Ayush (2.5 → 3.5)</span>
              </div>
            </div>
          </div>

          {/* Wide Visual Card 4: Role Portals */}
          <div
            id="roles"
            className="rounded-3xl border border-slate-200/80 bg-[#F8F9FC] p-7 md:col-span-7"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Role-Isolated Portals
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              Three focused workspaces. Zero overlap.
            </h3>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { icon: ShieldCheck, title: "Senior Manager", sub: "Roles, Caps & MIS" },
                { icon: FileSpreadsheet, title: "Brand Manager", sub: "Sheet, QC & Auto-Assign" },
                { icon: Video, title: "Video Editor", sub: "Kanban, Tiles & EOD" },
              ].map((r) => {
                const Icon = r.icon;
                return (
                  <Link
                    key={r.title}
                    href="/login"
                    className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-[#5B5FC7]"
                  >
                    <Icon className="h-5 w-5 text-[#5B5FC7]" />
                    <p className="mt-2.5 text-xs font-bold text-slate-900">{r.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{r.sub}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Closing Visual Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#5B5FC7] via-indigo-600 to-sky-600 px-6 py-14 text-center text-white shadow-xl">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Ready to run your studio cleanly?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-indigo-100 sm:text-sm">
            Sign in with your studio account to open your role-isolated workspace.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-[#5B5FC7] shadow-md transition hover:scale-105"
            >
              Sign in now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-100 px-4 py-8 text-center text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          Apex Studio OS
        </span>{" "}
        • In-House Video Production Platform
      </footer>
    </div>
  );
}
