// @ts-nocheck
import { apiFetch, getErrorMessage } from "./client.ts";

export function createPagedGrid(endpoint, options = {}) {
  const limit = options.limit ?? 24;
  const params = { ...options.params };
  const state = {
    items: [],
    total: 0,
    page: 1,
    hasMore: true,
    loading: false,
    error: null,
    search: "",
    params,
  };
  const listeners = new Set();
  let debounceTimer = null;
  let observer = null;
  let requestId = 0;

  function emit() {
    for (const listener of listeners) listener(getState());
  }

  function getState() {
    return { ...state, items: [...state.items] };
  }

  function buildUrl(page) {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      search: state.search,
      ...state.params,
    });
    return `${endpoint}?${query.toString()}`;
  }

  async function loadMore() {
    if (state.loading || !state.hasMore) return;
    const id = ++requestId;
    state.loading = true;
    state.error = null;
    emit();
    try {
      const data = await apiFetch(buildUrl(state.page));
      if (id !== requestId) return;
      const items = Array.isArray(data?.items) ? data.items : [];
      state.items.push(...items);
      if (typeof data?.total === "number") state.total = data.total;
      if (items.length === 0) state.hasMore = false;
      else if (state.total) state.hasMore = state.page * limit < state.total;
      else state.hasMore = items.length === limit;
      state.page += 1;
    } catch (error) {
      if (id === requestId) state.error = getErrorMessage(error);
    } finally {
      if (id === requestId) {
        state.loading = false;
        emit();
      }
    }
  }

  function reset() {
    requestId += 1;
    state.items = [];
    state.page = 1;
    state.total = 0;
    state.hasMore = true;
    state.error = null;
    state.loading = false;
    emit();
    void loadMore();
  }

  function debouncedReset() {
    globalThis.clearTimeout(debounceTimer);
    debounceTimer = globalThis.setTimeout(reset, 400);
  }

  return {
    getState,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setSearch(value) {
      state.search = value;
      debouncedReset();
    },
    setParams(next) {
      Object.assign(state.params, next);
      reset();
    },
    refresh: reset,
    loadMore,
    observe(element) {
      observer?.disconnect();
      if (!element) return;
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.at(-1)?.isIntersecting) void loadMore();
        },
        { rootMargin: "200px" },
      );
      observer.observe(element);
    },
    destroy() {
      globalThis.clearTimeout(debounceTimer);
      observer?.disconnect();
      listeners.clear();
    },
  };
}
