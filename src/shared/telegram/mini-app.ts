// @ts-nocheck
const getTg = () => globalThis.window?.Telegram?.WebApp;

function call(method, ...args) {
  const tg = getTg();
  if (typeof tg?.[method] === "function") return tg[method](...args);
  return undefined;
}

export function tgReady() {
  call("ready");
}
export function tgExpand() {
  call("expand");
}
export function tgDisableVerticalSwipes() {
  call("disableVerticalSwipes");
}

export function tgOpenTelegramLink(url) {
  const tg = getTg();
  if (typeof tg?.openTelegramLink !== "function") return false;
  tg.openTelegramLink(url);
  return true;
}

export function tgOpenInvoice(url, callback) {
  if (typeof getTg()?.openInvoice === "function")
    call("openInvoice", url, callback);
  else callback?.("unsupported");
}

export function tgHaptic(kind: string, value?: string) {
  const haptic = getTg()?.HapticFeedback;
  if (!haptic) return;
  if (kind === "selection") haptic.selectionChanged?.();
  else if (kind === "notification") haptic.notificationOccurred?.(value);
  else haptic.impactOccurred?.(value ?? "light");
}

export function tgSelection() {
  tgHaptic("selection");
}

const THEME_COLORS = {
  dark: { header: "#242019", background: "#1b1714" },
  light: { header: "#f1ece2", background: "#f7f3ec" },
};

export function tgGetNativeTheme() {
  const scheme = getTg()?.colorScheme;
  return scheme === "dark" || scheme === "light" ? scheme : null;
}

export function tgApplyNativeTheme(theme) {
  const palette = THEME_COLORS[theme] ?? THEME_COLORS.light;
  call("setHeaderColor", palette.header);
  call("setBackgroundColor", palette.background);
}

export function onThemeChanged(handler) {
  const tg = getTg();
  if (typeof tg?.onEvent !== "function") return () => {};
  tg.onEvent("themeChanged", handler);
  return () => tg.offEvent?.("themeChanged", handler);
}

let backHandler = null;

export function tgSetBackButton(visible, handler) {
  const tg = getTg();
  if (!tg?.BackButton) return;
  if (backHandler) tg.BackButton.offClick?.(backHandler);
  backHandler = visible && handler ? handler : null;
  if (backHandler) {
    tg.BackButton.onClick?.(backHandler);
    tg.BackButton.show?.();
  } else {
    tg.BackButton.hide?.();
  }
}
