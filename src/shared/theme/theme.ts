// @ts-nocheck
const KEY = "seal-theme";
const META = 'meta[name="color-scheme"]';

function storedScheme() {
  try {
    const saved = globalThis.localStorage?.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

function systemScheme() {
  try {
    return globalThis.window?.matchMedia?.("(prefers-color-scheme: dark)")
      .matches
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function writeMeta(content) {
  const meta = globalThis.document?.querySelector?.(META);
  if (meta) meta.content = content;
}

export function getTheme() {
  return storedScheme() ?? systemScheme();
}

export function hasStoredScheme() {
  return storedScheme() !== null;
}

export function followSystemTheme() {
  const saved = storedScheme();
  if (saved) return saved;
  const scheme = systemScheme();
  writeMeta("light dark");
  globalThis.document?.documentElement?.classList?.toggle(
    "dark",
    scheme === "dark",
  );
  return scheme;
}

export function applyTheme(theme, { persist = true } = {}) {
  const mode = theme === "dark" ? "dark" : "light";
  writeMeta(mode);
  globalThis.document?.documentElement?.classList?.toggle(
    "dark",
    mode === "dark",
  );
  if (persist) {
    try {
      globalThis.localStorage?.setItem(KEY, mode);
    } catch {
      /* ignore */
    }
  }
  return mode;
}

export function toggleTheme() {
  const system = systemScheme();
  const target = getTheme() === "dark" ? "light" : "dark";

  if (target === system) {
    try {
      globalThis.localStorage?.removeItem(KEY);
    } catch {
      /* ignore */
    }
    writeMeta("light dark");
    globalThis.document?.documentElement?.classList?.toggle(
      "dark",
      system === "dark",
    );
    return system;
  }

  return applyTheme(target);
}

export function watchSystemTheme(handler) {
  const query = globalThis.window?.matchMedia?.("(prefers-color-scheme: dark)");
  if (!query) return () => {};
  if (typeof query.addEventListener === "function") {
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }
  query.addListener?.(handler);
  return () => query.removeListener?.(handler);
}
