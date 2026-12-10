"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { EditorActivityExplorer } from "@/components/EditorActivityExplorer";
import { useApexStore } from "@/context/ApexStoreContext";

export default function MyActivityPage() {
  const { currentUser } = useApexStore();

  return (
    <AppShell
      title="My Work History"
      subtitle="Your personal work log — click any GitHub activity tile or pick a date to view completed episodes"
      allowedRoles={["editor"]}
    >
      <div className="mx-auto max-w-6xl">
        {currentUser && <EditorActivityExplorer editorId={currentUser.id} />}
      </div>
    </AppShell>
  );
}
