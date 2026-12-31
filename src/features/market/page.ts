// @ts-nocheck
import { apiFetch, invalidateQueries } from "../../shared/api/client.ts";
import { refreshUser } from "../../shared/auth/session.ts";
import { load } from "../../shared/api/cache.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { showToast } from "../../shared/ui/feedback.ts";
import { showCharacterPreview } from "../../entities/character/ui/character-preview.ts";
import {
  bindImageFallbacks,
  characterGrid,
  emptyState,
  errorState,
  loadingGrid,
} from "../../entities/character/ui/cards.ts";
import {
  formatNumber,
  getStockRemaining,
  isSoldOut,
} from "../../shared/lib/utils.ts";

function countdown(resetAt, now) {
  if (!resetAt) return "--:--";
  const time = new Date(resetAt).getTime();
  if (!Number.isFinite(time)) return "--:--";
  const diff = Math.max(0, time - now);
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  if (hours <= 0 && minutes <= 0 && seconds <= 10) return "RESETTING";
  if (hours <= 0) return `${minutes}m ${seconds}s`;
  return `${hours}h ${minutes}m`;
}

export function mountShop(root, { user }) {
  let hub = null;
  let characters = [];
  let loading = true;
  let error = null;
  let affordableOnly = false;
  let now = Date.now();
  let disposed = false;
  const cleanups = [];

  async function fetchData(force = false) {
    const [hubData, list] = await Promise.all([
      load("/shop/hub", () => apiFetch("/shop/hub"), { force, ttl: 60_000 }),
      load("/shop/characters", () => apiFetch("/shop/characters"), {
        force,
        ttl: 60_000,
      }),
    ]);
    hub = hubData;
    characters = Array.isArray(list) ? list : [];
  }

  function visibleItems() {
    const ownedIds = new Set((user?.characters ?? []).map((c) => String(c.id)));
    const coins = Number(hub?.balance ?? 0);
    const prepared = characters.map((char) => {
      const remaining = getStockRemaining(char);
      return {
        ...char,
        owned: Boolean(char.owned || ownedIds.has(String(char.id))),
        sold_out: isSoldOut(char),
        stock_remaining: remaining ?? char.stock_remaining,
      };
    });
    prepared.sort((a, b) => {
      const rank = (char) => {
        if (char.owned) return 3;
        if (isSoldOut(char)) return 4;
        return Number(char.price ?? 0) <= coins ? 1 : 2;
      };
      return rank(a) - rank(b) || Number(a.price ?? 0) - Number(b.price ?? 0);
    });
    return affordableOnly
      ? prepared.filter(
          (c) => !c.owned && !isSoldOut(c) && Number(c.price ?? 0) <= coins,
        )
      : prepared;
  }

  function draw() {
    if (disposed) return;
    const items = visibleItems();
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cleanups.push(bindImageFallbacks(root));

    if (loading && !characters.length) {
      render(
        root,
        html`<section class="page-shell">${raw(loadingGrid(12))}</section>`,
      );
      return;
    }
    if (error && !characters.length) {
      render(
        root,
        html`<section class="page-shell">
          <h1 class="page-title">Market</h1>
          ${raw(errorState(error))}
        </section>`,
      );
      return;
    }

    const available = items.filter((c) => !c.owned && !isSoldOut(c)).length;
    const affordable = items.filter(
      (c) => Number(c.price ?? 0) <= Number(hub?.balance ?? 0),
    ).length;

    render(
      root,
      html`
        <section class="page-shell">
          <header class="page-header">
            <div>
              <h1 class="page-title">Market</h1>
              <p class="page-description">
                Rotating characters. Resets in
                <span data-countdown>${countdown(hub?.reset_at, now)}</span>
              </p>
            </div>
            <button
              type="button"
              class="icon-button"
              data-action="refresh"
              aria-label="Refresh market"
            >
              <svg aria-hidden="true"><use href="#i-refresh"></use></svg>
            </button>
          </header>
          <div class="hub-strip">
            <span
              >Coins
              <strong class="font-mono"
                >${formatNumber(hub?.balance ?? 0)}</strong
              ></span
            >
            <span
              >Available <strong class="font-mono">${available}</strong></span
            >
            <span
              >Affordable <strong class="font-mono">${affordable}</strong></span
            >
          </div>
          <div class="filter-panel">
            <div class="filter-row">
              <label>
                <input
                  type="checkbox"
                  data-action="affordable"
                  ${affordableOnly ? "checked" : ""}
                />
                <span>Affordable only</span>
              </label>
            </div>
          </div>
          ${items.length ? raw(characterGrid(items)) : raw(emptyState("Nothing here", "No characters match this filter."))}
        </section>
      `,
    );
  }

  async function loadData(force = false) {
    loading = true;
    error = null;
    draw();
    try {
      await fetchData(force);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      loading = false;
      draw();
    }
  }

  async function buy(character) {
    try {
      await apiFetch(`/shop/buy/character/${character.id}`, { method: "POST" });
      invalidateQueries(["/shop", "/me"]);
      await Promise.allSettled([refreshUser(), loadData(true)]);
      showToast(`${character.name} added to your collection.`, "success");
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : "Purchase failed.",
        "error",
      );
    }
  }

  async function preview(character) {
    const purchasable = !character.owned && !isSoldOut(character);
    const confirmed = await showCharacterPreview(character, {
      actionLabel: purchasable ? "Confirm" : "",
      cancelLabel: purchasable ? "Cancel" : "Close",
    });
    if (confirmed) await buy(character);
  }

  const onClick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "refresh") {
      tgSelection();
      void loadData(true);
      return;
    }
    const card = event.target.closest("[data-char-id]");
    if (!card) return;
    const character = visibleItems().find(
      (c) => String(c.id) === card.dataset.charId,
    );
    if (!character) return;
    void preview(character);
  };
  const onChange = (event) => {
    if (event.target.matches('[data-action="affordable"]')) {
      affordableOnly = event.target.checked;
      tgSelection();
      draw();
    }
  };
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  const timer = globalThis.setInterval(() => {
    now = Date.now();
    const label = root.querySelector("[data-countdown]");
    if (label) label.textContent = countdown(hub?.reset_at, now);
  }, 1000);

  void loadData();

  return {
    unmount() {
      disposed = true;
      globalThis.clearInterval(timer);
      cleanups.forEach((fn) => fn());
      root.removeEventListener("click", onClick);
      root.removeEventListener("change", onChange);
    },
  };
}
