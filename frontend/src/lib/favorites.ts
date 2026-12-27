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
 * - Storage is owner-tagged: favorites left by another account on this
 *   browser never merge into (or show for) the next account, and logout
 *   clears the account list. Legacy plain-array storage reads as guest.
 * - Slugs whose product no longer exists are pruned during merge, so a
 *   stale slug from an older install cannot inflate the badge count.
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

const GUEST_OWNER = "guest";

interface FavoritesStore {
  owner: string;
  slugs: string[];
}

function cleanSlugs(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((v): v is string => typeof v === "string" && v.length > 0))]
    : [];
}

function readStore(): FavoritesStore {
  if (typeof window === "undefined") return { owner: GUEST_OWNER, slugs: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    // Legacy format: plain slug array = guest picks.
    if (Array.isArray(parsed)) return { owner: GUEST_OWNER, slugs: cleanSlugs(parsed) };
    if (parsed && typeof parsed === "object") {
      const record = parsed as { owner?: unknown; slugs?: unknown };
      return {
        owner: typeof record.owner === "string" && record.owner ? record.owner : GUEST_OWNER,
        slugs: cleanSlugs(record.slugs),
      };
    }
    return { owner: GUEST_OWNER, slugs: [] };
  } catch {
    return { owner: GUEST_OWNER, slugs: [] };
  }
}

function readSlugs(): string[] {
  return readStore().slugs;
}

function writeSlugs(slugs: string[], owner: string = readStore().owner): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ owner, slugs: cleanSlugs(slugs) }),
    );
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
    const store = readStore();
    // Another account's leftovers on this browser are not this user's
    // picks: discard them instead of merging (pre-faved bug).
    const localSlugs =
      store.owner === GUEST_OWNER || store.owner === userId ? store.slugs : [];
    const localOnly = localSlugs.filter((slug) => !serverSlugs.includes(slug));
    // Push guest favorites into the account. A slug whose product no
    // longer exists (stale pick from an older install sharing this
    // origin) is pruned so it cannot inflate the count forever; other
    // failures keep the pick local for the next login merge.
    const pushed: string[] = [];
    const keptLocalOnly: string[] = [];
    for (const slug of localOnly) {
      try {
        await liveToggleWishlist(slug, true);
        pushed.push(slug);
      } catch (error) {
        if (!(error instanceof Error) || error.message !== "FAVORITE_PRODUCT_NOT_FOUND") {
          keptLocalOnly.push(slug);
        }
      }
    }
    const union = [...new Set([...serverSlugs, ...pushed, ...keptLocalOnly])];
    writeSlugs(union, userId);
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
  const { user, ready } = useAuth();

  // Merge guest favorites into the account wishlist once per login.
  useEffect(() => {
    if (!IS_LIVE_API || !user) return;
    void mergeWithServer(user.id).catch(() => {});
  }, [user]);

  // Logout: an account's favorites must not linger as guest picks.
  useEffect(() => {
    if (!ready || user) return;
    if (readStore().owner !== GUEST_OWNER) writeSlugs([], GUEST_OWNER);
  }, [ready, user]);

  const toggleFavorite = useCallback(
    async (slug: string): Promise<boolean> => {
      const current = readSlugs();
      const next = !current.includes(slug);
      writeSlugs(
        next ? [slug, ...current] : current.filter((s) => s !== slug),
        user?.id ?? GUEST_OWNER,
      );
      if (IS_LIVE_API && user) {
        try {
          await liveToggleWishlist(slug, next);
        } catch (error) {
          // Server said no: revert so the heart never lies.
          const after = readSlugs();
          writeSlugs(
            next ? after.filter((s) => s !== slug) : [slug, ...after],
            user.id,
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
