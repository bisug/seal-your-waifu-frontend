import { expect, test } from 'bun:test';
import { formatNumber, getStockRemaining, isSoldOut } from '../src/shared/lib/utils.js';
import { findPokemonSuggestions } from '../src/entities/pokemon/model/fuzzy-pokemon.js';

test('formats numbers', () => {
  expect(formatNumber(1234)).toBe('1,234');
});

test('computes stock state', () => {
  expect(getStockRemaining({ stock_limit: 10, sold_count: 4 })).toBe(6);
  expect(isSoldOut({ stock_limit: 5, sold_count: 5 })).toBe(true);
  expect(isSoldOut({ sold_out: true })).toBe(true);
});

test('suggests close Pokémon names', () => {
  const suggestions = findPokemonSuggestions('pikach', 3);
  expect(suggestions.length).toBeGreaterThan(0);
  expect(suggestions[0]?.name).toBe('Pikachu');
});
