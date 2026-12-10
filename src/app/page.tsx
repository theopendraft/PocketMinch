"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApexStore } from "@/context/ApexStoreContext";

export default function HomeRedirectPage() {
  const { hydrated, currentUser } = useApexStore();
  const router = useRouter();

  useEffect(() => {
    if (!hydrated) return;
    if (!currentUser) {
      router.replace("/login");
    } else if (currentUser.role === "editor") {
      router.replace("/my-tasks");
    } else if (currentUser.role === "bm") {
      router.replace("/sheet");
    } else {
      router.replace("/overview");
    }
  }, [hydrated, currentUser, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-xs text-slate-500">
      Redirecting to your workspace...
    </div>
  );
}
