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
] as const;

const TYPE_LABELS: Record<string, string> = {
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

export function typeLabel(type: unknown) {
  const key = String(type ?? "").toLowerCase();
  return (
    TYPE_LABELS[key] ??
    (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Unknown")
  );
}

export function formatDex(dex: unknown) {
  const num = Number(dex);
  return Number.isFinite(num) && num > 0
    ? String(Math.trunc(num)).padStart(3, "0")
    : "???";
}

export function pokemonName(pokemon: any) {
  return pokemon?.name ?? `Pokemon #${pokemon?.dex ?? "?"}`;
}

export function pokemonSprite(
  pokemon: any,
  { shiny = false }: { shiny?: boolean } = {},
) {
  const url = shiny ? pokemon?.shiny_img : pokemon?.img;
  return (
    cdnUrl(url) ||
    getPokemonSpriteFallback(pokemon?.dex, shiny) ||
    FALLBACK_IMAGE
  );
}

export function typeBadges(types: unknown[] = []) {
  return (Array.isArray(types) ? types : []).map((type) => {
    const key = String(type).toLowerCase();
    return (
      <span className="type-badge" data-type={key} key={key}>
        {typeLabel(key)}
      </span>
    );
  });
}
