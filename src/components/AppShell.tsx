"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApexStore } from "@/context/ApexStoreContext";
import { WorkspaceSkeleton } from "@/components/WorkspaceSkeleton";
import { PresenceStatus, UserRole } from "@/types/apex";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  Clapperboard,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Settings,
  Users,
  Video,
  X,
} from "lucide-react";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  section: "Personal" | "Production" | "Management";
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    shortLabel: "Overview",
    href: "/overview",
    section: "Production",
    icon: LayoutDashboard,
    roles: ["admin", "bm"],
  },
  {
    label: "Production Sheet",
    shortLabel: "Sheet",
    href: "/sheet",
    section: "Production",
    icon: FileSpreadsheet,
    roles: ["admin", "bm"],
  },
  {
    label: "Daily Tasks",
    shortLabel: "Tasks",
    href: "/my-tasks",
    section: "Personal",
    icon: Video,
    roles: ["editor", "bm", "admin"],
  },
  {
    label: "My Work History",
    shortLabel: "History",
    href: "/my-activity",
    section: "Personal",
    icon: CalendarDays,
    roles: ["editor"],
  },
  {
    label: "Team MIS",
    shortLabel: "Team MIS",
    href: "/team-mis",
    section: "Management",
    icon: CalendarDays,
    roles: ["admin", "bm"],
  },
  {
    label: "EOD Reports",
    shortLabel: "EOD",
    href: "/eod",
    section: "Personal",
    icon: ClipboardList,
    roles: ["editor", "bm", "admin"],
  },
  {
    label: "Team & Bandwidth",
    shortLabel: "Team",
    href: "/team",
    section: "Management",
    icon: Users,
    roles: ["admin"],
  },
  {
    label: "Analytics & Health",
    shortLabel: "Analytics",
    href: "/analytics",
    section: "Management",
    icon: BarChart3,
    roles: ["admin", "bm"],
  },
  {
    label: "Settings",
    shortLabel: "Settings",
    href: "/settings",
    section: "Personal",
    icon: Settings,
    roles: ["editor", "bm", "admin"],
  },
];

const PRESENCE_OPTIONS: Array<{
  value: PresenceStatus;
  label: string;
  dot: string;
}> = [
  { value: "available", label: "Available for tasks", dot: "bg-emerald-500" },
  { value: "busy", label: "Busy / Editing", dot: "bg-rose-500" },
  { value: "away", label: "Away / On Break", dot: "bg-amber-400" },
  { value: "offline", label: "Offline / Shift Ended", dot: "bg-slate-400" },
];

export function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function getPresenceDot(status: PresenceStatus) {
  if (status === "available") return "bg-emerald-500";
  if (status === "busy") return "bg-rose-500";
  if (status === "away") return "bg-amber-400";
  return "bg-slate-400";
}

interface AppShellProps {
  title: string;
  subtitle?: string;
  allowedRoles: UserRole[];
  fullBleed?: boolean;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  allowedRoles,
  fullBleed = false,
  headerRight,
  children,
}: AppShellProps) {
  const {
    hydrated,
    currentUser,
    myNotifications,
    markAllNotificationsRead,
    clearMyNotifications,
    setMyPresence,
    logout,
    syncStatus,
  } = useApexStore();
  const pathname = usePathname();
  const router = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !currentUser) {
      router.replace("/login");
    }
  }, [hydrated, currentUser, router]);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  if (!hydrated || !currentUser) {
    return <WorkspaceSkeleton />;
  }

  const isAuthorized = allowedRoles.includes(currentUser.role);
  const unreadCount = myNotifications.filter((n) => !n.read).length;
  const visibleNav = NAV_ITEMS.filter((item) =>
    item.roles.includes(currentUser.role)
  );
  const mobileBottomNav = visibleNav.slice(0, 4);

  const sections = ["Production", "Personal", "Management"].filter((sec) =>
    visibleNav.some((item) => item.section === sec)
  );

  const roleHome =
    currentUser.role === "editor"
      ? "/my-tasks"
      : currentUser.role === "bm"
      ? "/sheet"
      : "/overview";

  const roleLabel =
    currentUser.role === "admin"
      ? "Admin"
      : currentUser.role === "bm"
      ? "Brand Manager"
      : "Video Editor";

  const renderSidebarLinks = () => (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {sections.map((section) => (
        <div key={section}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#9CA3AF]">
            {section}
          </p>
          <div className="space-y-0.5">
            {visibleNav
              .filter((item) => item.section === section)
              .map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition-colors ${
                      active
                        ? "bg-white font-semibold text-[#111827] ring-1 ring-[#E2E8F0]"
                        : "font-medium text-[#52525B] hover:bg-[#F1F5F9] hover:text-[#111827]"
                    }`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        active ? "text-[#5B5FC7]" : "text-[#9CA3AF]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div
      className={`flex w-full overflow-x-clip bg-[#F8FAFC] text-[#111827] ${
        fullBleed ? "h-dvh overflow-hidden" : "min-h-screen"
      }`}
    >
      {/* Quiet Apple/Linear Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r border-[#E2E8F0] bg-[#FAFAFC] md:flex">
        <div className="flex h-15 items-center gap-2.5 border-b border-[#E2E8F0]/80 px-4">
          <img
            src="/pocketminch-logo.png"
            alt="PocketMinch"
            className="h-8 w-8 rounded-lg object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold tracking-[-0.02em] text-[#111827]">
              PocketMinch
            </p>
            <p className="truncate text-[11px] font-medium text-[#9CA3AF]">
              {roleLabel}
            </p>
          </div>
        </div>

        {renderSidebarLinks()}

        <div className="border-t border-[#E2E8F0]/80 px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#52525B]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">{syncStatus}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-68 max-w-[82vw] flex-col bg-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-100 px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pocketminch-logo.png"
                  alt="PocketMinch"
                  className="h-8 w-8 rounded-lg object-contain"
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">PocketMinch</p>
                  <p className="text-[11px] text-slate-400">{roleLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex min-w-0 flex-1 flex-col ${
          fullBleed ? "h-full overflow-hidden" : ""
        }`}
      >
        {/* Frosted Apple/Linear Top Header */}
        <header className="sticky top-0 z-20 flex h-15 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/85 px-4 backdrop-blur-md sm:gap-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#52525B] hover:bg-[#F8FAFC] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[17px]">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-[12px] text-[#52525B] sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {headerRight && (
              <div className="hidden sm:flex sm:items-center sm:gap-2">
                {headerRight}
              </div>
            )}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-4 right-4 top-16 z-40 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      Activity &amp; Alerts
                    </span>
                    <div className="flex items-center gap-2.5">
                      {myNotifications.some((n) => !n.read) && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline"
                        >
                          <Check className="h-3 w-3" /> Mark read
                        </button>
                      )}
                      {myNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearMyNotifications}
                          className="text-[11px] font-medium text-rose-600 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {myNotifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        You&apos;re all caught up!
                      </p>
                    ) : (
                      myNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.read
                              ? "border-slate-100 bg-slate-50 text-slate-500"
                              : "border-[#5B5FC7]/20 bg-[#EEF2FF]/70 text-slate-800"
                          }`}
                        >
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Teams-Style Clickable Avatar + Presence Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 sm:pl-1.5 sm:pr-2.5 transition hover:bg-slate-50"
              >
                <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2FF] text-xs font-bold text-[#5B5FC7]">
                  {getInitials(currentUser.name)}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${getPresenceDot(
                      currentUser.presenceStatus
                    )}`}
                  />
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-tight text-slate-800">
                    {currentUser.name}
                  </p>
                  <p className="font-mono text-[10px] leading-tight text-slate-400">
                    {currentUser.editorId}
                  </p>
                </div>
              </button>

              {profileOpen && (
                <div className="fixed left-4 right-4 top-16 z-40 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-64">
                  <div className="border-b border-slate-100 pb-3">
                    <p className="text-xs font-bold text-slate-900">
                      {currentUser.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {currentUser.email}
                    </p>
                    <span className="mt-1.5 inline-block rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#5B5FC7]">
                      {roleLabel} • {currentUser.editorId}
                    </span>
                  </div>

                  <div className="py-2.5">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Set Availability Status
                    </p>
                    <div className="space-y-1">
                      {PRESENCE_OPTIONS.map((opt) => {
                        const selected = currentUser.presenceStatus === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setMyPresence(opt.value);
                              setProfileOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                              selected
                                ? "bg-[#EEF2FF] font-semibold text-[#5B5FC7]"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${opt.dot}`}
                              />
                              {opt.label}
                            </span>
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        router.push("/login");
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out / Switch Account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Secondary Action Strip (renders headerRight on small screens) */}
        {headerRight && (
          <div className="flex items-center justify-end gap-2 border-b border-slate-200/80 bg-white px-3 py-2 sm:hidden">
            {headerRight}
          </div>
        )}

        {/* Page Body */}
        {!isAuthorized ? (
          <main className="flex flex-1 items-center justify-center p-4 pb-20 md:p-6 md:pb-6">
            <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Access Restricted
              </h2>
              <p className="mt-1.5 text-xs text-slate-500">
                Your role ({roleLabel}) cannot access this section.
              </p>
              <Link
                href={roleHome}
                className="mt-5 inline-block rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4B4FB5]"
              >
                Return to My Workspace
              </Link>
            </div>
          </main>
        ) : (
          <main
            className={
              fullBleed
                ? "animate-fade-in flex min-h-0 flex-1 flex-col overflow-hidden pb-14 md:pb-0"
                : "animate-fade-in flex-1 p-4 pb-20 sm:p-6 md:pb-6"
            }
          >
            {children}
          </main>
        )}
      </div>

      {/* Native-Style Mobile Bottom Navigation Bar (iOS Safe-Area Ready) */}
      <nav className="pb-safe fixed bottom-0 left-0 right-0 z-30 flex min-h-[58px] items-center justify-around border-t border-[#E2E8F0] bg-white/92 px-2 pt-1.5 backdrop-blur-xl md:hidden">
        {mobileBottomNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[44px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                active
                  ? "bg-[#0071E3]/8 text-[#0071E3]"
                  : "text-[#52525B] active:bg-[#F1F5F9]"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
