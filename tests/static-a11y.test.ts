import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'bun:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const baseCss = read('../assets/styles/base.css');
const tokensCss = read('../assets/styles/tokens.css');

function collectJs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...collectJs(path));
    else if (entry.name.endsWith('.js')) out.push(read(`../${path}`));
  }
  return out;
}

test('shell uses one main landmark and semantic containers', () => {
  expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
  expect(html).toContain('<header');
  expect(html).toContain('<nav');
  expect(html).toContain('class="skip-link"');
  expect(html).toContain('aria-label="Primary"');
});

test('native overlays replace hand-built focus traps', () => {
  expect(html).toContain('<dialog id="confirm-dialog"');
  expect(html).toContain('closedby="any"');
  expect(html).toContain('<form method="dialog">');
  expect(baseCss).toContain('dialog:modal { overscroll-behavior: contain; }');
  expect(baseCss).toContain('dialog::backdrop {');
});

test('character preview is a named native dialog with an optional action', () => {
  expect(html).toContain('<dialog id="character-preview"');
  expect(html).toContain('aria-labelledby="preview-title"');
  expect(html).toContain('data-preview-image');
  expect(html).toContain('data-preview-action');
  expect(baseCss).toContain('#character-preview');
});

test('toast region is named and live announcements exist', () => {
  expect(html).toContain('id="toast-region" role="region" aria-label="Notifications"');
  expect(html).toContain('id="announcer"');
  expect(html).toContain('aria-live="polite"');
  expect(baseCss).toContain('transition-behavior: allow-discrete;');
});

test('text scale and layout tokens respect modern guidance', () => {
  expect(html).toContain('<meta name="text-scale" content="scale" />');
  expect(baseCss).not.toMatch(/(:root|html)\s*\{[^}]*font-size\s*:/);
  expect(tokensCss).not.toMatch(/(:root|html)\s*\{[^}]*font-size\s*:/);
  expect(baseCss).toContain('min-block-size: 100dvh');
  expect(tokensCss).toContain('env(safe-area-inset-bottom');
  expect(tokensCss).toContain('--target-size: 44px');
});

test('no global reduced-motion override', () => {
  expect(baseCss).not.toContain('animation-duration: 0.01ms');
});

test('view transition fallback and focus hooks present', () => {
  expect(baseCss).toContain('view-transition-name: page');
  expect(baseCss).toContain('::view-transition-old(page)');
});

test('theme toggle exposes both schemes through one accessible control', () => {
  expect(html).toContain('id="theme-toggle"');
  expect(html).toContain('class="icon-button" aria-label="Switch to dark theme" aria-pressed="false"');
  expect(html).toContain('<meta name="color-scheme" content="light dark" />');
  expect(html).toContain('href="#i-moon"');
  expect(html).toContain('href="#i-sun"');
  expect(tokensCss).toContain('color-scheme: light dark');
  expect(tokensCss).toContain('meta[name="color-scheme"][content="dark"]');
  expect(baseCss).toContain(':root.dark #theme-toggle .theme-icon-sun');
  expect(baseCss).toContain('@media (prefers-contrast: more)');
  expect(baseCss).toContain('@media (forced-colors: active)');
});

test('design tokens and card chrome carry real state', () => {
  expect(tokensCss).toContain('--accent-soft:');
  expect(tokensCss).toContain('--tint:');
  expect(baseCss).toContain('.char-card');
  expect(baseCss).toContain('.stat-row--feature');
  expect(baseCss).toContain('.drawer-group-label');
});

test('touch chrome and type tokens meet the mobile minimums', () => {
  expect(tokensCss).not.toMatch(/\(pointer:\s*coarse\)/);
  expect(baseCss).not.toMatch(/font-size:\s*0\.[0-7]\d*rem/);
  expect(html).not.toContain('header-spacer');
});

test('toasts are real popovers with a no-polyfill fallback', () => {
  expect(read('../assets/js/core/ui.js')).toContain("setAttribute('popover', 'manual')");
  expect(baseCss).toContain('@supports selector(:popover-open)');
  expect(baseCss).toContain('.toast:not(:popover-open)');
});

test('progress bars expose an accessible name', () => {
  expect(read('../assets/js/components/common.js')).toContain('role="progressbar" aria-label=');
});

test('shipped UI copy contains no em dashes', () => {
  for (const source of collectJs('assets/js')) expect(source).not.toContain('—');
  expect(html).not.toContain('—');
});

test('every sprite icon reference resolves to a symbol', () => {
  const ids = new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1]));
  for (const source of [html, ...collectJs('assets/js')]) {
    for (const match of source.matchAll(/href="#(i-[a-z-]+)"/g)) {
      expect(ids.has(match[1])).toBe(true);
    }
  }
  expect(ids.has('i-alert')).toBe(true);
  expect(ids.has('i-lock')).toBe(true);
});

test('trade tabs cannot collide with the global navigation handler', () => {
  const trading = read('../assets/js/pages/trading.js');
  expect(trading).not.toContain('data-tab=');
  expect(trading).toContain('data-trade-tab=');
  expect(trading).toContain('dataset.tradeTab');
});

test('leaderboard authenticates during the websocket handshake', () => {
  const leaderboard = read('../assets/js/pages/leaderboard.js');
  expect(leaderboard).toContain('seal-token.${token}');
  expect(leaderboard).not.toContain("type: 'auth'");
});

test('skipped view transitions do not surface as unhandled rejections', () => {
  const app = read('../assets/js/app.js');
  expect(app).toContain('transition.ready.catch(');
  expect(app).toContain('transition.finished.then(');
  expect(app).not.toContain('transition.finished.finally(');
});

test('empty owned collection still has a page heading', () => {
  expect(read('../assets/js/pages/mypokemon.js')).toContain("sectionHeader('My Pokémon'");
});

test('bot link avoids double navigation when Telegram handles it', () => {
  expect(read('../assets/js/core/telegram.js')).toContain('if (typeof tg?.openTelegramLink !== \'function\') return false;');
  expect(read('../assets/js/app.js')).toContain('if (handled) event.preventDefault();');
});
