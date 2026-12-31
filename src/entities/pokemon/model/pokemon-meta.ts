// @ts-nocheck
import { html, raw } from "../../../shared/lib/dom.ts";
import {
  cdnUrl,
  FALLBACK_IMAGE,
  getPokemonSpriteFallback,
} from "../../../shared/lib/utils.ts";

export const POKEMON_TYPES = [
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
];

const TYPE_LABELS = {
  normal: "Normal",
  fire: "Fire",
  water: "Water",
  electric: "Electric",
  grass: "Grass",
  ice: "Ice",
  fighting: "Fighting",
  poison: "Poison",
  ground: "Ground",
  flying: "Flying",
  psychic: "Psychic",
  bug: "Bug",
  rock: "Rock",
  ghost: "Ghost",
  dragon: "Dragon",
  dark: "Dark",
  steel: "Steel",
  fairy: "Fairy",
};

export function typeLabel(type) {
  const key = String(type ?? "").toLowerCase();
  return (
    TYPE_LABELS[key] ??
    (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Unknown")
  );
}

export function formatDex(dex) {
  const num = Number(dex);
  return Number.isFinite(num) && num > 0
    ? String(Math.trunc(num)).padStart(3, "0")
    : "???";
}

export function pokemonName(pokemon) {
  return pokemon?.name ?? `Pokemon #${pokemon?.dex ?? "?"}`;
}

export function pokemonSprite(pokemon, { shiny = false } = {}) {
  const url = shiny ? pokemon?.shiny_img : pokemon?.img;
  return (
    cdnUrl(url) ||
    getPokemonSpriteFallback(pokemon?.dex, shiny) ||
    FALLBACK_IMAGE
  );
}

export function typeBadges(types = []) {
  return html`${raw(
    (Array.isArray(types) ? types : [])
      .map((type) => {
        const key = String(type).toLowerCase();
        return html`<span class="type-badge" data-type="${key}"
          >${typeLabel(key)}</span
        >`;
      })
      .join(""),
  )}`;
}
