"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  buildDemoOrdersForUser,
  normalizeOrderCode,
  snapshotToDemoOrder,
  type DemoOrder,
} from "@/lib/orders";
import type { OrderSnapshot } from "@/lib/order";
import { toCanonicalMobile } from "@/lib/mobile";
import { findUserByMobile } from "@/lib/auth";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveAccountOrders } from "@/lib/live-api";
import { liveTrackOrder } from "@/lib/live-mutations";

/**
 * Client-side order store (mock) backing the account panel and guest order tracking.
 * Checkout orders placed on this device are appended here; the seeded sample history is
 * generated per mobile number by `buildDemoOrdersForUser`.
 */

const STORAGE_KEY = "almasakhavan_account_orders_v1";
const ORDER_EVENT = "almasakhavan:orders";

interface StoredOrder {
  order: DemoOrder;
  /** Set when the order was placed while logged in. */
  userId?: string;
}

function readStored(): StoredOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as StoredOrder[]) : [];
  } catch {
    return [];
  }
}

function writeStored(entries: StoredOrder[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore quota / private-mode errors.
  }
  window.dispatchEvent(new Event(ORDER_EVENT));
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(ORDER_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(ORDER_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export interface AccountUser {
  id: string;
  mobile: string;
  fullName: string;
}

/** Sample orders for a mobile number, named after the matching account when one exists. */
function getSampleOrders(mobile: string): DemoOrder[] {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) return [];

  const account = findUserByMobile(canonical);
  if (account) return buildDemoOrdersForUser(account);

  // Guests can still track the shared demo number.
  if (canonical === "09123456789") {
    return buildDemoOrdersForUser({ id: "demo", mobile: canonical, fullName: "سارا رضایی" });
  }
  return [];
}

function dedupeByCode(orders: DemoOrder[]): DemoOrder[] {
  const seen = new Set<string>();
  return orders.filter((order) => {
    const key = order.code.toUpperCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The signed-in user's orders: their own checkout orders plus the sample history. */
export function getOrdersForUser(user: AccountUser): DemoOrder[] {
  const ownOrders = readStored()
    .filter(({ order, userId }) => userId === user.id || order.mobile === user.mobile)
    .map(({ order }) => order);

  return dedupeByCode([...ownOrders, ...getSampleOrders(user.mobile)]).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

function getOrdersSnapshot(): string {
  if (typeof window === "undefined") return "undefined";
  return JSON.stringify(readStored().map(({ order, userId }) => ({ order, userId })));
}

export interface AccountOrdersState {
  orders: DemoOrder[];
  /** False until the client has read localStorage. */
  ready: boolean;
}

/** Reactive order list for the given account (empty and ready when signed out). */
export function useAccountOrders(user: AccountUser | null): AccountOrdersState {
  const [liveOrders, setLiveOrders] = useState<DemoOrder[] | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (!IS_LIVE_API || !userId) return;
    let cancelled = false;
    fetchLiveAccountOrders()
      .then((orders) => {
        if (!cancelled) setLiveOrders(orders);
      })
      .catch(() => {
        if (!cancelled) setLiveOrders([]);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const raw = useSyncExternalStore(subscribe, getOrdersSnapshot, () => "undefined");
  if (IS_LIVE_API && user !== null) {
    return { orders: liveOrders ?? [], ready: liveOrders !== null };
  }

  if (raw === "undefined") return { orders: [], ready: false };
  if (user === null) return { orders: [], ready: true };

  try {
    const stored = (JSON.parse(raw) as { order: DemoOrder; userId?: string }[])
      .filter(({ order, userId }) => userId === user.id || order.mobile === user.mobile)
      .map(({ order }) => order);

    const orders = dedupeByCode([...stored, ...getSampleOrders(user.mobile)]).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return { orders, ready: true };
  } catch {
    return { orders: [], ready: true };
  }
}

/** Saves a freshly placed checkout order (linked to the user when signed in). */
export function saveAccountOrder(snapshot: OrderSnapshot, userId?: string) {
  const order = snapshotToDemoOrder(snapshot, "awaiting-payment");
  const existing = readStored().filter(
    (entry) => entry.order.code.toUpperCase() !== order.code.toUpperCase(),
  );
  writeStored([...existing, { order, userId }]);
}

/** Marks an order as paid after a successful (mock) payment and extends its timeline. */
export function markOrderPaid(code: string) {
  const normalized = normalizeOrderCode(code).toUpperCase();
  let changed = false;

  const next = readStored().map((entry) => {
    if (entry.order.code.toUpperCase() !== normalized) return entry;
    if (entry.order.status !== "awaiting-payment") return entry;
    changed = true;
    return {
      ...entry,
      order: {
        ...entry.order,
        status: "processing" as const,
        history: [
          ...entry.order.history,
          { status: "processing" as const, at: new Date().toISOString() },
        ],
      },
    };
  });

  if (changed) writeStored(next);
}

/** Looks up an order by code across local checkout orders and the sample history. */
export function findOrderByCode(code: string): DemoOrder | null {
  const normalized = normalizeOrderCode(code).toUpperCase();
  const local = readStored().find(({ order }) => order.code.toUpperCase() === normalized);
  if (local) return local.order;

  for (const mobile of new Set(["09123456789", ...readStored().map(({ order }) => order.mobile)])) {
    const match = getSampleOrders(mobile).find(
      (order) => order.code.toUpperCase() === normalized,
    );
    if (match) return match;
  }
  return null;
}

/** Returns the order only when BOTH order number and mobile match; otherwise null. */
export function toOrderLookup(code: string, mobile: string): DemoOrder | null {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) return null;

  const wanted = normalizeOrderCode(code).toUpperCase();

  const local = readStored().find(
    ({ order }) => order.code.toUpperCase() === wanted && order.mobile === canonical,
  );
  if (local) return local.order;

  return (
    getSampleOrders(canonical).find((order) => order.code.toUpperCase() === wanted) ?? null
  );
}

/* ------------------------------------------------------------------ */
/* Guest order tracking (mock) + client-side rate limiting             */
/* ------------------------------------------------------------------ */

export const TRACK_MAX_ATTEMPTS = 6;
export const TRACK_WINDOW_MS = 60 * 1000;
const TRACK_GUARD_KEY = "almasakhavan_track_guard_v1";
const TRACK_DELAY_MS = 900;

function readTrackAttempts(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TRACK_GUARD_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((value): value is number => typeof value === "number")
      : [];
  } catch {
    return [];
  }
}

function writeTrackAttempts(attempts: number[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRACK_GUARD_KEY, JSON.stringify(attempts));
  } catch {
    // Ignore quota / private-mode errors.
  }
}

/** Seconds until another tracking attempt is allowed (0 when not rate-limited). */
export function trackRateLimitRemaining(): number {
  const now = Date.now();
  const recent = readTrackAttempts().filter((at) => now - at < TRACK_WINDOW_MS);
  if (recent.length < TRACK_MAX_ATTEMPTS) return 0;
  return Math.ceil((recent[0] + TRACK_WINDOW_MS - now) / 1000);
}

export type TrackOutcome =
  | { status: "found"; order: DemoOrder }
  | { status: "not-found" }
  | { status: "rate-limited"; retryAfter: number };

/**
 * Guest order tracking: returns the order only when BOTH the order number and the mobile
 * number belong to the same order. Any mismatch yields the same generic "not-found" result.
 */
export async function trackOrder(orderNumber: string, mobile: string): Promise<TrackOutcome> {
  if (IS_LIVE_API) {
    const order = await liveTrackOrder(
      normalizeOrderCode(orderNumber),
      toCanonicalMobile(mobile) ?? mobile,
    );
    return order ? { status: "found", order } : { status: "not-found" };
  }
  const retryAfter = trackRateLimitRemaining();
  if (retryAfter > 0) return { status: "rate-limited", retryAfter };

  // Count the attempt before the simulated latency so rapid double-submits are covered.
  const now = Date.now();
  const recent = readTrackAttempts().filter((at) => now - at < TRACK_WINDOW_MS);
  writeTrackAttempts([...recent, now]);

  await new Promise((resolve) => window.setTimeout(resolve, TRACK_DELAY_MS));

  const order = toOrderLookup(orderNumber, mobile);
  return order ? { status: "found", order } : { status: "not-found" };
}

