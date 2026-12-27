"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminCustomers,
  fetchLiveParties,
  mapBackendPartyCustomer,
} from "@/lib/live-mutations";
import { INITIAL_ADMIN_CUSTOMERS } from "@/lib/admin/customers-store";
import { INITIAL_IN_STORE_CUSTOMERS } from "@/lib/in-store/mock-data";
import { toCanonicalMobile } from "@/lib/mobile";
import { isTestRecord } from "@/lib/customers/customer-counts";

/**
 * UNIFIED CUSTOMER ENTITY (D02).
 * Single source of truth keyed by canonical mobile (`09XXXXXXXXX`) across
 * Storefront, Site Admin (`/admin/customers`), and In-Store (`/in-store/customers`).
 */

export const UNIFIED_CUSTOMERS_STORAGE_KEY = "almasakhavan_unified_customers_v1";
const CHANGE_EVENT = "almasakhavan:unified-customers";

export type CustomerChannel = "online" | "in_store";
export type UnifiedBalanceType = "debtor" | "creditor" | "settled";

export interface SavedCustomerAddress {
  id: string;
  label: string;
  province: string;
  city: string;
  street: string;
  postalCode: string;
}

export interface UnifiedCustomer {
  id: string;
  /** Backend User id (online account) when this record has one. Admin
   * routes must use this — `id` may be the POS Party id after merging. */
  userId?: string;
  /** Backend Party id (in-store record) when present. POS routes use it. */
  partyId?: string;
  fullName: string;
  /** Unique canonical key: `09XXXXXXXXX` */
  mobile: string;
  email: string;
  landline: string;
  nationalCode: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  addresses: SavedCustomerAddress[];
  group: string;
  balance: number;
  balanceType: UnifiedBalanceType;
  status: "active" | "inactive" | "blocked";
  note: string;
  channels: CustomerChannel[];
  orderCountBaseline: number;
  totalSpentBaseline: number;
  lastActivityAt: string;
  createdAt: string;
}

function buildSeedUnifiedCustomers(): UnifiedCustomer[] {
  const byMobile = new Map<string, UnifiedCustomer>();

  for (const adm of INITIAL_ADMIN_CUSTOMERS) {
    const mobile = toCanonicalMobile(adm.mobile) ?? adm.mobile;
    byMobile.set(mobile, {
      id: adm.id,
      userId: adm.id,
      fullName: adm.fullName,
      mobile,
      email: adm.email,
      landline: "",
      nationalCode: "",
      province: adm.address.province,
      city: adm.address.city,
      address: adm.address.street,
      postalCode: adm.address.postalCode,
      addresses: [
        {
          id: `addr-${adm.id}-1`,
          label: "آدرس پیش‌فرض",
          province: adm.address.province,
          city: adm.address.city,
          street: adm.address.street,
          postalCode: adm.address.postalCode,
        },
      ],
      group: "مشتری آنلاین",
      balance: 0,
      balanceType: "settled",
      status: adm.status,
      note: "",
      channels: ["online"],
      orderCountBaseline: adm.orderCount,
      totalSpentBaseline: adm.totalSpent,
      lastActivityAt: adm.lastOrderAt ?? adm.joinedAt,
      createdAt: adm.joinedAt,
    });
  }

  for (const ins of INITIAL_IN_STORE_CUSTOMERS) {
    const mobile = toCanonicalMobile(ins.mobile) ?? ins.mobile;
    const existing = byMobile.get(mobile);
    if (existing) {
      existing.channels = Array.from(new Set([...existing.channels, "in_store"]));
      existing.partyId = ins.id;
      existing.balance = ins.balance;
      existing.balanceType = ins.balanceType;
      existing.landline = ins.landline || existing.landline;
      existing.nationalCode = ins.nationalCode || existing.nationalCode;
      existing.note = ins.note || existing.note;
    } else {
      byMobile.set(mobile, {
        id: ins.id,
        partyId: ins.id,
        fullName: ins.fullName,
        mobile,
        email: "",
        landline: ins.landline,
        nationalCode: ins.nationalCode,
        province: ins.province ?? "مرکزی",
        city: ins.city ?? "اراک",
        address: ins.address,
        postalCode: "",
        addresses: ins.address
          ? [
              {
                id: `addr-${ins.id}-1`,
                label: "آدرس ثبت‌شده",
                province: ins.province ?? "مرکزی",
                city: ins.city ?? "اراک",
                street: ins.address,
                postalCode: "",
              },
            ]
          : [],
        group: ins.group || "مشتری حضوری",
        balance: ins.balance,
        balanceType: ins.balanceType,
        status: ins.status,
        note: ins.note,
        channels: ["in_store"],
        orderCountBaseline: 0,
        totalSpentBaseline: 0,
        lastActivityAt: ins.createdAt,
        createdAt: ins.createdAt,
      });
    }
  }

  return Array.from(byMobile.values());
}

export const INITIAL_UNIFIED_CUSTOMERS: UnifiedCustomer[] = buildSeedUnifiedCustomers();

export function readUnifiedCustomers(): UnifiedCustomer[] {
  if (typeof window === "undefined") return INITIAL_UNIFIED_CUSTOMERS;
  try {
    const raw = window.localStorage.getItem(UNIFIED_CUSTOMERS_STORAGE_KEY);
    if (!raw) return INITIAL_UNIFIED_CUSTOMERS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as UnifiedCustomer[])
      : INITIAL_UNIFIED_CUSTOMERS;
  } catch {
    return INITIAL_UNIFIED_CUSTOMERS;
  }
}

export function writeUnifiedCustomers(items: UnifiedCustomer[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      UNIFIED_CUSTOMERS_STORAGE_KEY,
      JSON.stringify(items),
    );
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function findUnifiedCustomerByMobile(mobile: string): UnifiedCustomer | null {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) return null;
  return readUnifiedCustomers().find((c) => c.mobile === canonical) ?? null;
}

export function findUnifiedCustomerById(id: string): UnifiedCustomer | null {
  return (
    readUnifiedCustomers().find(
      (c) => c.id === id || c.userId === id || c.partyId === id,
    ) ?? null
  );
}

/**
 * Guarantees unique mobile key: returns existing customer merged with channel/address
 * when mobile already exists; otherwise creates a brand-new unified record.
 */
export function upsertUnifiedCustomerByMobile(input: {
  fullName: string;
  mobile: string;
  channel: CustomerChannel;
  email?: string;
  province?: string;
  city?: string;
  address?: string;
  postalCode?: string;
  landline?: string;
  nationalCode?: string;
}): { customer: UnifiedCustomer; existed: boolean } {
  const canonical = toCanonicalMobile(input.mobile);
  if (!canonical) {
    throw new Error("شماره موبایل معتبر نیست.");
  }

  const current = readUnifiedCustomers();
  const existingIdx = current.findIndex((c) => c.mobile === canonical);
  const nowIso = new Date().toISOString();

  if (existingIdx >= 0) {
    const existing = current[existingIdx];
    const nextAddresses = [...existing.addresses];
    if (
      input.address?.trim() &&
      !nextAddresses.some((a) => a.street === input.address?.trim())
    ) {
      nextAddresses.push({
        id: `addr-${Date.now().toString(36)}`,
        label: input.channel === "online" ? "آدرس آنلاین" : "آدرس حضوری",
        province: input.province ?? existing.province,
        city: input.city ?? existing.city,
        street: input.address.trim(),
        postalCode: input.postalCode ?? existing.postalCode,
      });
    }

    const updated: UnifiedCustomer = {
      ...existing,
      fullName: existing.fullName || input.fullName.trim(),
      email: existing.email || input.email?.trim() || "",
      channels: Array.from(new Set([...existing.channels, input.channel])),
      addresses: nextAddresses,
      lastActivityAt: nowIso,
    };
    const next = [...current];
    next[existingIdx] = updated;
    writeUnifiedCustomers(next);
    return { customer: updated, existed: true };
  }

  const created: UnifiedCustomer = {
    id: `uc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    fullName: input.fullName.trim() || "مشتری جدید",
    mobile: canonical,
    email: input.email?.trim() ?? "",
    landline: input.landline?.trim() ?? "",
    nationalCode: input.nationalCode?.trim() ?? "",
    province: input.province?.trim() ?? "مرکزی",
    city: input.city?.trim() ?? "اراک",
    address: input.address?.trim() ?? "",
    postalCode: input.postalCode?.trim() ?? "",
    addresses: input.address?.trim()
      ? [
          {
            id: `addr-${Date.now().toString(36)}`,
            label: "آدرس پیش‌فرض",
            province: input.province?.trim() ?? "مرکزی",
            city: input.city?.trim() ?? "اراک",
            street: input.address.trim(),
            postalCode: input.postalCode?.trim() ?? "",
          },
        ]
      : [],
    group: input.channel === "online" ? "مشتری آنلاین" : "مشتری حضوری",
    balance: 0,
    balanceType: "settled",
    status: "active",
    note: "",
    channels: [input.channel],
    orderCountBaseline: 0,
    totalSpentBaseline: 0,
    lastActivityAt: nowIso,
    createdAt: nowIso,
  };
  writeUnifiedCustomers([created, ...current]);
  return { customer: created, existed: false };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === UNIFIED_CUSTOMERS_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_UNIFIED_CUSTOMERS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return (
      window.localStorage.getItem(UNIFIED_CUSTOMERS_STORAGE_KEY) ?? SERVER_SNAPSHOT
    );
  } catch {
    return SERVER_SNAPSHOT;
  }
}


/* ------------------------------------------------------------------ */
/* Live sync: merge real online customers + POS parties by mobile so   */
/* a customer shared between channels resolves in both panels (the    */
/* seed-only list made POS profiles of online customers "not found"). */
/* ------------------------------------------------------------------ */

let lastLiveUnifiedSync = 0;
let liveUnifiedSyncDone = false;

function syncLiveUnifiedCustomers(onDone: () => void) {
  if (!IS_LIVE_API) return;
  if (Date.now() - lastLiveUnifiedSync < 30_000) {
    if (liveUnifiedSyncDone) onDone();
    return;
  }
  lastLiveUnifiedSync = Date.now();
  Promise.allSettled([
    fetchLiveAdminCustomers(),
    fetchLiveParties("CUSTOMER").then((rows) => rows.map(mapBackendPartyCustomer)),
  ])
    .then(([adminResult, partyResult]) => {
      const byMobile = new Map<string, UnifiedCustomer>();
      const put = (customer: UnifiedCustomer) => {
        const existing = byMobile.get(customer.mobile);
        if (!existing) {
          byMobile.set(customer.mobile, customer);
          return;
        }
        byMobile.set(customer.mobile, {
          ...existing,
          // Keep the POS party id as the merged id (POS routes/invoices
          // key on it), but preserve BOTH backend ids: admin routes must
          // use userId, POS routes partyId. Losing the User id here made
          // shared customers "not found" in the admin edit form.
          id: customer.channels.includes("in_store") ? customer.id : existing.id,
          userId: existing.userId ?? customer.userId,
          partyId: existing.partyId ?? customer.partyId,
          fullName: existing.fullName || customer.fullName,
          email: existing.email || customer.email,
          landline: existing.landline || customer.landline,
          nationalCode: existing.nationalCode || customer.nationalCode,
          address: existing.address || customer.address,
          balance: customer.channels.includes("in_store")
            ? customer.balance
            : existing.balance,
          balanceType: customer.channels.includes("in_store")
            ? customer.balanceType
            : existing.balanceType,
          channels: Array.from(
            new Set([...existing.channels, ...customer.channels]),
          ),
          // Blocked (online) wins; otherwise active in either channel.
          status:
            existing.status === "blocked" || customer.status === "blocked"
              ? "blocked"
              : existing.status === "active" || customer.status === "active"
                ? "active"
                : "inactive",
          createdAt:
            existing.createdAt < customer.createdAt
              ? existing.createdAt
              : customer.createdAt,
          orderCountBaseline: Math.max(
            existing.orderCountBaseline,
            customer.orderCountBaseline,
          ),
          totalSpentBaseline: Math.max(
            existing.totalSpentBaseline,
            customer.totalSpentBaseline,
          ),
        });
      };

      if (adminResult.status === "fulfilled") {
        for (const adm of adminResult.value) {
          const mobile = toCanonicalMobile(adm.mobile) ?? adm.mobile;
          if (!mobile || isTestRecord(adm.fullName, adm.email)) continue;
          put({
            id: adm.id,
            userId: adm.id,
            fullName: adm.fullName,
            mobile,
            email: adm.email,
            landline: "",
            nationalCode: "",
            province: adm.address.province,
            city: adm.address.city,
            address: adm.address.street,
            postalCode: adm.address.postalCode,
            addresses: adm.address.street
              ? [
                  {
                    id: `addr-${adm.id}-1`,
                    label: "آدرس پیش‌فرض",
                    province: adm.address.province,
                    city: adm.address.city,
                    street: adm.address.street,
                    postalCode: adm.address.postalCode,
                  },
                ]
              : [],
            group: "مشتری آنلاین",
            balance: 0,
            balanceType: "settled",
            status: adm.status,
            note: "",
            channels: ["online"],
            orderCountBaseline: adm.orderCount,
            totalSpentBaseline: adm.totalSpent,
            lastActivityAt: adm.lastOrderAt ?? adm.joinedAt,
            createdAt: adm.joinedAt,
          });
        }
      }
      if (partyResult.status === "fulfilled") {
        for (const party of partyResult.value) {
          const mobile = toCanonicalMobile(party.mobile) ?? party.mobile;
          if (!mobile || isTestRecord(party.fullName, party.group, party.note)) continue;
          put({
            id: party.id,
            partyId: party.id,
            fullName: party.fullName,
            mobile,
            email: "",
            landline: party.landline,
            nationalCode: party.nationalCode,
            province: party.province ?? "مرکزی",
            city: party.city ?? "اراک",
            address: party.address,
            postalCode: "",
            addresses: party.address
              ? [
                  {
                    id: `addr-${party.id}-1`,
                    label: "آدرس ثبت‌شده",
                    province: party.province ?? "مرکزی",
                    city: party.city ?? "اراک",
                    street: party.address,
                    postalCode: "",
                  },
                ]
              : [],
            group: party.group || "مشتری حضوری",
            balance: party.balance,
            balanceType: party.balanceType,
            status: party.status,
            note: party.note,
            channels: ["in_store"],
            orderCountBaseline: 0,
            totalSpentBaseline: 0,
            lastActivityAt: party.createdAt,
            createdAt: party.createdAt,
          });
        }
      }

      // Only replace the local list when BOTH sources answered: replacing
      // with one channel alone made admin/POS/unique counts flip between
      // visits. A failed fetch keeps the previous live list (never seed).
      if (
        adminResult.status === "fulfilled" &&
        partyResult.status === "fulfilled"
      ) {
        writeUnifiedCustomers(Array.from(byMobile.values()));
      }
    })
    .finally(() => {
      liveUnifiedSyncDone = true;
      onDone();
    });
}

export function useUnifiedCustomers() {
  const [liveReady, setLiveReady] = useState(!IS_LIVE_API || liveUnifiedSyncDone);
  useEffect(() => {
    syncLiveUnifiedCustomers(() => setLiveReady(true));
  }, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  let customers: UnifiedCustomer[] = INITIAL_UNIFIED_CUSTOMERS;
  try {
    const parsed = JSON.parse(raw) as UnifiedCustomer[];
    if (Array.isArray(parsed)) customers = parsed;
  } catch {
    customers = INITIAL_UNIFIED_CUSTOMERS;
  }
  return {
    // In live mode never flash the seed/sample customers before the
    // first sync lands.
    customers: IS_LIVE_API && !liveReady ? [] : customers,
    save: writeUnifiedCustomers,
    ready: liveReady,
  };
}
