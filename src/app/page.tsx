"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useApexStore } from "@/context/ApexStoreContext";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  ClipboardList,
  FileSpreadsheet,
  Gauge,
  Kanban,
  Link2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from "lucide-react";

type ShowcaseTab = "SHEET" | "KANBAN" | "BANDWIDTH" | "EOD";

export default function LandingPage() {
  const { currentUser } = useApexStore();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("SHEET");
  const [demoApproved, setDemoApproved] = useState(true);

  const workspaceHref = currentUser
    ? currentUser.role === "editor"
      ? "/my-tasks"
      : currentUser.role === "bm"
      ? "/sheet"
      : "/overview"
    : "/login";

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      {/* Apple-Style Minimal Frosted Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0]/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/pocketminch-logo.png"
              alt="PocketMinch"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827]">
              PocketMinch
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#52525B] md:flex">
            <a href="#preview" className="transition-colors hover:text-[#111827]">
              Product
            </a>
            <a href="#highlights" className="transition-colors hover:text-[#111827]">
              Capabilities
            </a>
            <a href="#workspaces" className="transition-colors hover:text-[#111827]">
              Workspaces
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#52525B] transition-colors hover:text-[#111827]"
            >
              Sign in
            </Link>
            <Link
              href={workspaceHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-1.5 text-[13px] font-medium text-white shadow-xs shadow-[#0071E3]/20 transition-colors hover:bg-[#0062C4]"
            >
              {currentUser ? "Open App" : "Get Started"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section - Apple Typographic Restraint + Live Interactive Window */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F8FAFC] via-white to-white px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center animate-slide-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 text-[12px] font-medium text-[#52525B]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live two-way Google Sheets sync · Zero Apps Script
            </div>

            <h1 className="text-[38px] font-semibold leading-[1.05] tracking-[-0.04em] text-[#111827] sm:text-[62px]">
              Video production,{" "}
              <span className="bg-gradient-to-r from-[#0071E3] to-[#2563EB] bg-clip-text text-transparent">
                in perfect sync.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-[16px] leading-[1.55] text-[#52525B] sm:text-[18px]">
              Spreadsheet speed for Brand Managers. Unified Kanban for Editors.
              Weighted bandwidth and EOD logs that compile themselves.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={workspaceHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-6 py-3 text-[14px] font-medium text-white shadow-sm shadow-[#0071E3]/25 transition-colors hover:bg-[#0062C4]"
              >
                {currentUser ? "Enter Workspace" : "Sign in to PocketMinch"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#preview"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-6 py-3 text-[14px] font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC]"
              >
                Explore Interactive Preview
              </a>
            </div>
          </div>

          {/* Interactive Product Showcase (Slack / Jira / Apple Style) */}
          <div id="preview" className="mx-auto mt-16 max-w-5xl">
            {/* Segmented Pill Control */}
            <div className="mb-6 flex justify-center">
              <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]/80 p-1">
                {[
                  { key: "SHEET" as const, label: "Production Sheet", icon: FileSpreadsheet },
                  { key: "KANBAN" as const, label: "Unified Kanban", icon: Kanban },
                  { key: "BANDWIDTH" as const, label: "Live Bandwidth", icon: Gauge },
                  { key: "EOD" as const, label: "Auto EOD & MIS", icon: ClipboardList },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-all ${
                        active
                          ? "bg-white text-[#111827] shadow-xs ring-1 ring-[#E2E8F0]"
                          : "text-[#52525B] hover:text-[#111827]"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          active ? "text-[#5B5FC7]" : "text-[#9CA3AF]"
                        }`}
                      />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Elevated Floating Product Window */}
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-slate-200/60">
              {/* macOS Window Chrome */}
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FAFAFC] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                </div>
                <span className="font-mono text-[11px] font-medium text-[#9CA3AF]">
                  pocketiminch.vercel.app /{" "}
                  {activeTab === "SHEET"
                    ? "sheet"
                    : activeTab === "KANBAN"
                    ? "my-tasks"
                    : activeTab === "BANDWIDTH"
                    ? "overview"
                    : "eod"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/80">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live Sync
                </span>
              </div>

              {/* Tab 1: Production Sheet Interactive Preview */}
              {activeTab === "SHEET" && (
                <div className="animate-fade-in p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                        Priority: High
                      </span>
                      <span className="text-[13px] font-semibold text-[#111827]">
                        Phoenix System (EP 181 - 220)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoApproved((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827] transition-colors hover:bg-[#F8FAFC]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#5B5FC7]" />
                      Click to toggle EP 183 QC:{" "}
                      <span
                        className={
                          demoApproved ? "font-semibold text-emerald-700" : "font-semibold text-rose-600"
                        }
                      >
                        {demoApproved ? "Approved (Green)" : "Remark (Red)"}
                      </span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                    <table className="w-full min-w-[640px] text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#52525B]">
                          <th className="px-3.5 py-2.5">EP NO</th>
                          <th className="px-3.5 py-2.5">Task ID</th>
                          <th className="px-3.5 py-2.5">1st Editor</th>
                          <th className="px-3.5 py-2.5">Edit Status</th>
                          <th className="px-3.5 py-2.5">1st Link (QC)</th>
                          <th className="px-3.5 py-2.5 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        <tr className="hover:bg-[#F8FAFC]">
                          <td className="px-3.5 py-3 font-semibold tabular-nums">181</td>
                          <td className="px-3.5 py-3 font-mono text-[12px] text-[#52525B] tabular-nums">115439</td>
                          <td className="px-3.5 py-3 font-medium">Pankaj</td>
                          <td className="px-3.5 py-3">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                              DONE
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/80">
                              f.io/ep181-final
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono text-[12px] font-semibold text-[#111827] tabular-nums">
                            1.0
                          </td>
                        </tr>
                        <tr className="hover:bg-[#F8FAFC]">
                          <td className="px-3.5 py-3 font-semibold tabular-nums">182</td>
                          <td className="px-3.5 py-3 font-mono text-[12px] text-[#52525B] tabular-nums">115440</td>
                          <td className="px-3.5 py-3 font-medium">
                            Farooq{" "}
                            <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                              Jr
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200/80">
                              IN PROGRESS
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-[12px] text-[#9CA3AF]">
                            Editing in progress...
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono text-[12px] font-semibold text-[#111827] tabular-nums">
                            0.5
                          </td>
                        </tr>
                        <tr className="hover:bg-[#F8FAFC]">
                          <td className="px-3.5 py-3 font-semibold tabular-nums">183</td>
                          <td className="px-3.5 py-3 font-mono text-[12px] text-[#52525B] tabular-nums">115754</td>
                          <td className="px-3.5 py-3 font-medium">Sushmita <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/80">Jr</span></td>
                          <td className="px-3.5 py-3">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                              DONE
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                                demoApproved
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                                  : "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                              }`}
                            >
                              {demoApproved ? "f.io/ep183 (Green)" : "f.io/ep183 (Red Remark)"}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono text-[12px] font-semibold text-[#111827] tabular-nums">
                            1.0
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 2: Unified Kanban Preview */}
              {activeTab === "KANBAN" && (
                <div className="animate-fade-in grid grid-cols-1 gap-4 p-5 sm:grid-cols-4 sm:p-6">
                  {[
                    {
                      title: "To Do",
                      count: 2,
                      badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
                      card: { ep: "EP 204", show: "Godseed", tag: "Edit Only · 0.5", tagBg: "bg-[#EEF2FF] text-[#4338CA]" },
                    },
                    {
                      title: "In Progress",
                      count: 1,
                      badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
                      card: { ep: "EP 182", show: "Phoenix System", tag: "QC + Edit · 1.0", tagBg: "bg-[#EEF2FF] text-[#4338CA]" },
                    },
                    {
                      title: "Paused / Flagged",
                      count: 1,
                      badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80",
                      card: { ep: "EP 199", show: "Trash to Legend", tag: "Red Remark · 0.5", tagBg: "bg-rose-50 text-rose-700" },
                    },
                    {
                      title: "Completed",
                      count: 4,
                      badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
                      card: { ep: "EP 181", show: "Phoenix System", tag: "Final QC · 0.5", tagBg: "bg-teal-50 text-teal-700" },
                    },
                  ].map((col) => (
                    <div key={col.title} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[#111827]">{col.title}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${col.badge}`}>
                          {col.count}
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${col.card.tagBg}`}>
                          {col.card.tag}
                        </span>
                        <p className="mt-2 text-[13px] font-semibold text-[#111827]">
                          {col.card.show} - {col.card.ep}
                        </p>
                        <p className="mt-1 text-[11px] text-[#52525B]">
                          Drag across columns or click Approve / Red Flag
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 3: Live Bandwidth & Shift Stack Preview */}
              {activeTab === "BANDWIDTH" && (
                <div className="animate-fade-in p-5 sm:p-6">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {[
                      { name: "Pradeep", role: "Senior", used: 10.0, cap: 12.0, color: "text-amber-700 bg-amber-50 ring-amber-200/80", note: "2.0 pts open" },
                      { name: "Farooq", role: "Jr", used: 5.0, cap: 7.0, color: "text-sky-700 bg-sky-50 ring-sky-200/80", note: "2.0 pending stack" },
                      { name: "Sushmita", role: "Jr", used: 9.0, cap: 9.0, color: "text-emerald-700 bg-emerald-50 ring-emerald-200/80", note: "Daily target met" },
                      { name: "Dibakar", role: "Senior", used: 0.0, cap: 12.0, color: "text-[#52525B] bg-slate-100 ring-slate-200", note: "Shift reset (0/12)" },
                    ].map((m) => (
                      <div key={m.name} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-semibold text-[#111827]">{m.name}</span>
                          {m.role === "Jr" && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                              Jr
                            </span>
                          )}
                        </div>
                        <p className="mt-2 font-mono text-[22px] font-semibold tracking-[-0.03em] text-[#111827] tabular-nums">
                          {m.used.toFixed(1)}
                          <span className="text-[14px] font-normal text-[#9CA3AF]">/{m.cap.toFixed(0)}</span>
                        </p>
                        <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${m.color}`}>
                          {m.note}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4: Auto EOD & MIS Preview */}
              {activeTab === "EOD" && (
                <div className="animate-fade-in p-5 sm:p-6">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      { label: "1st Edits (0.5)", val: "6", color: "text-emerald-700" },
                      { label: "QC Done (0.5)", val: "4", color: "text-sky-700" },
                      { label: "Revisions (0.5)", val: "2", color: "text-amber-700" },
                      { label: "Flagged", val: "0", color: "text-rose-600" },
                      { label: "Total Points", val: "6.0", color: "text-[#4338CA]" },
                    ].map((k) => (
                      <div key={k.label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <p className="text-[11px] font-medium text-[#52525B]">{k.label}</p>
                        <p className={`mt-1 text-[24px] font-semibold tracking-[-0.03em] tabular-nums ${k.color}`}>
                          {k.val}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[12px] text-[#52525B]">
                    Editors and Brand Managers submit EOD in one click - completed daily output resets to 0 on shift end while unfinished videos stay safely in the pending stack.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Apple Bento Capabilities Grid */}
      <section id="highlights" className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-24 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5B5FC7]">
              Built for Real Studios
            </p>
            <h2 className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-[#111827] sm:text-[38px]">
              Every bottleneck in video ops, engineered away.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Bento 1 (7 cols) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 lg:col-span-7">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
                <Link2 className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#111827]">
                Connect any Google Sheet in 10 seconds
              </h3>
              <p className="mt-2 max-w-prose text-[14px] leading-[1.6] text-[#52525B]">
                Zero Apps Script, zero triggers, zero secrets. Share any monthly sheet with one PocketMinch email, paste the URL, and every tab syncs live by Task ID - including Green and Red QC colors.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#52525B]">
                <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">1. Share Sheet</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
                <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">2. Paste URL</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
                <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-emerald-700 ring-1 ring-emerald-200/80">
                  Auto-stamps 19-col template
                </span>
              </div>
            </div>

            {/* Bento 2 (5 cols) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 lg:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA] ring-1 ring-[#C7D2FE]/80">
                <RefreshCw className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#111827]">
                Daily shift reset &amp; pending stack
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#52525B]">
                Completed videos reset cleanly to <span className="font-mono font-semibold text-[#111827]">0</span> when a shift ends, while unfinished episodes stay in the editor&apos;s active stack for tomorrow.
              </p>
            </div>

            {/* Bento 3 (5 cols) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 lg:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
                <Gauge className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#111827]">
                Weighted output (0.5 / 0.5 / 1.0)
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#52525B]">
                Edit only counts <span className="font-mono font-semibold text-[#111827]">0.5</span>, QC only counts <span className="font-mono font-semibold text-[#111827]">0.5</span>, and doing both totals <span className="font-mono font-semibold text-[#111827]">1.0</span>. Clear <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">Jr</span> hints keep assignments fair.
              </p>
            </div>

            {/* Bento 4 (7 cols) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 lg:col-span-7">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/80">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#111827]">
                GitHub-style work history &amp; priority Smart Assign
              </h3>
              <p className="mt-2 max-w-prose text-[14px] leading-[1.6] text-[#52525B]">
                Set High, Medium, or Low priority per Show and distribute unassigned episodes across Available editors in one click. Every completed cut and QC review logs automatically to Team MIS.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Isolated Workspaces (Microsoft / Slack Pattern) */}
      <section id="workspaces" className="border-t border-[#E2E8F0] bg-white px-4 py-24 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5B5FC7]">
              Role-Isolated By Design
            </p>
            <h2 className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-[#111827] sm:text-[38px]">
              One source of truth. Tailored to every seat.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Video,
                role: "Video Editors & Jr. Editors",
                desc: "Focused Daily Tasks Kanban, 1-click Request Task, private GitHub Work History, and zero manual EOD sheets.",
                bullets: ["Drag-and-drop 4-column board", "Manual Teams-style presence", "1-click EOD & shift reset"],
              },
              {
                icon: FileSpreadsheet,
                role: "Brand Managers",
                desc: "Manage multi-month Google Sheets with frozen tabs, priority Smart Assign, QC Review Kanban, and Team MIS.",
                bullets: ["10-second Google Sheet connect", "Green approve & Red remark sync", "Click any badge for live task popup"],
              },
              {
                icon: ShieldCheck,
                role: "Admins",
                desc: "Full studio visibility across all brands, Senior/Jr capacity caps, TAT & SLA analytics, and team-wide EOD logs.",
                bullets: ["Senior & Jr. Editor role control", "All Editor & BM EOD reports", "Multi-workbook archive & health"],
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.role}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6"
                >
                  <div>
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#111827]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.01em] text-[#111827]">
                      {item.role}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-[1.55] text-[#52525B]">
                      {item.desc}
                    </p>
                  </div>
                  <ul className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4 text-[12.5px] text-[#52525B]">
                    {item.bullets.map((b) => (
                      <li key={b} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Apple Closing CTA */}
      <section className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[#111827] sm:text-[40px]">
            Ready to leave WhatsApp task chasing behind?
          </h2>
          <p className="mt-3 text-[15px] text-[#52525B]">
            Sign in with Google or try any studio role in seconds.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              href={workspaceHref}
              className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-7 py-3 text-[14px] font-medium text-white shadow-sm shadow-[#0071E3]/25 transition-colors hover:bg-[#0062C4]"
            >
              {currentUser ? "Open PocketMinch" : "Sign in to PocketMinch"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-[12px] text-[#9CA3AF] sm:flex-row">
          <div className="flex items-center gap-2 font-medium text-[#52525B]">
            <img
              src="/pocketminch-logo.png"
              alt="PocketMinch"
              className="h-5 w-5 rounded object-contain"
            />
            <span>PocketMinch Production Workspace</span>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#52525B]">
            <span>Made with</span>
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 fill-[#0071E3]"
              aria-label="blue heart"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            <span>by Pankaj Yadav</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
