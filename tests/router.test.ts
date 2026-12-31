import { beforeEach, expect, test } from 'bun:test';
import { getCandidates, getInitialRoute, normalizeRouteToken, resolveRouteToken } from '../src/shared/router/router.js';

beforeEach(() => {
  globalThis.window.location.search = '';
  globalThis.window.location.hash = '';
});

test('normalizes route tokens', () => {
  expect(normalizeRouteToken('  https://t.me/Bot/app?startapp=My-Pokemon  ')).toBe('app');
  expect(normalizeRouteToken('#/SHOP?x=1')).toBe('shop');
  expect(normalizeRouteToken(null)).toBe(null);
});

test('resolves aliases to canonical tabs', () => {
  expect(resolveRouteToken('home')?.tab).toBe('profile');
  expect(resolveRouteToken('dex')?.tab).toBe('pokedex');
  expect(resolveRouteToken('hatchery')?.tab).toBe('incubation');
  expect(resolveRouteToken('unknown-route')?.tab).toBe('unknown_route');
});

test('reads start param and hash candidates', () => {
  globalThis.window.location.search = '?startapp=quests';
  globalThis.window.location.hash = '#shop';
  expect(getCandidates()).toContain('quests');
  expect(getInitialRoute().tab).toBe('quests');
});

test('falls back to hash route', () => {
  globalThis.window.location.hash = '#gallery';
  expect(getInitialRoute().tab).toBe('gallery');
});

test('ignores Telegram tgWebAppData hash instead of 404ing', () => {
  globalThis.window.location.hash = '#tgWebAppData=query_id%3DAA&user=%7B%22id%22%3A1%7D&auth_date=1&hash=abc';
  expect(getInitialRoute().tab).toBe('profile');
});

test('reads start param from Telegram hash query', () => {
  globalThis.window.location.hash = '#tgWebAppData=abc&tgWebAppVersion=7.0&tgWebAppStartParam=shop';
  expect(getInitialRoute().tab).toBe('shop');
});

test('unknown start params fall back to profile', () => {
  globalThis.window.location.search = '?startapp=ref_12345';
  expect(getInitialRoute().tab).toBe('profile');
});
