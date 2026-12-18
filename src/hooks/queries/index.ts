"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { APP_CONFIG } from "@/config/app";
import { toUserFacingErrorMessage } from "@/api/errors";

/**
 * Lightweight zero-dependency Query / Mutation layer (`src/hooks/queries`).
 * Supports:
 * - AbortController cancellation on unmount / route change
 * - Cache invalidation registry by query key prefix
 * - Debounced search inputs
 */

const cacheListeners = new Map<string, Set<() => void>>();

export function invalidateQueryKeys(keys: readonly string[]): void {
  for (const key of keys) {
    cacheListeners.get(key)?.forEach((listener) => listener());
  }
}

export function useDebouncedValue<T>(
  value: T,
  delayMs: number = APP_CONFIG.search.debounceMs,
): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export interface ApiQueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useApiQuery<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  enabled = true,
): ApiQueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const refetch = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let set = cacheListeners.get(key);
    if (!set) {
      set = new Set();
      cacheListeners.set(key, set);
    }
    set.add(refetch);
    return () => {
      set?.delete(refetch);
      if (set && set.size === 0) cacheListeners.delete(key);
    };
  }, [key, enabled, refetch]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;

    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (!active || controller.signal.aborted) return;
        setError(toUserFacingErrorMessage(err));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [key, version, enabled]);

  return { data, loading, error, refetch };
}

export function useApiMutation<TInput, TResult>(
  mutator: (input: TInput) => Promise<TResult>,
  options?: { invalidateKeys?: readonly string[] },
) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalidateKeys = options?.invalidateKeys;

  const mutate = useCallback(
    async (input: TInput): Promise<TResult> => {
      setLoading(true);
      setError(null);
      try {
        const res = await mutator(input);
        if (invalidateKeys?.length) {
          invalidateQueryKeys(invalidateKeys);
        }
        return res;
      } catch (err) {
        const msg = toUserFacingErrorMessage(err);
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [mutator, invalidateKeys],
  );

  return { mutate, loading, error };
}
