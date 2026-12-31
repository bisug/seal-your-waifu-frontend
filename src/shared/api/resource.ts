// @ts-nocheck
import { apiFetch, getErrorMessage } from "./client.ts";
import { load, setData as setCachedData } from "./cache.ts";

export function createResource(endpoint, options = {}) {
  const state = { data: options.initial ?? null, loading: true, error: null };
  const listeners = new Set();

  function getState() {
    return { ...state };
  }

  function emit() {
    for (const listener of listeners) listener(getState());
  }

  async function refresh(force = false) {
    state.loading = true;
    state.error = null;
    emit();
    try {
      const data = await load(endpoint, () => apiFetch(endpoint), {
        force,
        ttl: options.ttl ?? 60_000,
      });
      state.data = data;
      return data;
    } catch (error) {
      state.error = getErrorMessage(error);
      throw error;
    } finally {
      state.loading = false;
      emit();
    }
  }

  function setData(updater) {
    const next = typeof updater === "function" ? updater(state.data) : updater;
    state.data = next;
    setCachedData(endpoint, next);
    emit();
  }

  return {
    getState,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh,
    setData,
    destroy() {
      listeners.clear();
    },
  };
}
