/**
 * Central business & UI policy constants.
 * In `API_MODE=live`, server responses remain the authoritative source of truth
 * for prices, stock, totals, discounts, shipping costs, and permissions.
 */
export const APP_CONSTANTS = {
  currencyLabel: "تومان",
  otp: {
    length: 6,
    ttlSeconds: 120,
    maxAttempts: 5,
    lockoutSeconds: 15 * 60,
  },
  track: {
    maxAttempts: 6,
  },
  wholesale: {
    cooldownMs: 30_000,
  },
  uploads: {
    maxImageBytes: 5 * 1024 * 1024,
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
    defaultListSize: 5,
    compactListSize: 8,
    largeListSize: 10,
  },
  api: {
    defaultTimeoutMs: 15_000,
  },
} as const;
