"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type RevealTag = "div" | "section" | "article" | "aside" | "figure" | "header" | "footer";

export interface RevealProps {
  children: ReactNode;
  /** Rendered element. Defaults to a plain div. */
  as?: RevealTag;
  /** Stagger in milliseconds, applied as a transition delay. */
  delay?: number;
  className?: string;
}

/**
 * Subtle scroll-reveal wrapper.
 *
 * Content is always rendered visible; only blocks that are still below the fold when the
 * component mounts are hidden and then faded/slid in by an IntersectionObserver. This keeps
 * the page fully readable without JavaScript and avoids any flash for above-the-fold content.
 * `prefers-reduced-motion: reduce` disables the animation entirely (see globals.css).
 */
export function Reveal({ children, as = "div", delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<"idle" | "hidden" | "visible">("idle");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    // Only animate content that is not already in view on mount.
    if (element.getBoundingClientRect().top <= window.innerHeight * 0.92) return;

    setState("hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setState("visible");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // All supported tags share the HTMLDivElement ref shape; the cast keeps the JSX generic.
  const Tag = as as "div";

  return (
    <Tag
      ref={ref}
      data-reveal={state === "idle" ? undefined : state}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(state === "hidden" && "will-change-[opacity,transform]", className)}
    >
      {children}
    </Tag>
  );
}
