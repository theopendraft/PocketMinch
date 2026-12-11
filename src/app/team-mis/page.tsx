"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell, getInitials, getPresenceDot } from "@/components/AppShell";
import { EditorActivityExplorer } from "@/components/EditorActivityExplorer";
import { useApexStore } from "@/context/ApexStoreContext";
import { Search, Users } from "lucide-react";

type RoleFilter = "ALL" | "SENIOR" | "JUNIOR" | "BM";

export default function TeamMisPage() {
  const { bandwidths } = useApexStore();
  const [selectedEditorId, setSelectedEditorId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("ALL");

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bandwidths.filter((b) => {
      if (filter === "SENIOR") {
        if (b.editor.role === "bm" || b.editor.seniority === "Junior") {
          return false;
        }
      } else if (filter === "JUNIOR") {
        if (b.editor.seniority !== "Junior") return false;
      } else if (filter === "BM") {
        if (b.editor.role !== "bm") return false;
      }

      if (!q) return true;
      return (
        b.editor.name.toLowerCase().includes(q) ||
        b.editor.editorId.toLowerCase().includes(q)
      );
    });
  }, [bandwidths, search, filter]);

  useEffect(() => {
    if (!selectedEditorId && bandwidths.length > 0) {
      setSelectedEditorId(bandwidths[0].editor.id);
    }
  }, [bandwidths, selectedEditorId]);

  const counts = useMemo(() => {
    let senior = 0;
    let junior = 0;
    let bm = 0;
    for (const b of bandwidths) {
      if (b.editor.role === "bm") bm += 1;
      else if (b.editor.seniority === "Junior") junior += 1;
      else senior += 1;
    }
    return { all: bandwidths.length, senior, junior, bm };
  }, [bandwidths]);

  return (
    <AppShell
      title="Team MIS - Member Work History"
      subtitle="Select any team member to inspect their GitHub activity tiles, completed episodes, and show-wise output"
      allowedRoles={["bm", "admin"]}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Compact Searchable + Filterable Sticky Roster */}
        <aside className="lg:col-span-3">
          <div className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-3.5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-140px)]">
            <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#5B5FC7]" />
                Team Roster
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                {filteredMembers.length}/{bandwidths.length}
              </span>
            </div>

            {/* Search Input */}
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or ID..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Compact Filter Pills */}
            <div className="mb-2.5 grid grid-cols-4 gap-1 rounded-xl bg-[#F3F4F8] p-0.5 text-[10px] font-semibold">
              {(
                [
                  ["ALL", `All ${counts.all}`],
                  ["SENIOR", `Sr ${counts.senior}`],
                  ["JUNIOR", `Jr ${counts.junior}`],
                  ["BM", `BM ${counts.bm}`],
                ] as Array<[RoleFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-lg py-1 transition ${
                    filter === key
                      ? "bg-white text-[#5B5FC7] shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Mobile Dropdown Picker (replaces horizontal scroll) */}
            <div className="lg:hidden">
              <label
                htmlFor="mobile-member-select"
                className="mb-1 block text-[11px] font-medium text-[#52525B]"
              >
                Select Team Member
              </label>
              <select
                id="mobile-member-select"
                value={selectedEditorId}
                onChange={(e) => setSelectedEditorId(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-[13px] font-semibold text-[#111827] focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              >
                {filteredMembers.length === 0 ? (
                  <option value="">No matching team members</option>
                ) : (
                  filteredMembers.map((b) => {
                    const tag =
                      b.editor.role === "bm"
                        ? " · BM"
                        : b.editor.seniority === "Junior"
                        ? " · Jr"
                        : "";
                    const ratio =
                      b.capacity > 0
                        ? `${b.totalDailyLoad.toFixed(1)}/${b.capacity.toFixed(0)}`
                        : `${b.totalDailyLoad.toFixed(1)} pts`;
                    return (
                      <option key={b.editor.id} value={b.editor.id}>
                        {b.editor.name}
                        {tag} ({ratio})
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            {/* Desktop Scrollable Compact 1-Line Member List */}
            <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pr-0.5">
              {filteredMembers.length === 0 ? (
                <p className="w-full py-6 text-center text-[11px] text-slate-400">
                  No matching team members
                </p>
              ) : (
                filteredMembers.map((b) => {
                  const active = b.editor.id === selectedEditorId;
                  const isJunior = b.editor.seniority === "Junior";
                  const isBm = b.editor.role === "bm";
                  const isOver =
                    b.capacity > 0 && b.totalDailyLoad > b.capacity;
                  const isMet =
                    b.capacity > 0 && b.totalDailyLoad >= b.capacity && !isOver;

                  return (
                    <button
                      key={b.editor.id}
                      type="button"
                      onClick={() => setSelectedEditorId(b.editor.id)}
                      className={`flex w-44 shrink-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition lg:w-full ${
                        active
                          ? "border-[#5B5FC7]/50 bg-[#EEF2FF]"
                          : "border-transparent bg-transparent hover:border-slate-200 hover:bg-[#F8F9FC]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-[#5B5FC7]">
                          {getInitials(b.editor.name)}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white ${getPresenceDot(
                              b.editor.presenceStatus
                            )}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {b.editor.name}
                            </p>
                            {isJunior && (
                              <span className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold leading-none text-amber-800">
                                Jr
                              </span>
                            )}
                            {isBm && (
                              <span className="shrink-0 rounded bg-indigo-100 px-1 py-0.5 text-[9px] font-bold leading-none text-indigo-700">
                                BM
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          isOver
                            ? "bg-rose-50 text-rose-700"
                            : isMet
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-[#52525B]"
                        }`}
                      >
                        {b.capacity > 0
                          ? `${b.totalDailyLoad.toFixed(1)}/${b.capacity.toFixed(0)}`
                          : `${b.totalDailyLoad.toFixed(1)}`}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Right Activity Explorer */}
        <section className="lg:col-span-9">
          {selectedEditorId ? (
            <EditorActivityExplorer editorId={selectedEditorId} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-400">
              Select a team member on the left to inspect their work history.
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
