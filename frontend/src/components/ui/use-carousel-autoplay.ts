"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  useSyncExternalStore,
} from "react";

/** Every carousel on the site advances one slide every 4 seconds. */
export const CAROUSEL_AUTOPLAY_MS = 4000;

/**
 * Shared carousel autoplay: advances every {@link CAROUSEL_AUTOPLAY_MS},
 * pauses while the user hovers, focuses, or touches the carousel (and
 * while the tab is hidden), and never autoplays for
 * prefers-reduced-motion. Pausing freezes the countdown where it is —
 * resuming continues with the remaining time, not a fresh interval — so
 * a progress indicator animated over the same duration (see the
 * products banner's story-style dot) stays in sync. Spread `handlers`
 * on the carousel container; call `restart()` after manual dot/arrow
 * navigation so the next automatic slide is a full interval away.
 * `paused`, `reducedMotion`, and `restartTick` are exposed so callers
 * can render that progress indicator.
 */
export function useCarouselAutoplay(onAdvance: () => void, enabled = true) {
  const [interacting, setInteracting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [restartTick, setRestartTick] = useState(0);
  const advanceRef = useRef(onAdvance);
  useEffect(() => {
    advanceRef.current = onAdvance;
  }, [onAdvance]);

  const reducedMotion = useSyncExternalStore(
    (onStoreChange) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", onStoreChange);
      return () => query.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const paused = interacting || hidden;

  // Remaining time in the current interval. Kept in a ref so pausing can
  // bank the elapsed part and resuming picks up exactly where it froze.
  const remainingRef = useRef(CAROUSEL_AUTOPLAY_MS);
  const startedAtRef = useRef<number | null>(null);
  const skipBankRef = useRef(false);

  useEffect(() => {
    if (!enabled || paused || reducedMotion) return;
    let timer: number;
    const tick = () => {
      remainingRef.current = CAROUSEL_AUTOPLAY_MS;
      advanceRef.current();
      startedAtRef.current = performance.now();
      timer = window.setTimeout(tick, CAROUSEL_AUTOPLAY_MS);
    };
    startedAtRef.current = performance.now();
    timer = window.setTimeout(tick, remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      if (startedAtRef.current !== null && !skipBankRef.current) {
        const elapsed = performance.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      }
      skipBankRef.current = false;
      startedAtRef.current = null;
    };
  }, [enabled, paused, reducedMotion, restartTick]);

  const restart = useCallback(() => {
    remainingRef.current = CAROUSEL_AUTOPLAY_MS;
    skipBankRef.current = true;
    setRestartTick((tick) => tick + 1);
  }, []);

  const handlers = {
    onMouseEnter: () => setInteracting(true),
    onMouseLeave: () => setInteracting(false),
    onFocus: () => setInteracting(true),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        setInteracting(false);
      }
    },
    onTouchStart: () => setInteracting(true),
    onTouchEnd: () => setInteracting(false),
    onTouchCancel: () => setInteracting(false),
  };

  return { handlers, restart, paused, reducedMotion, restartTick };
}
