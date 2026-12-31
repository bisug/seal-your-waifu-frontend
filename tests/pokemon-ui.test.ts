import { expect, test } from 'bun:test';
import { readFileSync } from 'fs';
import { formatDex, pokemonSprite, typeBadges, typeLabel } from '../src/entities/pokemon/model/pokemon-meta.tsx';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('pokemon meta helpers format dex, types and sprites', () => {
  expect(formatDex(25)).toBe('025');
  expect(formatDex(1025)).toBe('1025');
  expect(typeLabel('electric')).toBe('Electric');
  const badges = typeBadges(['electric', 'fire']) as any[];
  expect(badges).toHaveLength(2);
  expect(badges[0].props['data-type']).toBe('electric');
  expect(badges[1].props['data-type']).toBe('fire');
  const sprite = pokemonSprite({
    dex: 25,
    img: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png',
  });
  expect(sprite).toContain('cdn.jsdelivr.net');
});

test('pokemon pages use the shared detail dialog and filters', () => {
  const index = read('../index.html');
  const appTsx = read('../src/app/App.tsx');
  const shell = `${index}\n${appTsx}`;
  const pokedex = read('../src/features/pokedex/page.tsx');
  const mypokemon = read('../src/features/my-pokemon/page.tsx');
  const detail = read('../src/entities/pokemon/ui/pokemon-detail.tsx');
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
