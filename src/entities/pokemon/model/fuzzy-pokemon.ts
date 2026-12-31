// @ts-nocheck
import { pokemonNames } from "./pokemon-names.ts";

function levenshtein(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = Array.from({ length: b.length + 1 }, () => 0);
  for (let i = 0; i < a.length; i += 1) {
    curr[0] = i + 1;
    for (let j = 0; j < b.length; j += 1) {
      const cost = a[i] === b[j] ? 0 : 1;
      curr[j + 1] = Math.min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost);
    }
    prev = [...curr];
  }
  return prev[b.length] ?? 0;
}

export function findPokemonSuggestions(input, limit = 3) {
  const query = input.trim().toLowerCase();
  if (query.length < 2) return [];

  const candidates = [];
  for (const name of pokemonNames) {
    const lower = name.toLowerCase();
    if (lower === query) return [];
    if (lower.startsWith(query)) {
      candidates.push({ name, score: 0 });
      continue;
    }
    const distance = levenshtein(query, lower);
    const allowed = Math.max(
      2,
      Math.floor(Math.max(query.length, lower.length) * 0.45),
    );
    if (distance <= allowed) {
      let score = distance * 3 + Math.abs(query.length - lower.length);
      if (lower.startsWith(query.slice(0, 2))) score -= 3;
      else if (lower.startsWith(query.slice(0, 1))) score -= 1;
      candidates.push({ name, score });
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  return candidates.slice(0, limit).map(({ name }) => ({ name }));
}
