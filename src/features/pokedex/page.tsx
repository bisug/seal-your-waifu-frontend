import { useReducer, useRef, useState } from "react";
import { getCurrentUser } from "../../shared/auth/session.ts";
import { usePagedGrid } from "../../shared/api/use-paged-grid.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import {
  EmptyState,
  ErrorState,
  LoadingGrid,
  PokemonGrid,
} from "../../entities/character/ui/cards.tsx";
import { ProgressBar } from "../../shared/ui/common.tsx";
import { openPokemonDetail } from "../../entities/pokemon/ui/pokemon-detail.tsx";
import { findPokemonSuggestions } from "../../entities/pokemon/model/fuzzy-pokemon.ts";
import {
  POKEMON_TYPES,
  typeLabel,
} from "../../entities/pokemon/model/pokemon-meta.tsx";
import { formatNumber } from "../../shared/lib/utils.ts";

export function PokedexPage() {
  const { state, grid, sentinelRef } = usePagedGrid("/shop/pokemon", {
    limit: 30,
  });
  const [selectedType, setSelectedType] = useState("");
  const catalogTotalRef = useRef(0);
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  const user = getCurrentUser();
  const ownedMap = new Map<number, any>(
    (user?.pokemon ?? []).map((p: any) => [Number(p.dex), p]),
  );
  const activeDex = Number(user?.current_pokemon?.dex ?? NaN);
  const ownedCount = ownedMap.size;
  const searching = Boolean(state.search.trim());
  const filtered = Boolean(selectedType) || searching;

  if (!filtered && state.total)
    catalogTotalRef.current = Math.max(catalogTotalRef.current, state.total);
  const total = Math.max(
    catalogTotalRef.current,
    state.total && !filtered ? state.total : 0,
    ownedCount,
    1,
  );
  const percent = Math.min(100, Math.round((ownedCount / total) * 100));

  const items = (state.items as any[]).map((item) => {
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
      ? "Loading Pokemon..."
      : filtered
        ? `${resultLabel}${selectedType ? ` Â· ${typeLabel(selectedType)}` : ""}`
        : `${resultLabel} in the Pokedex`;

  function setType(nextType: string) {
    if (nextType === selectedType) return;
    setSelectedType(nextType);
    tgSelection();
    grid.setParams({ type: nextType });
  }

  function resetFilters() {
    tgSelection();
    setSelectedType("");
    grid.setSearch("");
    grid.setParams({ type: "" });
  }

  function onOpen(dex: number) {
    if (!Number.isFinite(dex) || dex <= 0) return;
    tgSelection();
    void openPokemonDetail(dex, { onChanged: () => rerender() });
  }

  return (
    <section className="page-shell">
      <header className="page-header">
        <div>
          <p className="page-kicker">Species index</p>
          <h1 className="page-title">Pokedex</h1>
          <p className="page-description">
            Browse every species and track what you have caught.
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          data-action="refresh"
          aria-label="Refresh Pokedex"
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

      <div className="poke-overview">
        <div className="poke-overview-main">
          <span className="home-tile-label">Collection progress</span>
          <p className="poke-overview-value font-mono">
            {formatNumber(ownedCount)} <span>/ {formatNumber(total)}</span>
          </p>
        </div>
        <div className="poke-overview-stats">
          <span>
            <strong className="font-mono">{percent}%</strong> caught
          </span>
          <span>
            <strong className="font-mono">
              {formatNumber(POKEMON_TYPES.length)}
            </strong>{" "}
            types
          </span>
        </div>
        <ProgressBar
          current={ownedCount}
          total={total}
          label={`${percent}% complete`}
          showValue={false}
        />
      </div>

      <div className="poke-toolbar">
        <div className="poke-search">
          <label className="visually-hidden" htmlFor="pokedex-search">
            Search Pokemon
          </label>
          <input
            id="pokedex-search"
            type="search"
            placeholder="Search by name or #number..."
            value={state.search}
            data-field="search"
            autoComplete="off"
            onChange={(e) => grid.setSearch(e.target.value)}
          />
          <button
            type="button"
            className="button button--ghost poke-search-clear"
            data-action="clear-search"
            hidden={!state.search}
            onClick={() => {
              tgSelection();
              grid.setSearch("");
            }}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="type-filter" role="group" aria-label="Filter by type">
        <button
          type="button"
          className={`chip ${selectedType === "" ? "chip--active" : ""}`}
          data-type-filter=""
          aria-pressed={selectedType === "" ? "true" : "false"}
          onClick={() => setType("")}
        >
          All
        </button>
        {POKEMON_TYPES.map((type) => (
          <button
            type="button"
            key={type}
            className={`chip ${selectedType === type ? "chip--active" : ""}`}
            data-type-filter={type}
            aria-pressed={selectedType === type ? "true" : "false"}
            onClick={() => setType(type)}
          >
            {typeLabel(type)}
          </button>
        ))}
      </div>

      <div className="poke-status-row">
        <p className="poke-result-meta" role="status">
          {statusText}
        </p>
        {filtered ? (
          <button
            type="button"
            className="text-button"
            data-action="reset-filters"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        ) : null}
      </div>

      {state.error && !items.length ? (
        <ErrorState message={state.error} onRetry={() => grid.refresh()} />
      ) : null}
      {!state.error && state.loading && !items.length ? (
        <LoadingGrid count={12} pokemon />
      ) : null}

      {!state.error && !state.loading && !items.length ? (
        <>
          {suggestions.length ? (
            <div className="poke-suggestions">
              <p className="poke-note">Did you mean:</p>
              <div className="chip-row">
                {suggestions.map(({ name }: any) => (
                  <button
                    type="button"
                    className="chip"
                    data-suggestion={name}
                    key={name}
                    onClick={() => {
                      tgSelection();
                      grid.setSearch(name);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <EmptyState
            title={suggestions.length ? "No exact match" : "Pokemon not found"}
            message={
              suggestions.length
                ? "Pick a suggestion or try another spelling."
                : "Try another name, number, or reset the filters."
            }
          />
          {filtered ? (
            <div className="poke-empty-actions">
              <button
                type="button"
                className="button button--ghost"
                data-action="reset-filters"
                onClick={resetFilters}
              >
                Reset filters
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      <PokemonGrid items={items} onOpen={onOpen} />
      {state.loading && items.length ? (
        <p className="loading-note poke-more" role="status">
          Loading more Pokemon...
        </p>
      ) : null}
      <div
        data-sentinel
        className="scroll-sentinel"
        aria-hidden="true"
        ref={sentinelRef as any}
      ></div>
    </section>
  );
}
