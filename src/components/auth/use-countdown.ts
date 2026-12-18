"use client";

import { useEffect, useState } from "react";

/**
 * Seconds remaining until `issuedAt + seconds`, ticking about four times a second.
 * `issuedAt` is the timestamp (ms) when the countdown started; 0 means "not started".
 */
export function useCountdown(seconds: number, issuedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  const deadline = issuedAt > 0 ? issuedAt + seconds * 1000 : 0;

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  if (!deadline) return 0;

  // Never count from before the countdown was issued (keeps the first frame exact).
  const elapsed = Math.max(now, issuedAt);
  return Math.max(0, Math.ceil((deadline - elapsed) / 1000));
}

/** Formats seconds as `m:ss` (ASCII digits) for the countdown label. */
export function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
