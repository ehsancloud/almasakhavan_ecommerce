"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LOGO_SRC } from "@/config/brand";
import { cn } from "@/lib/cn";

/**
 * Simple site loader (Rubik 2026-12-27):
 * - Initial load: brief brand splash (logo + progress bar) rendered on the
 *   server so it is the first paint, fading out once the page is ready.
 *   Never blocks: pointer-events are off from the start and a hard timeout
 *   removes it even if `load` never fires.
 * - Route transitions: slim top progress bar while navigating.
 * Reduced-motion: no slide/fade animation, splash leaves immediately.
 */
export function SiteLoader() {
  const [splash, setSplash] = useState<"visible" | "leaving" | "gone">(
    "visible",
  );
  const [navigating, setNavigating] = useState(false);
  const fromPath = useRef("");

  // Initial splash: leave on window load, or after a short cap.
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let leaveTimer: number | undefined;
    let goneTimer: number | undefined;
    const leave = () => {
      setSplash((phase) => (phase === "visible" ? "leaving" : phase));
      goneTimer = window.setTimeout(
        () => setSplash("gone"),
        reduced ? 0 : 350,
      );
    };
    if (reduced || document.readyState === "complete") {
      leaveTimer = window.setTimeout(leave, reduced ? 0 : 250);
    } else {
      const onLoad = () => {
        leaveTimer = window.setTimeout(leave, 250);
      };
      window.addEventListener("load", onLoad, { once: true });
      const cap = window.setTimeout(leave, 1800);
      return () => {
        window.removeEventListener("load", onLoad);
        window.clearTimeout(cap);
        window.clearTimeout(leaveTimer);
        window.clearTimeout(goneTimer);
      };
    }
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(goneTimer);
    };
  }, []);

  // Route progress: start on internal link click, finish when the
  // pathname actually changes. (No usePathname: it would block static
  // prerendering from the root layout under cacheComponents.)
  useEffect(() => {
    if (!navigating) return;
    const from = fromPath.current;
    const timer = window.setInterval(() => {
      if (window.location.pathname !== from) {
        setNavigating(false);
        window.clearInterval(timer);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [navigating]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as HTMLElement).closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        !href.startsWith("/") ||
        href.startsWith("//") ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }
      const url = new URL(href, window.location.href);
      if (url.pathname === window.location.pathname) return;
      fromPath.current = window.location.pathname;
      setNavigating(true);
      // Safety: never spin forever if navigation is cancelled.
      window.setTimeout(() => setNavigating(false), 8000);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return (
    <>
      {/* Route-transition progress bar */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-[90] h-1 origin-right bg-brand-primary transition-opacity duration-300",
          navigating
            ? "site-loader-bar opacity-100"
            : "scale-x-0 opacity-0",
        )}
      />

      {/* Initial brand splash */}
      {splash !== "gone" && (
        <div
          role="status"
          aria-label="در حال بارگذاری"
          className={cn(
            "pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-[#F7F8F2] transition-opacity duration-300",
            splash === "leaving" && "opacity-0",
          )}
        >
          <Image
            src={LOGO_SRC}
            alt="الماس اخوان"
            width={180}
            height={123}
            preload
            className="h-24 w-auto object-contain sm:h-28"
          />
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-brand-primary/15">
            <div className="site-loader-bar h-full w-full origin-right rounded-full bg-brand-primary" />
          </div>
        </div>
      )}
    </>
  );
}
