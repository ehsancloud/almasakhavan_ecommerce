"use client";

import { useSyncExternalStore } from "react";
import { AlertTriangleIcon } from "@/components/icons";

function subscribeOnline(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/**
 * Lightweight network status banner shown automatically when the browser goes offline.
 */
export function OfflineBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator === "undefined" ? true : navigator.onLine),
    () => true,
  );

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-[90] mx-auto flex max-w-lg items-center justify-center gap-2 rounded-2xl border border-warning-text/20 bg-warning-soft px-4 py-3 text-xs font-bold text-warning-text shadow-card-hover"
    >
      <AlertTriangleIcon className="h-4 w-4 shrink-0" />
      <span>اتصال اینترنت شما قطع است؛ برخی تغییرات ممکن است موقتاً ذخیره نشوند.</span>
    </div>
  );
}
