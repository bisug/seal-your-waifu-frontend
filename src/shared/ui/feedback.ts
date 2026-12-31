// @ts-nocheck
import { html, render } from "../lib/dom.ts";

const toastRegion = () => globalThis.document?.getElementById("toast-region");
const announcer = () => globalThis.document?.getElementById("announcer");
const confirmDialog = () =>
  globalThis.document?.getElementById("confirm-dialog");

function announce(message) {
  const region = announcer();
  if (region) render(region, html`${message}`);
}

export function showToast(message, type = "info") {
  if (globalThis.document?.querySelector?.("dialog[open]")) return;

  const region = toastRegion();
  if (!region) return;

  const toast = globalThis.document.createElement("div");
  toast.className = "toast";
  toast.dataset.type = type;
  toast.setAttribute("role", "status");
  render(
    toast,
    html`<span>${message}</span
      ><button type="button" aria-label="Dismiss notification">×</button>`,
  );
  toast
    .querySelector("button")
    ?.addEventListener("click", () => dismiss(toast));

  const supportsPopover =
    typeof toast.showPopover === "function" &&
    globalThis.HTMLElement?.prototype &&
    "popover" in globalThis.HTMLElement.prototype;
  if (supportsPopover) toast.setAttribute("popover", "manual");
  region.append(toast);

  if (supportsPopover) toast.showPopover();
  announce(message);

  const timer = globalThis.setTimeout(() => {
    if (toast.matches(":focus-within")) {
      globalThis.setTimeout(() => dismiss(toast), 4000);
    } else {
      dismiss(toast);
    }
  }, 4000);
  toast.addEventListener("beforetoggle", (event) => {
    if (event.newState === "closed") globalThis.clearTimeout(timer);
  });
}

function dismiss(toast) {
  if (
    typeof toast.hidePopover === "function" &&
    toast.matches?.(":popover-open")
  )
    toast.hidePopover();
  toast.remove();
}

export function showConfirm(message, options = {}) {
  const dialog = confirmDialog();
  if (!dialog) return Promise.resolve(globalThis.confirm?.(message) ?? false);

  const title = dialog.querySelector("#confirm-title");
  const body = dialog.querySelector("#confirm-message");
  const ok = dialog.querySelector("#confirm-ok");
  const cancel = dialog.querySelector("#confirm-cancel");
  if (title) title.textContent = options.title ?? "Confirm";
  if (body) body.textContent = message;
  if (ok) ok.textContent = options.confirmLabel ?? "Confirm";
  if (cancel) {
    cancel.textContent = options.cancelLabel ?? "Cancel";
    cancel.hidden = Boolean(options.hideCancel || options.cancelLabel === "");
  }

  return new Promise((resolve) => {
    const onClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = "";
      resolve(value === "confirm");
    };
    dialog.addEventListener("close", onClose, { once: true });
    dialog.showModal();
    cancel?.focus?.();
  });
}

export function showAlert(message, options = {}) {
  return showConfirm(message, {
    ...options,
    title: options.title ?? "Notice",
    confirmLabel: options.confirmLabel ?? "OK",
    cancelLabel: "",
  }).then(() => undefined);
}
