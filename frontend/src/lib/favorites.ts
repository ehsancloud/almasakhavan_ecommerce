"use client";

/**
 * Favorites (علاقه‌مندی‌ها) — one shared store for every heart on the
 * storefront (product cards, product page, account favorites).
 *
 * Before round 6 each heart kept its own component state and fired a
 * fire-and-forget wishlist call: guests silently failed (the endpoint
 * needs auth), nothing was listed anywhere, and hearts disagreed with
 * each other. Now:
 * - Slugs persist in localStorage, so guests keep favorites too.
 * - When signed in (live mode), toggles await the backend wishlist and
 *   revert + report on failure instead of lying.
 * - On login, local guest favorites merge into the account wishlist
 *   (union; local-only items are pushed up), then local mirrors server.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import { useAuth } from "@/lib/auth";
import {
  fetchLiveWishlistSlugs,
  liveToggleWishlist,
} from "@/lib/live-mutations";

const STORAGE_KEY = "almasakhavan_favorites_v1";
const EVENT = "almasakhavan:favorites";

function readSlugs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string" && v.length > 0)
      : [];
  } catch {
    return [];
  }
}

function writeSlugs(slugs: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // Storage full/blocked: in-memory event still updates this tab.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

let snapshotCache = "";
let snapshotSlugs: string[] = [];
function getSnapshot(): string[] {
  const slugs = readSlugs();
  const key = slugs.join("\n");
  if (key !== snapshotCache) {
    snapshotCache = key;
    snapshotSlugs = slugs;
  }
  return snapshotSlugs;
}
const EMPTY: string[] = [];
function getServerSnapshot(): string[] {
  return EMPTY;
}

/** User id whose server wishlist has been merged this session. */
let mergedForUserId: string | null = null;
let mergeInFlight: Promise<void> | null = null;

async function mergeWithServer(userId: string): Promise<void> {
  if (mergedForUserId === userId) return;
  if (mergeInFlight) return mergeInFlight;
  mergeInFlight = (async () => {
    const serverSlugs = await fetchLiveWishlistSlugs();
    const localSlugs = readSlugs();
    const localOnly = localSlugs.filter((slug) => !serverSlugs.includes(slug));
    // Push guest favorites into the account; failures keep them local
    // (they retry on the next login merge).
    const pushed: string[] = [];
    for (const slug of localOnly) {
      try {
        await liveToggleWishlist(slug, true);
        pushed.push(slug);
      } catch {
        // keep local-only
      }
    }
    const union = [...new Set([...serverSlugs, ...pushed, ...localOnly])];
    writeSlugs(union);
    mergedForUserId = userId;
  })().finally(() => {
    mergeInFlight = null;
  });
  return mergeInFlight;
}

export interface FavoritesState {
  slugs: string[];
  count: number;
  isFavorite: (slug: string) => boolean;
  /**
   * Toggle and resolve to the new state. Throws after reverting when a
   * signed-in live toggle fails on the server, so callers can toast.
   */
  toggleFavorite: (slug: string) => Promise<boolean>;
}

export function useFavorites(): FavoritesState {
  const slugs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { user } = useAuth();

  // Merge guest favorites into the account wishlist once per login.
  useEffect(() => {
    if (!IS_LIVE_API || !user) return;
    void mergeWithServer(user.id).catch(() => {});
  }, [user]);

  const toggleFavorite = useCallback(
    async (slug: string): Promise<boolean> => {
      const current = readSlugs();
      const next = !current.includes(slug);
      writeSlugs(next ? [slug, ...current] : current.filter((s) => s !== slug));
      if (IS_LIVE_API && user) {
        try {
          await liveToggleWishlist(slug, next);
        } catch (error) {
          // Server said no: revert so the heart never lies.
          const after = readSlugs();
          writeSlugs(
            next ? after.filter((s) => s !== slug) : [slug, ...after],
          );
          throw error;
        }
      }
      return next;
    },
    [user],
  );

  return useMemo(
    () => ({
      slugs,
      count: slugs.length,
      isFavorite: (slug: string) => slugs.includes(slug),
      toggleFavorite,
    }),
    [slugs, toggleFavorite],
  );
}
