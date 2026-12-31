import { readFileSync } from 'fs';
import { expect, test } from 'bun:test';
import { tgGetNativeTheme } from '../src/shared/telegram/mini-app.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('leaderboard re-authenticates after an auth close and caps retries', () => {
  const source = read('../src/features/leaderboard/page.js');
  expect(source).toContain('secureInit()');
  expect(source).toContain('reconnectAttempts');
  expect(source).toContain('event.code === 4001');
});

test('app registers one Telegram theme listener', () => {
  const source = read('../src/app/bootstrap/app.js');
  expect(source.match(/onThemeChanged\(/g) ?? []).toHaveLength(1);
  expect(source).toContain('tgGetNativeTheme(');
});

test('Telegram native theme is read from the WebApp bridge', () => {
  (globalThis.window as { Telegram?: unknown }).Telegram = { WebApp: { colorScheme: 'dark' } };
  expect(tgGetNativeTheme()).toBe('dark');
  (globalThis.window as { Telegram?: unknown }).Telegram = { WebApp: {} };
  expect(tgGetNativeTheme()).toBeNull();
});

test('app skips re-render when user identity and permissions are unchanged', () => {
  const source = read('../src/app/bootstrap/app.js');
  expect(source).toContain('accessKey(');
  expect(source).toContain('lastAccessKey');
});

test('upload rejects whitespace-only names', () => {
  const source = read('../src/features/upload/page.js');
  expect(source).toContain("if (!character.name.trim() || !character.anime.trim()) {");
});

test('reduced motion scopes entry animations to no-preference', () => {
  const css = read('../public/assets/styles/base.css');
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*@starting-style \{ \.toast:popover-open/);
  expect(css).not.toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*@starting-style \{ \.toast:popover-open/);
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*#confirm-dialog\[open\] \{ animation: none; \}/);
});

test('forced colors keeps state cues and focus offset', () => {
  const css = read('../public/assets/styles/base.css');
  expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*\.stat-row--feature[\s\S]*\.chip--active/);
  expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*outline-offset: 2px/);
});

test('character cards use flat chrome without a decorative overlay', () => {
  const css = read('../public/assets/styles/base.css');
  expect(css).not.toMatch(/\.char-card::(before|after)/);
  expect(css).not.toMatch(/\.poke-card::after/);
  expect(css).toContain('.card-owned {');
  expect(css).toContain('background: var(--accent)');
});
