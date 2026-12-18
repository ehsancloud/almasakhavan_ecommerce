/**
 * Validated runtime environment config (`src/config/env.ts`).
 * Supports `NEXT_PUBLIC_API_MODE=mock|live` and fails clearly when live config is incomplete.
 */

export type ApiMode = "mock" | "live";
export type AppEnvName = "development" | "staging" | "production";

function normalizeBaseUrl(raw: string | undefined): string {
  return (raw?.trim() ?? "").replace(/\/+$/, "");
}

function parseApiMode(raw: string | undefined): ApiMode {
  return raw?.trim().toLowerCase() === "live" ? "live" : "mock";
}

function parseAppEnv(raw: string | undefined): AppEnvName {
  const value = raw?.trim().toLowerCase();
  if (value === "production") return "production";
  if (value === "staging") return "staging";
  return "development";
}

export interface AppEnvironment {
  apiMode: ApiMode;
  appEnv: AppEnvName;
  apiBaseUrl: string;
  mediaBaseUrl: string;
  siteUrl: string;
  adminUrl: string;
  smsMode: ApiMode;
  adminIdleMinutes: number;
  sentryDsn: string;
}

export const ENV: AppEnvironment = {
  apiMode: parseApiMode(process.env.NEXT_PUBLIC_API_MODE),
  appEnv: parseAppEnv(process.env.NEXT_PUBLIC_APP_ENV ?? process.env.NODE_ENV),
  apiBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL),
  mediaBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_MEDIA_BASE_URL),
  siteUrl:
    normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://almasakhavan.ir",
  adminUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_ADMIN_URL),
  smsMode: parseApiMode(process.env.NEXT_PUBLIC_SMS_MODE),
  adminIdleMinutes:
    Number.parseInt(process.env.NEXT_PUBLIC_ADMIN_IDLE_MINUTES ?? "30", 10) || 30,
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ?? "",
};

export const IS_LIVE_API = ENV.apiMode === "live";
export const IS_MOCK_API = ENV.apiMode === "mock";

/**
 * Validates required env variables at startup/call time.
 * Returns a human-readable list of missing/invalid settings instead of crashing silently.
 */
export function validateEnv(config: AppEnvironment = ENV): string[] {
  const errors: string[] = [];
  if (config.apiMode === "live") {
    if (!config.apiBaseUrl) {
      errors.push(
        "در حالت NEXT_PUBLIC_API_MODE=live، مقدار NEXT_PUBLIC_API_BASE_URL الزامی است.",
      );
    } else {
      try {
        new URL(config.apiBaseUrl);
      } catch {
        errors.push("مقدار NEXT_PUBLIC_API_BASE_URL یک آدرس معتبر نیست.");
      }
    }
  }
  if (config.mediaBaseUrl) {
    try {
      new URL(config.mediaBaseUrl);
    } catch {
      errors.push("مقدار NEXT_PUBLIC_MEDIA_BASE_URL یک آدرس معتبر نیست.");
    }
  }
  if (config.adminIdleMinutes < 1) {
    errors.push("مقدار NEXT_PUBLIC_ADMIN_IDLE_MINUTES باید حداقل ۱ دقیقه باشد.");
  }
  return errors;
}

export function assertValidEnv(config: AppEnvironment = ENV): void {
  const errors = validateEnv(config);
  if (errors.length > 0) {
    throw new Error(`خطای پیکربندی محیطی:\n- ${errors.join("\n- ")}`);
  }
}
