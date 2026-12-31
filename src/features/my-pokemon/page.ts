// @ts-nocheck
import { getCurrentUser } from "../../shared/auth/session.ts";
import { html, raw, render } from "../../shared/lib/dom.ts";
import { tgSelection } from "../../shared/telegram/mini-app.ts";
import {
  bindImageFallbacks,
  emptyState,
  pokemonGrid,
} from "../../entities/character/ui/cards.ts";
import { progressBar, sectionHeader } from "../../shared/ui/common.ts";
import { openPokemonDetail } from "../../entities/pokemon/ui/pokemon-detail.ts";
import {
  POKEMON_TYPES,
  formatDex,
  pokemonSprite,
  typeBadges,
  typeLabel,
} from "../../entities/pokemon/model/pokemon-meta.ts";

export function mountMyPokemon(root) {
  let search = "";
  let selectedType = "";
  let sort = "dex";
  let disposed = false;
  const cleanups = [];

  function filterAndSort(owned) {
    const query = search.trim().toLowerCase();
    const filtered = owned.filter((pokemon) => {
      const matchesType =
        !selectedType ||
        (pokemon.types ?? []).some(
          (type) => String(type).toLowerCase() === selectedType,
        );
      if (!matchesType) return false;
      if (!query) return true;
      return (
        String(pokemon.name ?? "")
          .toLowerCase()
          .includes(query) ||
        String(pokemon.dex).includes(query) ||
        (pokemon.types ?? []).some((type) =>
          String(type).toLowerCase().includes(query),
        )
      );
    });
    return filtered.sort((a, b) => {
      if (sort === "level") {
        return (
          Number(b.level || 0) - Number(a.level || 0) ||
          Number(a.dex) - Number(b.dex)
        );
      }
      if (sort === "name") {
        return String(a.name ?? "").localeCompare(String(b.name ?? ""));
      }
      return Number(a.dex) - Number(b.dex);
    });
  }

  function draw() {
    if (disposed) return;
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    cleanups.push(bindImageFallbacks(root));

    const user = getCurrentUser();
    const owned = user?.pokemon ?? [];
    const active = user?.current_pokemon ?? null;

    if (!owned.length) {
      render(
        root,
        html`
          <section class="page-shell page-shell--narrow">
            ${raw(sectionHeader("My Pokemon", "Your caught partners"))}
            ${raw(emptyState("No Pokemon yet", "Catch a wild Pokemon in a group chat. Guess its name before anyone else to claim it."))}
            <div class="poke-empty-actions">
              <button type="button" class="button" data-nav="pokedex">
                Browse Pokédex
              </button>
            </div>
          </section>
        `,
      );
      return;
    }

    const availableTypes = POKEMON_TYPES.filter((type) =>
      owned.some((pokemon) =>
        (pokemon.types ?? []).some(
          (item) => String(item).toLowerCase() === type,
        ),
      ),
    );
    if (
      selectedType &&
      (availableTypes.length <= 1 || !availableTypes.includes(selectedType))
    )
      selectedType = "";

    const activeDex = active ? Number(active.dex) : NaN;
    const activeLevel = Number(active?.level || 1);
    const activeXp = Number(active?.xp || 0);
    const activeXpNeeded = Math.max(
      1,
      Number(active?.xp_needed || activeLevel * 100),
    );
    const items = filterAndSort(owned).map((pokemon) => ({
      ...pokemon,
      owned: true,
      is_active: activeDex === Number(pokemon.dex),
    }));
    const distinctTypes = new Set(
      owned.flatMap((pokemon) =>
        (pokemon.types ?? []).map((t) => String(t).toLowerCase()),
      ),
    ).size;
    const bestLevel = owned.reduce(
      (best, pokemon) => Math.max(best, Number(pokemon.level || 1)),
      1,
    );
    const filtered = Boolean(search.trim() || selectedType);

    const typeFilters =
      availableTypes.length > 1
        ? html`
            <div class="type-filter" role="group" aria-label="Filter by type">
              ${raw(
                [
                  html`<button
                    type="button"
                    class="chip ${selectedType === "" ? "chip--active" : ""}"
                    data-type-filter=""
                    aria-pressed="${selectedType === "" ? "true" : "false"}"
                  >
                    All
                  </button>`,
                  ...availableTypes.map(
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
                ].join(""),
              )}
            </div>
          `
        : "";

    render(
      root,
      html`
        <section class="page-shell">
          ${raw(sectionHeader("My Pokemon", "Your caught partners"))}

          <div class="hub-strip">
            <span
              >Caught <strong class="font-mono">${owned.length}</strong></span
            >
            <span
              >Types <strong class="font-mono">${distinctTypes}</strong></span
            >
            <span>Best <strong class="font-mono">Lv.${bestLevel}</strong></span>
          </div>

          ${
            active
              ? html`
                  <section class="partner-hero" aria-label="Active partner">
                    <div class="partner-art">
                      <img
                        src="${pokemonSprite(active)}"
                        alt="${active.name ?? "Active Pokemon"}"
                        fetchpriority="high"
                        decoding="async"
                        referrerpolicy="no-referrer"
                      />
                    </div>
                    <div class="partner-body">
                      <p class="home-tile-label">Active partner</p>
                      <h2 class="partner-name">${active.name ?? "Pokemon"}</h2>
                      <p class="text-meta">
                        #${formatDex(active.dex)}${active.types?.length ? ` · ${active.types.map(typeLabel).join(" / ")}` : ""}
                      </p>
                      <div class="poke-types">${typeBadges(active.types)}</div>
                      ${raw(progressBar(activeXp, activeXpNeeded, { label: `Level ${activeLevel}` }))}
                      <p class="partner-hint">
                        Fights in /battle and earns XP from guess games.
                      </p>
                      <div class="button-row">
                        <button
                          type="button"
                          class="button"
                          data-partner-detail="${active.dex}"
                        >
                          View details
                        </button>
                      </div>
                    </div>
                  </section>
                `
              : ""
          }

          <div class="poke-controls">
            <div class="poke-search">
              <label class="visually-hidden" for="mypokemon-search"
                >Search owned Pokemon</label
              >
              <input
                id="mypokemon-search"
                type="search"
                placeholder="Search owned Pokemon…"
                value="${search}"
                data-field="search"
                autocomplete="off"
              />
            </div>
            <label class="poke-sort">
              <span>Sort</span>
              <select data-field="sort">
                <option value="dex" ${sort === "dex" ? "selected" : ""}>
                  Dex number
                </option>
                <option value="level" ${sort === "level" ? "selected" : ""}>
                  Highest level
                </option>
                <option value="name" ${sort === "name" ? "selected" : ""}>
                  Name
                </option>
              </select>
            </label>
          </div>

          ${typeFilters}

          <div class="poke-status-row">
            <p class="poke-result-meta" role="status" data-count>
              Showing ${items.length} of ${owned.length}
            </p>
            ${filtered ? html`<button type="button" class="text-button" data-action="reset-filters">Reset filters</button>` : ""}
          </div>

          ${
            items.length
              ? raw(pokemonGrid(items))
              : raw(html`
                  ${raw(emptyState("No matches", "Try another name, type, or reset the filters."))}
                  <div class="poke-empty-actions">
                    <button
                      type="button"
                      class="button button--ghost"
                      data-action="reset-filters"
                    >
                      Reset filters
                    </button>
                  </div>
                `)
          }
        </section>
      `,
    );
  }

  function openDetail(dex) {
    const value = Number(dex);
    if (!Number.isFinite(value) || value <= 0) return;
    tgSelection();
    void openPokemonDetail(value, { onChanged: () => draw() });
  }

  const onInput = (event) => {
    if (!event.target.matches('[data-field="search"]')) return;
    search = event.target.value;
    draw();
  };

  const onChange = (event) => {
    if (!event.target.matches('[data-field="sort"]')) return;
    sort = event.target.value;
    draw();
  };

  const onClick = (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "reset-filters") {
      search = "";
      selectedType = "";
      tgSelection();
      draw();
      return;
    }
    const typeButton = event.target.closest("[data-type-filter]");
    if (typeButton) {
      const nextType = typeButton.dataset.typeFilter || "";
      if (nextType === selectedType) return;
      selectedType = nextType;
      tgSelection();
      draw();
      return;
    }
    const partnerButton = event.target.closest("[data-partner-detail]");
    if (partnerButton) {
      openDetail(partnerButton.dataset.partnerDetail);
      return;
    }
    const card = event.target.closest("[data-dex]");
    if (card) openDetail(card.dataset.dex);
  };

  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  root.addEventListener("click", onClick);
  draw();

  return {
    unmount() {
      disposed = true;
      cleanups.forEach((fn) => fn());
      root.removeEventListener("input", onInput);
      root.removeEventListener("change", onChange);
      root.removeEventListener("click", onClick);
    },
  };
}
