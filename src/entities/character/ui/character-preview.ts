// @ts-nocheck
import {
  FALLBACK_IMAGE,
  formatNumber,
  getCharacterImageUrl,
  getStockRemaining,
  isSoldOut,
} from "../../../shared/lib/utils.ts";

const previewDialog = () =>
  globalThis.document?.getElementById?.("character-preview");

// Shared native-dialog preview. Resolves true when the action button is used.
export function showCharacterPreview(character = {}, options = {}) {
  const dialog = previewDialog();
  if (!dialog) return Promise.resolve(false);

  const name = character.name ?? "Unknown character";
  const id = String(character.id ?? "");
  const price = Number(character.price ?? 0);
  const remaining = getStockRemaining(character);
  const soldOut = isSoldOut(character);
  const count = Number(character.count ?? 0);
  const canAct = Boolean(options.actionLabel) && !character.owned && !soldOut;

  const image = dialog.querySelector("[data-preview-image]");
  if (image) {
    image.dataset.fallbackApplied = "";
    image.alt = name;
    image.onerror = () => {
      if (image.dataset.fallbackApplied) return;
      image.dataset.fallbackApplied = "1";
      image.src = FALLBACK_IMAGE;
    };
    image.src = getCharacterImageUrl(character) || FALLBACK_IMAGE;
  }

  const kicker = dialog.querySelector("[data-preview-id]");
  if (kicker) {
    kicker.textContent = id ? `#${id}` : "";
    kicker.hidden = !id;
  }

  const title = dialog.querySelector("[data-preview-name]");
  if (title) title.textContent = name;

  const stock = dialog.querySelector("[data-preview-stock]");
  if (stock) {
    const status = character.owned
      ? `Owned${count > 1 ? ` ×${count}` : ""}`
      : soldOut
        ? "Depleted"
        : remaining !== null
          ? `${formatNumber(remaining)} left`
          : "";
    stock.textContent = status;
    stock.hidden = !status;
  }

  const priceEl = dialog.querySelector("[data-preview-price]");
  if (priceEl) {
    priceEl.textContent = price > 0 ? `${formatNumber(price)} Coins` : "";
    priceEl.hidden = price <= 0;
  }

  const action = dialog.querySelector("[data-preview-action]");
  if (action) {
    action.textContent = options.actionLabel ?? "Buy";
    action.hidden = !canAct;
  }

  const cancel = dialog.querySelector("[data-preview-cancel]");
  if (cancel) cancel.textContent = options.cancelLabel ?? "Close";

  return new Promise((resolve) => {
    dialog.returnValue = "";
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "action"),
      { once: true },
    );
    dialog.showModal();
    cancel?.focus?.();
  });
}
