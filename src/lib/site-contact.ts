"use client";

import { useEffect, useState } from "react";
import { IS_LIVE_API } from "@/config/env";
import { SITE_CONTACT } from "@/data/site";
import { apiRequest } from "@/api/client";
import { toEnglishDigits, toPersianDigits } from "@/lib/format";

export interface SiteContact {
  phoneDisplay: string;
  phoneHref: string;
  phoneHours: string;
  email: string;
  address: string;
  cityLabel: string;
  /** Map pin from settings; null when unset — map then queries by address. */
  mapLat: number | null;
  mapLng: number | null;
  /** True when the configured phone is an obvious placeholder (…0000). */
  phoneIsPlaceholder: boolean;
}

export function isPlaceholderPhone(phone: string): boolean {
  // Normalise Persian/Arabic digits first: stripping non-ASCII digits made
  // every Persian-digit number look empty (hence placeholder).
  const digits = toEnglishDigits(phone).replace(/[^\d]/g, "");
  return digits.length === 0 || /0{4,}$/.test(digits) || digits.includes("12345678");
}

function parseCoord(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(toEnglishDigits(value))
        : NaN;
  return Number.isFinite(n) && n !== 0 ? n : null;
}

const FALLBACK: SiteContact = {
  phoneDisplay: SITE_CONTACT.phoneDisplay,
  phoneHref: SITE_CONTACT.phoneHref,
  phoneHours: SITE_CONTACT.phoneHours,
  email: SITE_CONTACT.email,
  address: SITE_CONTACT.address,
  cityLabel: SITE_CONTACT.cityLabel,
  mapLat: SITE_CONTACT.mapLat,
  mapLng: SITE_CONTACT.mapLng,
  phoneIsPlaceholder: isPlaceholderPhone(SITE_CONTACT.phoneDisplay),
};

let cached: SiteContact | null = null;
let inflight: Promise<SiteContact> | null = null;

async function fetchSiteContact(): Promise<SiteContact> {
  if (cached) return cached;
  if (!inflight) {
    inflight = apiRequest<Record<string, unknown>>("/api/v1/settings/site")
      .then((data) => {
        const phone = typeof data.phone === "string" ? data.phone : "";
        const contact: SiteContact = {
          phoneDisplay: phone ? toPersianDigits(phone) : FALLBACK.phoneDisplay,
          phoneHref: phone
            ? `tel:${toEnglishDigits(phone).replace(/[^\d+]/g, "")}`
            : FALLBACK.phoneHref,
          phoneHours:
            typeof data.workingHours === "string" && data.workingHours
              ? data.workingHours
              : FALLBACK.phoneHours,
          email:
            typeof data.email === "string" && data.email
              ? data.email
              : FALLBACK.email,
          address:
            typeof data.address === "string" && data.address
              ? data.address
              : FALLBACK.address,
          cityLabel:
            typeof data.city === "string" && data.city
              ? data.city
              : FALLBACK.cityLabel,
          // Pin follows the same settings record as the address; when the
          // admin has not set coords, null makes the map query by address
          // instead of showing a hardcoded pin that contradicts it.
          mapLat: parseCoord(data.lat),
          mapLng: parseCoord(data.lng),
          phoneIsPlaceholder: isPlaceholderPhone(phone || FALLBACK.phoneDisplay),
        };
        cached = contact;
        return contact;
      })
      .catch(() => FALLBACK);
  }
  return inflight;
}

/**
 * Single source for storefront phone/address: live mode reads the public
 * site settings (`/settings/site`, edited in admin general settings);
 * mock mode uses the static SITE_CONTACT. Starts from the static value so
 * SSR/first paint is stable, then swaps in the settings value.
 */
export function useSiteContact(): SiteContact {
  const [contact, setContact] = useState<SiteContact>(cached ?? FALLBACK);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchSiteContact().then((value) => {
      if (!cancelled) setContact(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return contact;
}
