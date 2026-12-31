import { useReducer, useState } from "react";
import { getCurrentUser } from "../../shared/auth/session.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import { EmptyState, PokemonGrid } from "../../entities/character/ui/cards.tsx";
import { ProgressBar, SectionHeader } from "../../shared/ui/common.tsx";
import { openPokemonDetail } from "../../entities/pokemon/ui/pokemon-detail.tsx";
import {
  POKEMON_TYPES,
  formatDex,
  pokemonSprite,
  typeBadges,
  typeLabel,
} from "../../entities/pokemon/model/pokemon-meta.tsx";
import { Button, Select, TextInput } from "../../shared/ui/primitives.tsx";

export function MyPokemonPage({ context }: { context?: any }) {
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [sort, setSort] = useState("dex");
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  const user = getCurrentUser();
  const owned = user?.pokemon ?? [];
  const active = user?.current_pokemon ?? null;

  if (!owned.length) {
    return (
      <section className="page-shell page-shell--narrow">
        <SectionHeader title="My Pokemon" description="Your caught partners" />
        <EmptyState
          title="No Pokemon yet"
          message="Catch a wild Pokemon in a group chat. Guess its name before anyone else to claim it."
        />
        <div className="poke-empty-actions">
          <Button
            data-nav="pokedex"
            onClick={() => context?.navigate?.("pokedex")}
          >
            Browse Pokedex
          </Button>
        </div>
      </section>
    );
  }

  let activeType = selectedType;
  const availableTypes = POKEMON_TYPES.filter((type) =>
    owned.some((pokemon: any) =>
      (pokemon.types ?? []).some(
        (item: any) => String(item).toLowerCase() === type,
      ),
    ),
  );
  if (
    activeType &&
    (availableTypes.length <= 1 || !availableTypes.includes(activeType as any))
  )
    activeType = "";

  const activeDex = active ? Number(active.dex) : NaN;
  const activeLevel = Number(active?.level || 1);
  const activeXp = Number(active?.xp || 0);
  const activeXpNeeded = Math.max(
    1,
    Number(active?.xp_needed || activeLevel * 100),
  );

  const query = search.trim().toLowerCase();
  const filtered = owned.filter((pokemon: any) => {
    const matchesType =
      !activeType ||
      (pokemon.types ?? []).some(
        (type: any) => String(type).toLowerCase() === activeType,
      );
    if (!matchesType) return false;
    if (!query) return true;
    return (
      String(pokemon.name ?? "")
        .toLowerCase()
        .includes(query) ||
      String(pokemon.dex).includes(query) ||
      (pokemon.types ?? []).some((type: any) =>
        String(type).toLowerCase().includes(query),
      )
    );
  });
  const items = filtered
    .sort((a: any, b: any) => {
      if (sort === "level")
        return (
          Number(b.level || 0) - Number(a.level || 0) ||
          Number(a.dex) - Number(b.dex)
        );
      if (sort === "name")
        return String(a.name ?? "").localeCompare(String(b.name ?? ""));
      return Number(a.dex) - Number(b.dex);
    })
    .map((pokemon: any) => ({
      ...pokemon,
      owned: true,
      is_active: activeDex === Number(pokemon.dex),
    }));

  const distinctTypes = new Set(
    owned.flatMap((pokemon: any) =>
      (pokemon.types ?? []).map((t: any) => String(t).toLowerCase()),
    ),
  ).size;
  const bestLevel = owned.reduce(
    (best: number, pokemon: any) => Math.max(best, Number(pokemon.level || 1)),
    1,
  );
  const hasFilters = Boolean(search.trim() || activeType);

  function openDetail(dex: number) {
    const value = Number(dex);
    if (!Number.isFinite(value) || value <= 0) return;
    tgSelection();
    void openPokemonDetail(value, { onChanged: () => rerender() });
  }

  function resetFilters() {
    setSearch("");
    setSelectedType("");
  }

  return (
    <section className="page-shell">
      <SectionHeader title="My Pokemon" description="Your caught partners" />

      <div className="hub-strip">
        <span>
          Caught <strong className="font-mono">{owned.length}</strong>
        </span>
        <span>
          Types <strong className="font-mono">{distinctTypes}</strong>
        </span>
        <span>
          Best <strong className="font-mono">Lv.{bestLevel}</strong>
        </span>
      </div>

      {active ? (
        <section className="partner-hero" aria-label="Active partner">
          <div className="partner-art">
            <img
              src={pokemonSprite(active)}
              alt={active.name ?? "Active Pokemon"}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="partner-body">
            <p className="home-tile-label">Active partner</p>
            <h2 className="partner-name">{active.name ?? "Pokemon"}</h2>
            <p className="text-meta">
              #{formatDex(active.dex)}
              {active.types?.length
                ? ` Â· ${active.types.map(typeLabel).join(" / ")}`
                : ""}
            </p>
            <div className="poke-types">{typeBadges(active.types)}</div>
            <ProgressBar
              current={activeXp}
              total={activeXpNeeded}
              label={`Level ${activeLevel}`}
            />
            <p className="partner-hint">
              Fights in /battle and earns XP from guess games.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="button"
                data-partner-detail={active.dex}
                onClick={() => openDetail(Number(active.dex))}
              >
                View details
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <div className="poke-controls">
        <div className="poke-search">
          <label className="visually-hidden" htmlFor="mypokemon-search">
            Search owned Pokemon
          </label>
          <TextInput
            id="mypokemon-search"
            type="search"
            placeholder="Search owned Pokemon..."
            value={search}
            data-field="search"
            autoComplete="off"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="poke-sort">
          <span>Sort</span>
          <Select
            data-field="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="dex">Dex number</option>
            <option value="level">Highest level</option>
            <option value="name">Name</option>
          </Select>
        </label>
      </div>

      {availableTypes.length > 1 ? (
        <div className="type-filter" role="group" aria-label="Filter by type">
          <button
            type="button"
            className={`chip ${activeType === "" ? "chip--active" : ""}`}
            data-type-filter=""
            aria-pressed={activeType === "" ? "true" : "false"}
            onClick={() => {
              if (activeType === "") return;
              setSelectedType("");
              tgSelection();
            }}
          >
            All
          </button>
          {availableTypes.map((type) => (
            <button
              type="button"
              key={type}
              className={`chip ${activeType === type ? "chip--active" : ""}`}
              data-type-filter={type}
              aria-pressed={activeType === type ? "true" : "false"}
              onClick={() => {
                if (activeType === type) return;
                setSelectedType(type);
                tgSelection();
              }}
            >
              {typeLabel(type)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="poke-status-row">
        <p className="poke-result-meta" role="status" data-count>
          Showing {items.length} of {owned.length}
        </p>
        {hasFilters ? (
          <button
            type="button"
            className="text-button"
            data-action="reset-filters"
            onClick={() => {
              tgSelection();
              resetFilters();
            }}
          >
            Reset filters
          </button>
        ) : null}
      </div>

      {items.length ? (
        <PokemonGrid items={items} onOpen={openDetail} />
      ) : (
        <>
          <EmptyState
            title="No matches"
            message="Try another name, type, or reset the filters."
          />
          <div className="poke-empty-actions">
            <button
              type="button"
              className="button button--ghost"
              data-action="reset-filters"
              onClick={() => {
                tgSelection();
                resetFilters();
              }}
            >
              Reset filters
            </button>
          </div>
        </>
      )}
    </section>
  );
}
