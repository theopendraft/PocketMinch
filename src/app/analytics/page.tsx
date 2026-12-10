"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { useApexStore } from "@/context/ApexStoreContext";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";

export default function AnalyticsPage() {
  const {
    authorizedShows,
    episodes,
    bandwidths,
    users,
    events,
    eodSubmissions,
  } = useApexStore();

  const showIds = new Set(authorizedShows.map((s) => s.id));
  const scopedEpisodes = episodes.filter((e) => showIds.has(e.showId));

  return (
    <AppShell
      title="Analytics & MIS"
      subtitle="Show progress, editor utilization, flagged blockers, and full reallocation audit trail"
      allowedRoles={["admin", "bm"]}
    >
      <div className="mx-auto max-w-6xl">
        <AnalyticsDashboard
          shows={authorizedShows}
          episodes={scopedEpisodes}
          bandwidths={bandwidths}
          users={users}
          events={events}
          eodSubmissions={eodSubmissions}
        />
      </div>
    </AppShell>
  );
}
