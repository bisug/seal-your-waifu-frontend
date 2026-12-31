// @ts-nocheck
const entries = new Map();
const DEFAULT_TTL = 5 * 60 * 1000;

function getEntry(key) {
  let entry = entries.get(key);
  if (!entry) {
    entry = {
      data: undefined,
      error: null,
      loading: false,
      expiresAt: 0,
      generation: 0,
      promise: null,
      subscribers: new Set(),
    };
    entries.set(key, entry);
  }
  return entry;
}

function notify(entry) {
  for (const listener of entry.subscribers) listener(entry);
}

export function peek(key) {
  return entries.get(key)?.data;
}

export function subscribe(key, listener) {
  const entry = getEntry(key);
  entry.subscribers.add(listener);
  return () => entry.subscribers.delete(listener);
}

export async function load(
  key,
  fetcher,
  { ttl = DEFAULT_TTL, force = false } = {},
) {
  const entry = getEntry(key);
  const fresh =
    !force && entry.expiresAt > Date.now() && entry.data !== undefined;
  if (fresh) return entry.data;
  if (entry.promise) return entry.promise;

  const generation = entry.generation;
  entry.loading = true;
  entry.error = null;
  notify(entry);

  entry.promise = (async () => {
    try {
      const data = await fetcher();
      if (generation === entry.generation) {
        entry.data = data;
        entry.expiresAt = Date.now() + ttl;
      }
      return data;
    } catch (error) {
      if (generation === entry.generation) entry.error = error;
      throw error;
    } finally {
      if (generation === entry.generation) {
        entry.loading = false;
        entry.promise = null;
        notify(entry);
      }
    }
  })();

  return entry.promise;
}

export function setData(key, updater) {
  const entry = getEntry(key);
  entry.data = typeof updater === "function" ? updater(entry.data) : updater;
  entry.expiresAt = Date.now() + DEFAULT_TTL;
  entry.generation += 1;
  notify(entry);
}

export function invalidate(prefixes) {
  const list = Array.isArray(prefixes) ? prefixes : [prefixes];
  for (const [key, entry] of entries) {
    if (list.some((prefix) => key === prefix || key.startsWith(prefix))) {
      entry.expiresAt = 0;
      entry.data = undefined;
      entry.generation += 1;
      entry.promise = null;
      notify(entry);
    }
  }
}

export function getEntryState(key) {
  const entry = getEntry(key);
  return { data: entry.data, error: entry.error, loading: entry.loading };
}
