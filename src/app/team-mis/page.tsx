"use client";

import React, { useEffect, useState } from "react";
import { AppShell, getInitials, getPresenceDot } from "@/components/AppShell";
import { EditorActivityExplorer } from "@/components/EditorActivityExplorer";
import { useApexStore } from "@/context/ApexStoreContext";
import { Users } from "lucide-react";

export default function TeamMisPage() {
  const { bandwidths } = useApexStore();
  const [selectedEditorId, setSelectedEditorId] = useState<string>("");

  useEffect(() => {
    if (!selectedEditorId && bandwidths.length > 0) {
      setSelectedEditorId(bandwidths[0].editor.id);
    }
  }, [bandwidths, selectedEditorId]);

  return (
    <AppShell
      title="Team MIS — Member Work History"
      subtitle="Select any editor to inspect their GitHub activity tiles, completed episodes, and show-wise output"
      allowedRoles={["bm", "admin"]}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Teams-style Roster */}
        <aside className="lg:col-span-3">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm">
            <div className="mb-2.5 flex items-center gap-2 px-2 py-1 text-xs font-bold text-slate-800">
              <Users className="h-3.5 w-3.5 text-[#5B5FC7]" />
              Team Members ({bandwidths.length})
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:space-y-1.5 lg:gap-0 lg:overflow-visible lg:pb-0">
              {bandwidths.map((b) => {
                const active = b.editor.id === selectedEditorId;
                return (
                  <button
                    key={b.editor.id}
                    type="button"
                    onClick={() => setSelectedEditorId(b.editor.id)}
                    className={`w-48 shrink-0 rounded-xl border px-3 py-2.5 text-left transition lg:w-full ${
                      active
                        ? "border-[#5B5FC7]/40 bg-[#EEF2FF]/80"
                        : "border-slate-100 bg-[#F8F9FC] hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[#5B5FC7] shadow-xs">
                          {getInitials(b.editor.name)}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${getPresenceDot(
                              b.editor.presenceStatus
                            )}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {b.editor.name}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            {b.editor.editorId}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-slate-700">
                        {b.totalDailyLoad.toFixed(1)}/{b.capacity.toFixed(1)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Activity Explorer */}
        <section className="lg:col-span-9">
          {selectedEditorId ? (
            <EditorActivityExplorer editorId={selectedEditorId} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-400">
              Select an editor on the left to inspect their work history.
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
