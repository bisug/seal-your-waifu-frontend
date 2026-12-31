// @ts-nocheck
import { getCurrentUser } from "../../shared/auth/session.ts";
import { createPagedGrid } from "../../shared/api/paged.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import {
  bindImageFallbacks,
  emptyState,
  errorState,
  loadingGrid,
  pokemonGrid,
} from "../../entities/character/ui/cards.ts";
import { progressBar } from "../../shared/ui/common.ts";
import { openPokemonDetail } from "../../entities/pokemon/ui/pokemon-detail.ts";
import { findPokemonSuggestions } from "../../entities/pokemon/model/fuzzy-pokemon.ts";
import {
  POKEMON_TYPES,
  typeLabel,
} from "../../entities/pokemon/model/pokemon-meta.ts";
import { formatNumber } from "../../shared/lib/utils.ts";

export function mountPokedex(root) {
  const grid = createPagedGrid("/shop/pokemon", { limit: 30 });
  const cleanups = [];
  let disposed = false;
  let selectedType = "";
  let catalogTotal = 0;

  function draw(state) {
    if (disposed) return;
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cleanups.push(bindImageFallbacks(root));

    const user = getCurrentUser();
    const ownedMap = new Map(
      (user?.pokemon ?? []).map((p) => [Number(p.dex), p]),
    );
    const activeDex = Number(user?.current_pokemon?.dex ?? NaN);
    const ownedCount = ownedMap.size;
    const searching = Boolean(state.search.trim());
    const filtered = Boolean(selectedType) || searching;

    if (!filtered && state.total)
      catalogTotal = Math.max(catalogTotal, state.total);
    const total = Math.max(
      catalogTotal,
      state.total && !filtered ? state.total : 0,
      ownedCount,
      1,
    );
    const percent = Math.min(100, Math.round((ownedCount / total) * 100));

    const items = state.items.map((item) => {
      const owned = ownedMap.get(Number(item.dex));
      if (!owned) return item;
      return {
        ...item,
        owned: true,
        level: owned.level,
        xp: owned.xp,
        xp_needed: owned.xp_needed,
        is_active: activeDex === Number(item.dex),
      };
    });

    const suggestions =
      searching && !items.length && !state.loading && !state.error
        ? findPokemonSuggestions(state.search, 4)
        : [];
    const resultCount = state.total || items.length;
    const resultLabel = `${formatNumber(resultCount)} ${resultCount === 1 ? "result" : "results"}`;
    const statusText =
      state.loading && !items.length
        ? "Loading Pokemon…"
        : filtered
          ? `${resultLabel}${selectedType ? ` · ${typeLabel(selectedType)}` : ""}`
          : `${resultLabel} in the Pokédex`;

    const typeButtons = [
      html`<button
        type="button"
        class="chip ${selectedType === "" ? "chip--active" : ""}"
        data-type-filter=""
        aria-pressed="${selectedType === "" ? "true" : "false"}"
      >
        All
      </button>`,
      ...POKEMON_TYPES.map(
        (type) => html`
          <button
            type="button"
            class="chip ${selectedType === type ? "chip--active" : ""}"
            data-type-filter="${type}"
            aria-pressed="${selectedType === type ? "true" : "false"}"
          >
            ${typeLabel(type)}
          </button>
        `,
      ),
    ];

    render(
      root,
      html`
        <section class="page-shell">
          <header class="page-header">
            <div>
              <h1 class="page-title">Pokédex</h1>
              <p class="page-description">
                Browse every species and track your collection.
              </p>
            </div>
            <button
              type="button"
              class="icon-button"
              data-action="refresh"
              aria-label="Refresh Pokédex"
            >
              ↻
            </button>
          </header>

          <div class="poke-overview">
            <div class="poke-overview-main">
              <span class="home-tile-label">Collection progress</span>
              <p class="poke-overview-value font-mono">
                ${formatNumber(ownedCount)}
                <span>/ ${formatNumber(total)}</span>
              </p>
            </div>
            <div class="poke-overview-stats">
              <span><strong class="font-mono">${percent}%</strong> caught</span>
              <span
                ><strong class="font-mono"
                  >${formatNumber(POKEMON_TYPES.length)}</strong
                >
                types</span
              >
            </div>
            ${raw(progressBar(ownedCount, total, { label: `${percent}% complete`, showValue: false }))}
          </div>

          <div class="poke-toolbar">
            <div class="poke-search">
              <label class="visually-hidden" for="pokedex-search"
                >Search Pokemon</label
              >
              <input
                id="pokedex-search"
                type="search"
                placeholder="Search by name or #number…"
                value="${state.search}"
                data-field="search"
                autocomplete="off"
              />
              <button
                type="button"
                class="button button--ghost poke-search-clear"
                data-action="clear-search"
                ${state.search ? "" : "hidden"}
              >
                Clear
              </button>
            </div>
          </div>

          <div class="type-filter" role="group" aria-label="Filter by type">
            ${raw(typeButtons.join(""))}
          </div>

          <div class="poke-status-row">
            <p class="poke-result-meta" role="status">${statusText}</p>
            ${filtered ? html`<button type="button" class="text-button" data-action="reset-filters">Reset filters</button>` : ""}
          </div>

          ${state.error && !items.length ? raw(errorState(state.error)) : ""}
          ${!state.error && state.loading && !items.length ? raw(loadingGrid(12, true)) : ""}
          ${
            !state.error && !state.loading && !items.length
              ? raw(html`
                  ${
                    suggestions.length
                      ? html`
                          <div class="poke-suggestions">
                            <p class="poke-note">Did you mean:</p>
                            <div class="chip-row">
                              ${raw(suggestions.map(({ name }) => html`<button type="button" class="chip" data-suggestion="${name}">${name}</button>`).join(""))}
                            </div>
                          </div>
                        `
                      : ""
                  }
                  ${raw(
                    emptyState(
                      suggestions.length
                        ? "No exact match"
                        : "Pokemon not found",
                      suggestions.length
                        ? "Pick a suggestion or try another spelling."
                        : "Try another name, number, or reset the filters.",
                    ),
                  )}
                  ${filtered ? raw(html`<div class="poke-empty-actions"><button type="button" class="button button--ghost" data-action="reset-filters">Reset filters</button></div>`) : ""}
                `)
              : ""
          }
          ${raw(pokemonGrid(items))}
          ${state.loading && items.length ? raw(html`<p class="loading-note poke-more" role="status">Loading more Pokemon…</p>`) : ""}
          <div data-sentinel class="scroll-sentinel" aria-hidden="true"></div>
        </section>
      `,
    );
    grid.observe(root.querySelector("[data-sentinel]"));
  }

  const off = grid.subscribe(draw);

  const onInput = (event) => {
    if (!event.target.matches('[data-field="search"]')) return;
    grid.setSearch(event.target.value);
    const clear = root.querySelector('[data-action="clear-search"]');
    if (clear) clear.hidden = !event.target.value;
  };

  const onClick = (event) => {
    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      const action = actionButton.dataset.action;
      if (action === "refresh" || action === "retry") {
        tgSelection();
        grid.refresh();
        return;
      }
      if (action === "clear-search") {
        tgSelection();
        const input = root.querySelector('[data-field="search"]');
        grid.setSearch("");
        if (input) {
          input.value = "";
          input.focus();
        }
        return;
      }
      if (action === "reset-filters") {
        tgSelection();
        selectedType = "";
        grid.setSearch("");
        grid.setParams({ type: "" });
        const input = root.querySelector('[data-field="search"]');
        if (input) input.value = "";
        return;
      }
    }

    const typeButton = event.target.closest("[data-type-filter]");
    if (typeButton) {
      const nextType = typeButton.dataset.typeFilter || "";
      if (nextType === selectedType) return;
      selectedType = nextType;
      tgSelection();
      grid.setParams({ type: selectedType });
      return;
    }

    const suggestion = event.target.closest("[data-suggestion]");
    if (suggestion) {
      tgSelection();
      grid.setSearch(suggestion.dataset.suggestion);
      const input = root.querySelector('[data-field="search"]');
      if (input) input.value = suggestion.dataset.suggestion;
      return;
    }

    const card = event.target.closest("[data-dex]");
    if (!card) return;
    const dex = Number(card.dataset.dex);
    if (!Number.isFinite(dex) || dex <= 0) return;
    tgSelection();
    void openPokemonDetail(dex, { onChanged: () => draw(grid.getState()) });
  };

  root.addEventListener("input", onInput);
  root.addEventListener("click", onClick);
  draw(grid.getState());
  void grid.loadMore();

  return {
    unmount() {
      disposed = true;
      off();
      grid.destroy();
      cleanups.forEach((fn) => fn());
      root.removeEventListener("input", onInput);
      root.removeEventListener("click", onClick);
    },
  };
}
