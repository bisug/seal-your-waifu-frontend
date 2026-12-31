// @ts-nocheck
import { html, raw, render } from "../../shared/lib/dom.ts";
import { createPagedGrid } from "../../shared/api/paged.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import {
  bindImageFallbacks,
  characterGrid,
  emptyState,
  errorState,
  loadingGrid,
} from "../../entities/character/ui/cards.ts";
import { showCharacterPreview } from "../../entities/character/ui/character-preview.ts";

const SORTS = [
  ["numeric_asc", "ID ascending"],
  ["numeric_desc", "ID descending"],
  ["alphabet_asc", "A–Z"],
  ["alphabet_desc", "Z–A"],
];

export function mountGallery(root) {
  const grid = createPagedGrid("/gallery", { limit: 42 });
  const cleanups = [];
  let sort = "numeric_asc";
  let disposed = false;

  function applySort(value) {
    sort = value;
    const [sortBy, order] = value.split("_");
    grid.setParams({ sort: sortBy, order });
  }

  function draw(state) {
    if (disposed) return;
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cleanups.push(bindImageFallbacks(root));

    render(
      root,
      html`
        <section class="page-shell">
          <header class="page-header">
            <div>
              <h1 class="page-title">Character catalog</h1>
              <p class="page-description">Browse every available character</p>
            </div>
            <button
              type="button"
              class="icon-button"
              data-action="refresh"
              aria-label="Refresh gallery"
            >
              <svg aria-hidden="true"><use href="#i-refresh"></use></svg>
            </button>
          </header>
          <div class="filter-panel">
            <label class="search-field">
              <span class="visually-hidden">Search characters</span>
              <input
                type="search"
                placeholder="Search characters..."
                value="${state.search}"
                data-field="search"
              />
            </label>
            <div class="filter-row">
              <label>
                <span class="visually-hidden">Sort order</span>
                <select data-field="sort">
                  ${raw(SORTS.map(([value, label]) => html`<option value="${value}" ${sort === value ? "selected" : ""}>${label}</option>`).join(""))}
                </select>
              </label>
            </div>
          </div>
          ${state.error && !state.items.length ? raw(errorState(state.error)) : ""}
          ${!state.error && state.loading && !state.items.length ? raw(loadingGrid(12)) : ""}
          ${!state.error && !state.loading && !state.items.length ? raw(emptyState("No characters found", "Try a different search.")) : ""}
          ${raw(characterGrid(state.items))}
          <div data-sentinel class="scroll-sentinel" aria-hidden="true"></div>
          ${state.loading && state.items.length ? html`<p class="loading-note">Loading more…</p>` : ""}
        </section>
      `,
    );
    grid.observe(root.querySelector("[data-sentinel]"));
  }

  const off = grid.subscribe(draw);
  const onInput = (event) => {
    if (event.target.matches('[data-field="search"]'))
      grid.setSearch(event.target.value);
  };
  const onChange = (event) => {
    if (event.target.matches('[data-field="sort"]')) {
      tgSelection();
      applySort(event.target.value);
    }
  };
  const onClick = (event) => {
    if (event.target.closest('[data-action="refresh"]')) {
      tgSelection();
      grid.refresh();
      return;
    }
    const card = event.target.closest("[data-char-id]");
    if (!card) return;
    const character = grid
      .getState()
      .items.find((c) => String(c.id) === card.dataset.charId);
    if (character) void showCharacterPreview(character);
  };

  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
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
      root.removeEventListener("change", onChange);
      root.removeEventListener("click", onClick);
    },
  };
}
