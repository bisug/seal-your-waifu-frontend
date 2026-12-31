// @ts-nocheck
import { html, raw } from "../../../shared/lib/dom.ts";
import {
  FALLBACK_IMAGE,
  formatNumber,
  getCharacterImageUrl,
  isSoldOut,
} from "../../../shared/lib/utils.ts";
import {
  formatDex,
  pokemonName,
  pokemonSprite,
  typeBadges,
} from "../../pokemon/model/pokemon-meta.ts";

export function bindImageFallbacks(root) {
  const onError = (event) => {
    const image = event.target;
    if (image?.tagName !== "IMG" || image.dataset.fallbackApplied) return;
    image.dataset.fallbackApplied = "1";
    image.src = FALLBACK_IMAGE;
  };
  root.addEventListener("error", onError, true);
  return () => root.removeEventListener("error", onError, true);
}

function characterCard(character, index = 0) {
  const id = String(character.id ?? "");
  const src = getCharacterImageUrl(character) || FALLBACK_IMAGE;
  const soldOut = isSoldOut(character);
  const count = Number(character.count ?? 0);
  const price = Number(character.price ?? 0);
  const feature = index % 5 === 0;
  const badge = soldOut
    ? html`<span class="card-chip card-chip--danger">Depleted</span>`
    : character.owned && count > 1
      ? html`<span class="card-chip">×${count}</span>`
      : price > 0 && !character.owned
        ? html`<span class="card-price">${formatNumber(price)} Coins</span>`
        : "";

  return html`
    <button
      type="button"
      class="char-card ${feature ? "char-card--feature" : ""} ${soldOut ? "char-card--sold" : ""}"
      data-char-id="${id}"
    >
      <span class="char-frame">
        <img
          src="${src}"
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
        />
      </span>
      <span class="card-info">
        <span class="card-name">${character.name ?? "Unknown"}</span>
        <span class="card-meta">
          <span class="char-id">${id ? `#${id}` : ""}</span>
          <span class="card-badges">
            ${
              character.owned
                ? html`<span class="card-owned" role="img" aria-label="Owned"
                    ><svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M5 12l5 5L20 7" /></svg
                  ></span>`
                : ""
            }
            ${raw(badge)}
          </span>
        </span>
      </span>
    </button>
  `;
}

export function characterGrid(items) {
  return html`<div class="card-grid">
    ${raw(items.map((item, index) => characterCard(item, index)).join(""))}
  </div>`;
}

function pokemonCard(pokemon) {
  const dex = Number(pokemon.dex ?? 0);
  const src = pokemonSprite(pokemon);
  const name = pokemonName(pokemon);
  const owned = Boolean(pokemon.owned);
  const active = Boolean(pokemon.is_active);
  const level = Number(pokemon.level ?? 0);
  const xpNeeded = Math.max(1, Number(pokemon.xp_needed || level * 100 || 100));
  const xpPercent = Math.max(
    0,
    Math.min(100, Math.round((Number(pokemon.xp || 0) / xpNeeded) * 100)),
  );
  const label = [
    name,
    `#${formatDex(dex)}`,
    owned
      ? active
        ? "active partner"
        : `owned, level ${level}`
      : "not caught",
  ].join(", ");
  return html`
    <button
      type="button"
      class="poke-card ${owned ? "poke-card--owned" : ""} ${active ? "poke-card--active" : ""}"
      data-dex="${dex}"
      aria-label="${label}"
    >
      <span class="poke-card-media">
        <img
          src="${src}"
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
        />
        <span class="poke-dex font-mono">#${formatDex(dex)}</span>
        ${
          active
            ? html`<span class="poke-flag poke-flag--active">Partner</span>`
            : owned
              ? html`<span class="poke-flag poke-flag--owned" aria-hidden="true"
                  >✓</span
                >`
              : ""
        }
      </span>
      <span class="poke-card-body">
        <span class="poke-name">${name}</span>
        <span class="poke-types">${typeBadges(pokemon.types)}</span>
        ${
          level > 0
            ? html`
                <span class="poke-level">
                  <span>Lv.${level}${owned ? html` · ${xpPercent}%` : ""}</span>
                  ${owned ? html`<span class="poke-xp" aria-hidden="true"><span style="inline-size:${xpPercent}%"></span></span>` : ""}
                </span>
              `
            : ""
        }
      </span>
    </button>
  `;
}

export function pokemonGrid(items) {
  return html`<div class="poke-grid">
    ${raw(items.map((item) => pokemonCard(item)).join(""))}
  </div>`;
}

export function loadingGrid(count = 12, pokemon = false) {
  const skeleton = (index) => {
    if (pokemon)
      return `<article class="skeleton-card skeleton-card--square"><span class="skeleton-media"></span><span class="skeleton-line skeleton-line--short"></span></article>`;
    if (index % 5 === 0)
      return `<article class="skeleton-card skeleton-card--feature"><span class="skeleton-media"></span><span class="skeleton-copy"><span class="skeleton-line"></span><span class="skeleton-line skeleton-line--short"></span></span></article>`;
    return `<article class="skeleton-card"><span class="skeleton-media"></span><span class="skeleton-line"></span><span class="skeleton-line skeleton-line--short"></span></article>`;
  };
  return html`
    <div class="loading-region">
      <p class="loading-note" role="status">Loading…</p>
      <div
        class="${pokemon ? "poke-grid" : "card-grid"} skeleton-grid"
        aria-busy="true"
        inert
        aria-hidden="true"
      >
        ${raw(Array.from({ length: count }, (_, index) => skeleton(index)).join(""))}
      </div>
    </div>
  `;
}

export function emptyState(title, message) {
  return html`
    <div class="empty-state">
      <h2 class="empty-title">${title}</h2>
      <p class="empty-message">${message}</p>
    </div>
  `;
}

export function errorState(message, actionLabel = "Try again") {
  return html`
    <div class="empty-state">
      <h2 class="empty-title">Something went wrong</h2>
      <p class="empty-message">${message}</p>
      <button type="button" class="button" data-action="retry">
        ${actionLabel}
      </button>
    </div>
  `;
}
