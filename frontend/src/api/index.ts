import { IS_LIVE_API } from "@/config/env";
import type { ServiceRegistry } from "@/api/services";

/**
 * Runtime service registry selector (`src/api`).
 * In `live` mode, `mockAdapters` is never imported into the main chunk (dynamic import).
 */
let cachedRegistry: ServiceRegistry | null = null;

export async function getServices(): Promise<ServiceRegistry> {
  if (cachedRegistry) return cachedRegistry;
  if (IS_LIVE_API) {
    const { liveAdapters } = await import("./adapters/live");
    cachedRegistry = liveAdapters;
    return liveAdapters;
  }
  const { mockAdapters } = await import("./adapters/mock");
  cachedRegistry = mockAdapters;
  return mockAdapters;
}

export * from "@/api/client";
export * from "@/api/errors";
export * from "@/api/endpoints";
export * from "@/api/services";
