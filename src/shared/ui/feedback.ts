// @ts-nocheck
const toastRegion = () => globalThis.document?.getElementById("toast-region");
const announcer = () => globalThis.document?.getElementById("announcer");
const confirmDialog = () =>
  globalThis.document?.getElementById("confirm-dialog");

function announce(message: string) {
  const region = announcer();
  if (region) region.textContent = String(message ?? "");
}

export function showToast(message: string, type = "info") {
  if (globalThis.document?.querySelector?.("dialog[open]")) return;

  const region = toastRegion();
  if (!region) return;

  const toast = globalThis.document.createElement("div");
  toast.className = "toast";
  toast.dataset.type = type;
  toast.setAttribute("role", "status");

  const text = globalThis.document.createElement("span");
  text.textContent = String(message ?? "");
  const button = globalThis.document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Dismiss notification");
  button.textContent = "×";
  button.addEventListener("click", () => dismiss(toast));
  toast.append(text, button);

  const supportsPopover =
    typeof (toast as any).showPopover === "function" &&
    globalThis.HTMLElement?.prototype &&
    "popover" in globalThis.HTMLElement.prototype;
  if (supportsPopover) toast.setAttribute("popover", "manual");
  region.append(toast);

  if (supportsPopover) (toast as any).showPopover();
  announce(message);

  const timer = globalThis.setTimeout(() => {
    if (toast.matches(":focus-within")) {
      globalThis.setTimeout(() => dismiss(toast), 4000);
    } else {
      dismiss(toast);
    }
  }, 4000);
  toast.addEventListener("beforetoggle", (event: any) => {
    if (event.newState === "closed") globalThis.clearTimeout(timer);
  });
}

function dismiss(toast: HTMLElement) {
  if (
    typeof (toast as any).hidePopover === "function" &&
    toast.matches?.(":popover-open")
  )
    (toast as any).hidePopover();
  toast.remove();
}

export function showConfirm(message: string, options: any = {}) {
  const dialog = confirmDialog() as HTMLDialogElement | null;
  if (!dialog) return Promise.resolve(globalThis.confirm?.(message) ?? false);

  const title = dialog.querySelector("#confirm-title");
  const body = dialog.querySelector("#confirm-message");
  const ok = dialog.querySelector("#confirm-ok");
  const cancel = dialog.querySelector(
    "#confirm-cancel",
  ) as HTMLButtonElement | null;
  if (title) title.textContent = options.title ?? "Confirm";
  if (body) body.textContent = message;
  if (ok) ok.textContent = options.confirmLabel ?? "Confirm";
  if (cancel) {
    cancel.textContent = options.cancelLabel ?? "Cancel";
    cancel.hidden = Boolean(options.hideCancel || options.cancelLabel === "");
  }

  return new Promise((resolve) => {
    const onClose = () => {
      const value = (dialog as any).returnValue;
      (dialog as any).returnValue = "";
      resolve(value === "confirm");
    };
    dialog.addEventListener("close", onClose, { once: true });
    dialog.showModal();
    cancel?.focus?.();
  });
}

export function showAlert(message: string, options: any = {}) {
  return showConfirm(message, {
    ...options,
    title: options.title ?? "Notice",
    confirmLabel: options.confirmLabel ?? "OK",
    cancelLabel: "",
  }).then(() => undefined);
}
