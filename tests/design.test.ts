import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'bun:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const baseCss = read('../assets/styles/base.css');
const tokensCss = read('../assets/styles/tokens.css');

test('ink and seal design contract', () => {
  expect(tokensCss).toContain('--bg: oklch(0.16 0.008 70)');
  expect(tokensCss).toContain('--accent: oklch(0.68 0.19 34)');
  expect(tokensCss).not.toContain('--glow:');
  expect(tokensCss).toContain("--font-display: 'Fraunces'");
  expect(html).toContain('<meta name="color-scheme" content="light dark" />');
  expect(html).toContain('Fraunces');
  expect(html).not.toContain('Newsreader');
  expect(baseCss).toContain('background: var(--bg)');
  expect(baseCss).toContain('.stat-row');
  expect(baseCss).toContain('.stat-row--feature');
  expect(baseCss).not.toContain('backdrop-filter');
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
  expect(read('../assets/js/app.js')).toContain('<progress class="loading-spinner"');
  expect(read('../assets/js/components/cards.js')).toContain('inert aria-hidden="true"');
});

test('character cards show full artwork in a bento grid', () => {
  expect(baseCss).toMatch(/\.char-card img[^}]*object-fit:\s*contain/);
  expect(baseCss).toContain('.char-card--feature');
  expect(baseCss).toContain('grid-column: span 2');
  expect(read('../assets/js/components/cards.js')).toContain("index % 5 === 0");
});

test('navigation menu exposes every section in one visible sheet', () => {
  const app = read('../assets/js/app.js');
  expect(html).toContain('data-action="open-menu"');
  expect(html).toContain('<dialog id="nav-drawer"');
  expect(html).not.toContain('Drawer-scroller');
  expect(app).not.toContain('<details');
  expect(app).toContain('drawer-link-hint');
  expect(baseCss).toContain('.drawer-link-hint');
});

test('home dashboard is a bento overview with quick actions', () => {
  const profile = read('../assets/js/pages/profile.js');
  expect(profile).toContain('home-hero');
  expect(profile).toContain('home-bento');
  expect(profile).toContain('home-actions');
  expect(profile).toContain('current_pokemon');
  expect(profile).toContain('progressBar');
  expect(baseCss).toContain('.home-tile--feature');
});
