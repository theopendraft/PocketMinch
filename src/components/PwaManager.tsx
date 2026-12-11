"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "pocketminch_pwa_install_dismissed_v1";

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1) Register Service Worker for standalone PWA launch & offline shell
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // 2) Track online/offline status
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    // 3) Check if already running as installed standalone app or previously dismissed
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    let wasDismissed = false;
    try {
      wasDismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      wasDismissed = false;
    }

    if (!isStandalone && !wasDismissed) {
      setDismissed(false);
      const ua = window.navigator.userAgent;
      const isIos = /iPhone|iPad|iPod/i.test(ua);
      const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
      if (isIos && isSafari) {
        setShowIosGuide(true);
      }
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!wasDismissed) setDismissed(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage error
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  return (
    <>
      {/* Offline Banner */}
      {isOffline && (
        <div className="fixed left-1/2 top-3 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-[12px] font-medium text-amber-800 shadow-md">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You&apos;re offline - viewing cached tasks</span>
        </div>
      )}

      {/* Smart Install Banner (Android 1-tap OR iPhone Safari 2-step tip) */}
      {!dismissed && (deferredPrompt || showIosGuide) && (
        <div className="fixed bottom-20 left-3 right-3 z-50 mx-auto max-w-md animate-slide-up rounded-2xl border border-[#E2E8F0] bg-white/95 p-3.5 shadow-xl shadow-slate-300/40 backdrop-blur-md md:bottom-5 md:left-auto md:right-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/icons/icon-192.png"
                alt="PocketMinch"
                className="h-10 w-10 shrink-0 rounded-xl border border-[#E2E8F0] object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#111827]">
                  Install PocketMinch App
                </p>
                {deferredPrompt ? (
                  <p className="truncate text-[11px] text-[#52525B]">
                    Full-screen mobile app with instant updates
                  </p>
                ) : (
                  <p className="flex items-center gap-1 text-[11px] text-[#52525B]">
                    Tap <Share className="inline h-3 w-3 text-[#0071E3]" /> then{" "}
                    <strong className="font-semibold text-[#111827]">
                      Add to Home Screen
                    </strong>
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0071E3] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#0062C4]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#F1F5F9] hover:text-[#111827]"
                aria-label="Dismiss install banner"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
