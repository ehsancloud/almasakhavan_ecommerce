"use client";

import { useEffect, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveWholesaleLeads,
  fireLive,
  isBackendId,
  liveConvertWholesaleLead,
  liveEnabled,
  liveSubmitWholesale,
  liveUpdateWholesaleLead,
} from "@/lib/live-mutations";
import { toCanonicalMobile } from "@/lib/mobile";

/**
 * SHARED WHOLESALE REQUESTS STORE (D05).
 * Storefront `/wholesale` writes here; `/in-store/wholesale` manages follow-up,
 * notes, status transitions, and safe conversion into unified customers.
 */

export const WHOLESALE_STORAGE_KEY = "almasakhavan_wholesale_requests_v1";
const CHANGE_EVENT = "almasakhavan:wholesale-requests";

export type WholesaleRequestStatus =
  | "new"
  | "following_up"
  | "contacted"
  | "converted"
  | "archived";

export const WHOLESALE_STATUS_OPTIONS: {
  value: WholesaleRequestStatus;
  label: string;
}[] = [
  { value: "new", label: "جدید" },
  { value: "following_up", label: "در حال پیگیری" },
  { value: "contacted", label: "تماس گرفته شد" },
  { value: "converted", label: "تبدیل به مشتری" },
  { value: "archived", label: "بایگانی" },
];

export interface WholesaleRequestNote {
  id: string;
  at: string; // ISO
  actorName: string;
  text: string;
}

export interface WholesaleRequest {
  id: string;
  fullName: string;
  companyName: string;
  mobile: string; // canonical 09XXXXXXXXX
  city: string;
  productInterest: string;
  approxQuantity: string;
  description: string;
  status: WholesaleRequestStatus;
  notes: WholesaleRequestNote[];
  convertedCustomerId?: string | null;
  createdAt: string; // ISO
}

export interface WholesaleRequestInput {
  fullName: string;
  companyName: string;
  mobile: string;
  city: string;
  productInterest: string;
  approxQuantity: string;
  description: string;
}

export const INITIAL_WHOLESALE_REQUESTS: WholesaleRequest[] = [
  {
    id: "wh-103",
    fullName: "مسعود رضایی",
    companyName: "رستوران سنتی نگین",
    mobile: "09128889900",
    city: "تهران",
    productInterest: "برنج طارم هاشمی (۱۰ کیلوگرم)",
    approxQuantity: "۴۰ کیسه",
    description: "نیاز به ارسال ماهانه برای شعبه مرکزی و ولیعصر داریم.",
    status: "new",
    notes: [],
    createdAt: "2025-12-18T09:30:00+03:30",
  },
  {
    id: "wh-102",
    fullName: "فرهاد کریمی",
    companyName: "هایپرمارکت البرز",
    mobile: "09352223344",
    city: "کرج",
    productInterest: "هاشمی ممتاز (۱۰ کیلوگرم)",
    approxQuantity: "۱۰۰ کیسه",
    description: "لطفاً زمان ارسال و شرایط تسویه را تلفنی اعلام کنید.",
    status: "following_up",
    notes: [
      {
        id: "wn-1",
        at: "2025-12-16T14:20:00+03:30",
        actorName: "مدیر ارشد",
        text: "تماس اولیه برقرار شد؛ منتظر تأیید نهایی تعداد کیسه.",
      },
    ],
    createdAt: "2025-12-15T11:10:00+03:30",
  },
  {
    id: "wh-101",
    fullName: "علی محمدی",
    companyName: "پخش مواد غذایی اخوان",
    mobile: "09121234567",
    city: "اراک",
    productInterest: "برنج فجر (۱۰ کیلوگرم)",
    approxQuantity: "۶۰ کیسه",
    description: "سفارش تکرارشونده فصلی برای فروشگاه.",
    status: "contacted",
    notes: [],
    createdAt: "2025-12-11T16:40:00+03:30",
  },
];

function emitChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function readWholesaleRequests(): WholesaleRequest[] {
  if (typeof window === "undefined") return INITIAL_WHOLESALE_REQUESTS;
  try {
    const raw = window.localStorage.getItem(WHOLESALE_STORAGE_KEY);
    if (!raw) return INITIAL_WHOLESALE_REQUESTS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as WholesaleRequest[])
      : INITIAL_WHOLESALE_REQUESTS;
  } catch {
    return INITIAL_WHOLESALE_REQUESTS;
  }
}

export function writeWholesaleRequests(items: WholesaleRequest[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WHOLESALE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
  emitChange();
}

export function createWholesaleRequest(
  input: WholesaleRequestInput,
): WholesaleRequest {
  const canonical = toCanonicalMobile(input.mobile) ?? input.mobile.trim();
  const next: WholesaleRequest = {
    id: `wh-${Date.now().toString(36)}`,
    fullName: input.fullName.trim(),
    companyName: input.companyName.trim(),
    mobile: canonical,
    city: input.city.trim(),
    productInterest: input.productInterest.trim(),
    approxQuantity: input.approxQuantity.trim(),
    description: input.description.trim(),
    status: "new",
    notes: [],
    convertedCustomerId: null,
    createdAt: new Date().toISOString(),
  };
  writeWholesaleRequests([next, ...readWholesaleRequests()]);
  if (liveEnabled()) {
    fireLive(
      "wholesale submit",
      liveSubmitWholesale(input).then((created) => {
        writeWholesaleRequests(
          readWholesaleRequests().map((item) =>
            item.id === next.id ? { ...created, notes: item.notes } : item,
          ),
        );
      }),
    );
  }
  return next;
}

export function updateWholesaleRequestStatus(
  id: string,
  status: WholesaleRequestStatus,
): WholesaleRequest | null {
  const current = readWholesaleRequests();
  const idx = current.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const updated: WholesaleRequest = { ...current[idx], status };
  const next = [...current];
  next[idx] = updated;
  writeWholesaleRequests(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive(
      "wholesale status",
      status === "converted"
        ? liveConvertWholesaleLead(id)
        : liveUpdateWholesaleLead(id, { status }),
    );
  }
  return updated;
}

export function addWholesaleRequestNote(
  id: string,
  text: string,
  actorName: string,
): WholesaleRequest | null {
  const clean = text.trim();
  if (!clean) return null;
  const current = readWholesaleRequests();
  const idx = current.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const note: WholesaleRequestNote = {
    id: `wn-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    actorName,
    text: clean,
  };
  const updated: WholesaleRequest = {
    ...current[idx],
    notes: [note, ...current[idx].notes],
  };
  const next = [...current];
  next[idx] = updated;
  writeWholesaleRequests(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive(
      "wholesale note",
      liveUpdateWholesaleLead(id, {
        internalNotes: updated.notes.map((n) => n.text).join("\n"),
      }),
    );
  }
  return updated;
}

export function markWholesaleConverted(
  id: string,
  customerId: string,
): WholesaleRequest | null {
  const current = readWholesaleRequests();
  const idx = current.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const updated: WholesaleRequest = {
    ...current[idx],
    status: "converted",
    convertedCustomerId: customerId,
  };
  const next = [...current];
  next[idx] = updated;
  writeWholesaleRequests(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive("wholesale convert", liveConvertWholesaleLead(id));
  }
  return updated;
}

export function countNewWholesaleRequests(
  items: readonly WholesaleRequest[],
): number {
  return items.filter((item) => item.status === "new").length;
}

export function getWholesaleStats(items: readonly WholesaleRequest[]) {
  return {
    newCount: items.filter((i) => i.status === "new").length,
    followingCount: items.filter((i) => i.status === "following_up").length,
    convertedCount: items.filter((i) => i.status === "converted").length,
    totalCount: items.length,
  };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === WHOLESALE_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_WHOLESALE_REQUESTS);

let lastLiveWholesaleSync = 0;
function syncLiveWholesale() {
  if (!IS_LIVE_API || Date.now() - lastLiveWholesaleSync < 30_000) return;
  lastLiveWholesaleSync = Date.now();
  fetchLiveWholesaleLeads()
    .then((requests) => writeWholesaleRequests(requests))
    .catch(() => {
      lastLiveWholesaleSync = 0;
    });
}

export function useWholesaleRequests() {
  useEffect(syncLiveWholesale, []);
  const raw = useSyncExternalStore(
    subscribe,
    () => (typeof window === "undefined" ? SERVER_SNAPSHOT : JSON.stringify(readWholesaleRequests())),
    () => SERVER_SNAPSHOT,
  );
  try {
    return { requests: JSON.parse(raw) as WholesaleRequest[], ready: true };
  } catch {
    return { requests: INITIAL_WHOLESALE_REQUESTS, ready: true };
  }
}
