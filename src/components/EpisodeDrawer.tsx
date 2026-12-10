"use client";

import React, { useState } from "react";
import { useApexStore } from "@/context/ApexStoreContext";
import { getInitials } from "@/components/AppShell";
import { getAgingBadge } from "@/lib/tat";
import {
  Clock,
  ExternalLink,
  History,
  MessageSquare,
  Send,
  X,
} from "lucide-react";

interface EpisodeDrawerProps {
  episodeId: string | null;
  onClose: () => void;
}

export function EpisodeDrawer({ episodeId, onClose }: EpisodeDrawerProps) {
  const { episodes, shows, users, comments, events, addEpisodeComment } =
    useApexStore();
  const [message, setMessage] = useState("");
  const [timestampTag, setTimestampTag] = useState("");
  const [activeTab, setActiveTab] = useState<"THREAD" | "HISTORY">("THREAD");

  if (!episodeId) return null;
  const ep = episodes.find((e) => e.id === episodeId);
  if (!ep) return null;

  const showName = shows.find((s) => s.id === ep.showId)?.tabName || "Show";
  const epComments = comments.filter((c) => c.episodeId === ep.id);
  const epEvents = events.filter((e) => e.episodeId === ep.id);
  const aging = getAgingBadge(ep);

  const getUserName = (id?: string | null) => {
    if (!id) return "Unassigned";
    const u = users.find((x) => x.id === id);
    return u ? `${u.name} (${u.editorId})` : id;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    addEpisodeComment(ep.id, message, timestampTag);
    setMessage("");
    setTimestampTag("");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold text-[#5B5FC7]">
                {showName}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Task #{ep.taskId}
              </span>
              {aging && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    aging.severity === "red"
                      ? "bg-rose-50 text-rose-600"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <Clock className="h-2.5 w-2.5" />
                  {aging.label}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-base font-bold text-slate-900">
              Episode {ep.epNo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Episode Quick Metadata */}
        <div className="border-b border-slate-100 bg-[#F8F9FC] px-5 py-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] text-slate-400">1st Editor</p>
              <p className="font-semibold text-slate-800">
                {getUserName(ep.edit1EditorId)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Rev 1 Editor</p>
              <p className="font-semibold text-slate-800">
                {getUserName(ep.rev1EditorId)}
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]">
            {ep.rawVideoUrl && (
              <a
                href={ep.rawVideoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 font-semibold text-[#5B5FC7] hover:underline"
              >
                Raw Video <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {ep.scriptUrl && (
              <a
                href={ep.scriptUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 font-semibold text-slate-600 hover:underline"
              >
                Script <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {ep.edit1Link && (
              <a
                href={ep.edit1Link}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 font-semibold text-emerald-600 hover:underline"
              >
                1st Cut <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 px-5 pt-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("THREAD")}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2 font-semibold transition ${
              activeTab === "THREAD"
                ? "border-[#5B5FC7] text-[#5B5FC7]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            QC Thread ({epComments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2 font-semibold transition ${
              activeTab === "HISTORY"
                ? "border-[#5B5FC7] text-[#5B5FC7]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Stage History ({epEvents.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab === "THREAD" ? (
            <div className="space-y-3">
              {epComments.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No QC notes or comments yet. Add a timestamped remark below!
                </p>
              ) : (
                epComments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-100 bg-[#F8F9FC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-bold text-[#5B5FC7]">
                          {getInitials(c.authorName)}
                        </div>
                        <span className="font-bold text-slate-900">
                          {c.authorName}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-400">
                          {c.authorRole}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(c.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="mt-2 flex items-start gap-2">
                      {c.timestampTag && (
                        <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                          {c.timestampTag}
                        </span>
                      )}
                      <p className="text-slate-700 leading-relaxed">{c.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {epEvents.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No stage events logged yet.
                </p>
              ) : (
                epEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-100 bg-[#F8F9FC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-bold uppercase text-[#5B5FC7]">
                        {ev.stage}
                      </span>
                      <span>{new Date(ev.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="mt-1 text-slate-800">{ev.summary}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      By {ev.actorName}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Comment Composer */}
        {activeTab === "THREAD" && (
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-white p-4"
          >
            <div className="mb-2 flex items-center gap-2">
              <input
                value={timestampTag}
                onChange={(e) => setTimestampTag(e.target.value)}
                placeholder="Timestamp (e.g. 02:14)"
                className="w-36 rounded-lg border border-slate-200 bg-[#F8F9FC] px-2.5 py-1 font-mono text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">Optional video TC</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a QC note or reply..."
                className="flex-1 rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!message.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5B5FC7] text-white hover:bg-[#4B4FB5] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
