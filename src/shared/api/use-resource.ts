import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, getErrorMessage } from "./client.ts";
import { load, setData as setCachedData } from "./cache.ts";

type State<T> = { data: T | null; loading: boolean; error: string | null };

export function useResource<T = unknown>(
  endpoint: string,
  options: { initial?: T | null; ttl?: number; enabled?: boolean } = {},
) {
  const [state, setState] = useState<State<T>>({
    data: (options.initial ?? null) as T | null,
    loading: options.enabled !== false,
    error: null,
  });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(
    async (force = false) => {
      if (options.enabled === false) return null;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = (await load(endpoint, () => apiFetch(endpoint), {
          force,
          ttl: options.ttl ?? 60_000,
        })) as T;
        if (mounted.current) setState({ data, loading: false, error: null });
        return data;
      } catch (error) {
        const msg = getErrorMessage(error);
        if (mounted.current)
          setState((s) => ({ ...s, loading: false, error: msg }));
        throw error;
      }
    },
    [endpoint, options.ttl, options.enabled],
  );

  const setData = useCallback(
    (updater: T | ((prev: T | null) => T | null)) => {
      setState((s) => {
        const next =
          typeof updater === "function"
            ? (updater as (prev: T | null) => T | null)(s.data)
            : updater;
        setCachedData(endpoint, next);
        return { ...s, data: next };
      });
    },
    [endpoint],
  );

  useEffect(() => {
    void refresh().catch(() => {});
  }, [refresh]);

  return { ...state, refresh, setData };
}
