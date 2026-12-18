import { ENV } from "@/config/env";

/**
 * Central behavioral constants (`src/config/app.ts`) with env-driven overrides.
 * Server responses remain the sole source of truth for prices, stock, totals, and permissions.
 */
function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const APP_CONFIG = {
  apiVersion: "v1",
  currency: {
    code: "IRT",
    label: "تومان",
  },
  otp: {
    length: parsePositiveInt(process.env.NEXT_PUBLIC_OTP_LENGTH, 6),
    ttlSeconds: parsePositiveInt(process.env.NEXT_PUBLIC_OTP_TTL_SECONDS, 120),
    maxAttempts: parsePositiveInt(process.env.NEXT_PUBLIC_OTP_MAX_ATTEMPTS, 5),
    lockoutSeconds: parsePositiveInt(
      process.env.NEXT_PUBLIC_OTP_LOCKOUT_SECONDS,
      15 * 60,
    ),
  },
  auth: {
    adminIdleTimeoutMs: ENV.adminIdleMinutes * 60 * 1000,
  },
  track: {
    maxAttempts: 6,
  },
  wholesale: {
    cooldownMs: 30_000,
  },
  uploads: {
    maxImageBytes: parsePositiveInt(
      process.env.NEXT_PUBLIC_MAX_UPLOAD_BYTES,
      5 * 1024 * 1024,
    ),
    imageMimeTypes: ["image/png", "image/jpeg", "image/jpg"] as const,
    attachmentMimeTypes: [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "application/pdf",
    ] as const,
  },
  documentPrefixes: {
    invoice: "F-",
    purchase: "P-",
    payment: "R-",
  },
  pagination: {
    defaultPageSize: parsePositiveInt(
      process.env.NEXT_PUBLIC_DEFAULT_PAGE_SIZE,
      5,
    ),
    compactPageSize: 8,
    largePageSize: 10,
  },
  search: {
    debounceMs: 300,
  },
  api: {
    defaultTimeoutMs: 15_000,
  },
} as const;
