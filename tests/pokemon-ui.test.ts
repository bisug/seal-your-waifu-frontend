import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { formatDex, pokemonSprite, typeBadges, typeLabel } from '../src/legacy/pokemonMeta.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('pokemon meta helpers format dex, types and sprites', () => {
  expect(formatDex(25)).toBe('025');
  expect(formatDex(1025)).toBe('1025');
  expect(typeLabel('electric')).toBe('Electric');
  const badges = String(typeBadges(['electric', 'fire']));
  expect(badges).toContain('data-type="electric"');
  expect(badges).toContain('data-type="fire"');
  expect(badges).not.toContain('&lt;');
  const sprite = pokemonSprite({
    dex: 25,
    img: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png',
  });
  expect(sprite).toContain('cdn.jsdelivr.net');
});

test('pokemon pages use the shared detail dialog and filters', () => {
  const index = read('../index.html');
  const appTsx = read('../src/App.tsx');
  const shell = `${index}\n${appTsx}`;
  const pokedex = read('../src/legacy/pages/pokedex.js');
  const mypokemon = read('../src/legacy/pages/mypokemon.js');
  const detail = read('../src/legacy/components/pokemonDetail.js');
  const css = read('../public/assets/styles/base.css');
  expect(shell).toContain('id="pokemon-detail"');
  expect(shell).toContain('data-poke-detail');
  expect(pokedex).toContain('data-type-filter');
  expect(pokedex).toContain('openPokemonDetail');
  expect(mypokemon).toContain('partner-hero');
  expect(mypokemon).toContain('openPokemonDetail');
  expect(detail).toContain('data-poke-set-active');
  expect(detail).toContain('data-poke-shiny');
  expect(detail).toContain('data-poke-cry');
  expect(css).toContain('.type-badge');
  expect(css).toContain('.poke-detail');
});
