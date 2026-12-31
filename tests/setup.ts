export const storage = new Map<string, string>();
export const colorSchemeMeta = { content: 'light dark' };
const listeners = new Map<string, Set<(event: unknown) => void>>();
const classList = new Set<string>();

const fakeWindow = {
  setTimeout: (fn: () => void, ms?: number) => globalThis.setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => globalThis.clearTimeout(id),
  addEventListener: (type: string, fn: (event: unknown) => void) => {
    const set = listeners.get(type) ?? new Set();
    set.add(fn);
    listeners.set(type, set);
  },
  removeEventListener: (type: string, fn: (event: unknown) => void) => {
    listeners.get(type)?.delete(fn);
  },
  dispatchEvent: (event: { type: string; detail?: unknown }) => {
    listeners.get(event.type)?.forEach((fn) => fn(event));
  },
  location: { protocol: 'https:', host: 'example.test', search: '', hash: '' },
  matchMedia: () => ({ matches: false }),
  SEAL_CONFIG: {},
};

const fakeDocument = {
  documentElement: {
    classList: {
      contains: (name: string) => classList.has(name),
      toggle: (name: string, force?: boolean) => {
        if (force === undefined ? classList.has(name) : force) classList.add(name);
        else classList.delete(name);
      },
    },
  },
  getElementById: () => null,
  querySelector: (selector: string) =>
    selector.includes('color-scheme') ? colorSchemeMeta : null,
  querySelectorAll: () => [],
  addEventListener: () => {},
};

Object.assign(globalThis, {
  window: fakeWindow,
  document: fakeDocument,
  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  },
  sessionStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  },
  CustomEvent: class {
    type: string;
    detail?: unknown;
    constructor(type: string, options?: { detail?: unknown }) {
      this.type = type;
      this.detail = options?.detail;
    }
  },
});
