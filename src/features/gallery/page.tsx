import { useState } from "react";
import { usePagedGrid } from "../../shared/api/use-paged-grid.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import {
  CharacterGrid,
  EmptyState,
  ErrorState,
  LoadingGrid,
} from "../../entities/character/ui/cards.tsx";
import { showCharacterPreview } from "../../entities/character/ui/character-preview.tsx";

const SORTS = [
  ["numeric_asc", "ID ascending"],
  ["numeric_desc", "ID descending"],
  ["alphabet_asc", "Aâ€“Z"],
  ["alphabet_desc", "Zâ€“A"],
] as const;

export function GalleryPage() {
  const { state, grid, sentinelRef } = usePagedGrid("/gallery", { limit: 42 });
  const [sort, setSort] = useState("numeric_asc");

  function applySort(value: string) {
    setSort(value);
    const [sortBy, order] = value.split("_");
    grid.setParams({ sort: sortBy, order });
  }

  function onOpen(id: string) {
    const character = grid
      .getState()
      .items.find((c: any) => String(c.id) === id);
    if (character) void showCharacterPreview(character);
  }

  return (
    <section className="page-shell">
      <header className="page-header">
        <div>
          <h1 className="page-title">Character catalog</h1>
          <p className="page-description">Browse every available character</p>
        </div>
        <button
          type="button"
          className="icon-button"
          data-action="refresh"
          aria-label="Refresh gallery"
          onClick={() => {
            tgSelection();
            grid.refresh();
          }}
        >
          <svg aria-hidden="true">
            <use href="#i-refresh"></use>
          </svg>
        </button>
      </header>
      <div className="filter-panel">
        <label className="search-field">
          <span className="visually-hidden">Search characters</span>
          <input
            type="search"
            placeholder="Search characters..."
            value={state.search}
            data-field="search"
            onChange={(e) => grid.setSearch(e.target.value)}
          />
        </label>
        <div className="filter-row">
          <label>
            <span className="visually-hidden">Sort order</span>
            <select
              data-field="sort"
              value={sort}
              onChange={(e) => {
                tgSelection();
                applySort(e.target.value);
              }}
            >
              {SORTS.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {state.error && !state.items.length ? (
        <ErrorState message={state.error} onRetry={() => grid.refresh()} />
      ) : null}
      {!state.error && state.loading && !state.items.length ? (
        <LoadingGrid count={12} />
      ) : null}
      {!state.error && !state.loading && !state.items.length ? (
        <EmptyState
          title="No characters found"
          message="Try a different search."
        />
      ) : null}
      <CharacterGrid items={state.items} onOpen={onOpen} />
      <div
        data-sentinel
        className="scroll-sentinel"
        aria-hidden="true"
        ref={sentinelRef as any}
      ></div>
      {state.loading && state.items.length ? (
        <p className="loading-note">Loading moreâ€¦</p>
      ) : null}
    </section>
  );
}
