import { existsSync, readFileSync } from 'fs';
import { expect, test } from 'bun:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const appTsx = read('../src/app/App.tsx');
const baseCss = read('../public/assets/styles/base.css');
const tokensCss = read('../public/assets/styles/tokens.css');
const shell = `${html}\n${appTsx}`;

test('ink and seal design contract', () => {
  expect(tokensCss).toContain('--color-bg: oklch(0.16 0.008 70)');
  expect(tokensCss).toContain('--color-accent: oklch(0.68 0.19 34)');
  expect(tokensCss).not.toContain('--glow:');
  expect(tokensCss).toContain("--font-display: 'Fraunces'");
  expect(html).toContain('<meta name="color-scheme" content="light dark" />');
  expect(shell).toContain('Fraunces');
  expect(shell).not.toContain('Newsreader');
  expect(baseCss).toContain('.stat-row');
  expect(baseCss).toContain('.stat-row--feature');
  expect(baseCss).toContain('backdrop-filter'); // liquid glass on floating chrome
  expect(baseCss).not.toContain('var(--glow)');
  expect(baseCss).not.toContain('.stat-card--feature');
  expect(existsSync(new URL('../../AGENTS.md', import.meta.url))).toBe(false);
  expect(existsSync(new URL('../DESIGN.md', import.meta.url))).toBe(false);
});

test('loading states use a native spinner and reserved skeleton layout', () => {
  expect(baseCss).toContain('.loading-page');
  expect(baseCss).toContain('progress.loading-spinner:indeterminate');
  expect(baseCss).toContain('@media (prefers-reduced-motion: no-preference)');
  expect(baseCss).toContain('.skeleton-card');
  expect(baseCss).toContain('contain-intrinsic-size');
  expect(read('../src/app/App.tsx').toLowerCase()).toContain('loading-spinner');
  const cards = read('../src/entities/character/ui/cards.tsx');
  expect(cards).toContain('inert');
  expect(cards).toContain('aria-hidden="true"');
});

test('character cards show full artwork in a bento grid', () => {
  expect(baseCss).toMatch(/\.char-card img[^}]*object-fit:\s*contain/);
  expect(baseCss).toContain('.char-card--feature');
  expect(baseCss).toContain('grid-column: span 2');
  expect(read('../src/entities/character/ui/cards.tsx')).toContain('index % 5 === 0');
});

test('navigation menu exposes every section in one visible sheet', () => {
  const app = read('../src/app/App.tsx');
  expect(shell).toContain('data-action="open-menu"');
  expect(shell).toContain('id="nav-drawer"');
  expect(shell).not.toContain('Drawer-scroller');
  expect(app).not.toContain('<details');
  expect(app).toContain('drawer-link-hint');
  expect(baseCss).toContain('.drawer-link-hint');
});

test('home dashboard is a bento overview with quick actions', () => {
  const profile = read('../src/features/home/page.tsx');
  expect(profile).toContain('home-hero');
  expect(profile).toContain('home-bento');
  expect(profile).toContain('home-actions');
  expect(profile).toContain('current_pokemon');
  expect(profile.includes('progressBar') || profile.includes('ProgressBar')).toBe(true);
  expect(baseCss).toContain('.home-tile--feature');
});
