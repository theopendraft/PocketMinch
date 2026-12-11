"use client";

import React, { useState } from "react";
import { AppShell, getInitials, getPresenceDot } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import { UserRole } from "@/types/apex";
import { Plus, UserPlus, X } from "lucide-react";

export default function TeamManagementPage() {
  const { users, shows, bandwidths, addUser, updateUser } = useApexStore();
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [editorId, setEditorId] = useState("");
  const [roleChoice, setRoleChoice] = useState<
    "editor_senior" | "editor_junior" | "bm" | "admin"
  >("editor_senior");
  const [dailyCapacity, setDailyCapacity] = useState("7.0");
  const [managedShowIds, setManagedShowIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const mappedRole: UserRole =
      roleChoice === "editor_senior" || roleChoice === "editor_junior"
        ? "editor"
        : roleChoice;
    const mappedSeniority =
      roleChoice === "editor_junior"
        ? "Junior"
        : roleChoice === "editor_senior"
        ? "Senior"
        : undefined;
    const res = addUser({
      name,
      email,
      editorId,
      role: mappedRole,
      seniority: mappedSeniority,
      dailyCapacity: parseFloat(dailyCapacity) || 7.0,
      managedShowIds,
    });
    if (!res.ok) {
      setError(res.error || "Failed to add member");
      return;
    }
    setName("");
    setEmail("");
    setEditorId("");
    setRoleChoice("editor_senior");
    setDailyCapacity("7.0");
    setManagedShowIds([]);
    setModalOpen(false);
  };

  const toggleShowForBm = (
    bmId: string,
    showId: string,
    current: string[] = []
  ) => {
    const next = current.includes(showId)
      ? current.filter((x) => x !== showId)
      : [...current, showId];
    updateUser(bmId, { managedShowIds: next });
  };

  return (
    <AppShell
      title="Team & Bandwidth"
      subtitle="Admin directory — add Editors/BMs, assign roles, scope shows, and configure daily bandwidth"
      allowedRoles={["admin"]}
      headerRight={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#5B5FC7] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4B4FB5]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add Member
        </button>
      }
    >
      {/* Microsoft Teams Contacts / People Cards Grid */}
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {users.map((u) => {
            const bw = bandwidths.find((b) => b.editor.id === u.id);
            return (
              <div
                key={u.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition hover:border-[#5B5FC7]/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-sm font-bold text-[#5B5FC7]">
                        {getInitials(u.name)}
                        <span
                          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${getPresenceDot(
                            u.presenceStatus
                          )}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-900">
                          {u.name}
                        </h3>
                        <p className="truncate text-[11px] text-slate-500">
                          {u.email}
                        </p>
                        <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#5B5FC7]">
                          <span>{u.editorId}</span>
                          {u.seniority && (
                            <span
                              className={`rounded px-1.5 py-0.2 font-sans text-[9px] font-bold ${
                                u.seniority === "Senior"
                                  ? "bg-[#EEF2FF] text-[#5B5FC7]"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {u.seniority}
                            </span>
                          )}
                          {u.bandwidthLabel && (
                            <span className="text-slate-400">
                              ({u.bandwidthLabel})
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateUser(u.id, { active: !u.active })}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        u.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {u.active ? "Active" : "Suspended"}
                    </button>
                  </div>

                  {/* Role Dropdown (including Jr. Video Editor) */}
                  <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">Role</span>
                    <select
                      value={
                        u.role === "editor"
                          ? u.seniority === "Junior"
                            ? "editor_junior"
                            : "editor_senior"
                          : u.role
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "editor_junior") {
                          updateUser(u.id, { role: "editor", seniority: "Junior" });
                        } else if (val === "editor_senior") {
                          updateUser(u.id, { role: "editor", seniority: "Senior" });
                        } else {
                          updateUser(u.id, {
                            role: val as UserRole,
                            seniority: undefined,
                          });
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-[#F8F9FC] px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-[#5B5FC7] focus:outline-none"
                    >
                      <option value="editor_senior">Video Editor (Senior)</option>
                      <option value="editor_junior">Jr. Video Editor</option>
                      <option value="bm">Brand Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>

                  {/* Bandwidth Control for Editors & editing Admins */}
                  {(u.role === "editor" || u.dailyCapacity > 0) && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-[#F8F9FC] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Daily Target Cap</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateUser(u.id, {
                                dailyCapacity: Math.max(
                                  1,
                                  Number((u.dailyCapacity - 0.5).toFixed(1))
                                ),
                              })
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="w-10 text-center font-mono font-bold text-[#5B5FC7]">
                            {u.dailyCapacity.toFixed(1)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateUser(u.id, {
                                dailyCapacity: Number(
                                  (u.dailyCapacity + 0.5).toFixed(1)
                                ),
                              })
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      {bw && (
                        <div className="mt-2">
                          <div className="flex justify-between text-[11px] text-slate-500">
                            <span>Today&apos;s Output</span>
                            <span className="font-mono font-semibold text-slate-800">
                              {bw.totalDailyLoad.toFixed(1)} /{" "}
                              {bw.capacity.toFixed(1)}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-[#5B5FC7]"
                              style={{
                                width: `${Math.min(100, bw.utilizationPct)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Managed Shows for BMs */}
                  {u.role === "bm" && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-[#F8F9FC] p-3 text-xs">
                      <p className="mb-2 text-[11px] font-medium text-slate-500">
                        Managed Shows (Scoped Access)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {shows.map((s) => {
                          const assigned = (u.managedShowIds || []).includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                toggleShowForBm(u.id, s.id, u.managedShowIds)
                              }
                              className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                                assigned
                                  ? "border-[#5B5FC7]/40 bg-[#EEF2FF] text-[#5B5FC7]"
                                  : "border-slate-200 bg-white text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              {s.tabName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Team Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Add New Team Member
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
                {error}
              </p>
            )}

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Full Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Soumyadip"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@apexstudio.in"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Unique ID Tag
                  </label>
                  <input
                    value={editorId}
                    onChange={(e) => setEditorId(e.target.value)}
                    placeholder="e.g. ED-08"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 font-mono text-slate-900 focus:border-[#5B5FC7] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-600">
                    Role
                  </label>
                  <select
                    value={roleChoice}
                    onChange={(e) =>
                      setRoleChoice(
                        e.target.value as
                          | "editor_senior"
                          | "editor_junior"
                          | "bm"
                          | "admin"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900"
                  >
                    <option value="editor_senior">Video Editor (Senior)</option>
                    <option value="editor_junior">Jr. Video Editor</option>
                    <option value="bm">Brand Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                {(roleChoice === "editor_senior" ||
                  roleChoice === "editor_junior") && (
                  <div>
                    <label className="mb-1 block font-medium text-slate-600">
                      Daily Target Cap
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={dailyCapacity}
                      onChange={(e) => setDailyCapacity(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3 py-2 text-slate-900"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Member
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
