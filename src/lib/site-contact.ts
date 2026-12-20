"use client";

import { useEffect, useState } from "react";
import { IS_LIVE_API } from "@/config/env";
import { SITE_CONTACT } from "@/data/site";
import { apiRequest } from "@/api/client";
import { toPersianDigits } from "@/lib/format";

export interface SiteContact {
  phoneDisplay: string;
  phoneHref: string;
  phoneHours: string;
  email: string;
  address: string;
  cityLabel: string;
  /** True when the configured phone is an obvious placeholder (…0000). */
  phoneIsPlaceholder: boolean;
}

export function isPlaceholderPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, "");
  return digits.length === 0 || /0{4,}$/.test(digits) || digits.includes("12345678");
}

const FALLBACK: SiteContact = {
  phoneDisplay: SITE_CONTACT.phoneDisplay,
  phoneHref: SITE_CONTACT.phoneHref,
  phoneHours: SITE_CONTACT.phoneHours,
  email: SITE_CONTACT.email,
  address: SITE_CONTACT.address,
  cityLabel: SITE_CONTACT.cityLabel,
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
            ? `tel:${phone.replace(/[^\d+]/g, "")}`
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
