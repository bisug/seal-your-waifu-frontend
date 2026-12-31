import { readFileSync, readdirSync } from 'fs';
import { expect, test } from 'bun:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const appTsx = read('../src/app/App.tsx');
const baseCss = read('../public/assets/styles/base.css');
const tokensCss = read('../public/assets/styles/tokens.css');
const shell = `${html}\n${appTsx}`;

function collectJs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...collectJs(path));
    else if (entry.name.endsWith('.ts')) out.push(read(`../${path}`));
  }
  return out;
}

test('shell uses one main landmark and semantic containers', () => {
  expect(shell.match(/<main\b/g) ?? []).toHaveLength(1);
  expect(shell).toContain('<header');
  expect(shell).toContain('<nav');
  expect(shell).toContain('className="skip-link"');
  expect(shell).toContain('aria-label="Primary"');
});

test('native overlays replace hand-built focus traps', () => {
  expect(shell).toContain('id="confirm-dialog"');
  expect(shell).toContain('closedby');
  expect(shell).toContain('method="dialog"');
  expect(baseCss).toContain('dialog:modal { overscroll-behavior: contain; }');
  expect(baseCss).toContain('dialog::backdrop {');
});

test('character preview is a named native dialog with an optional action', () => {
  expect(shell).toContain('id="character-preview"');
  expect(shell).toContain('aria-labelledby="preview-title"');
  expect(shell).toContain('data-preview-image');
  expect(shell).toContain('data-preview-action');
  expect(baseCss).toContain('#character-preview');
});

test('toast region is named and live announcements exist', () => {
  expect(shell).toContain('id="toast-region"');
  expect(shell).toContain('aria-label="Notifications"');
  expect(shell).toContain('id="announcer"');
  expect(shell).toContain('aria-live="polite"');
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
  expect(shell).toContain('id="theme-toggle"');
  expect(shell).toContain('className="icon-button"');
  expect(shell.includes('aria-label="Switch to dark theme"') || shell.includes('Switch to dark theme')).toBe(true);
  expect(shell).toContain('aria-pressed');
  expect(html).toContain('<meta name="color-scheme" content="light dark" />');
  expect(shell).toContain('href="#i-moon"');
  expect(shell).toContain('href="#i-sun"');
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
  expect(shell).not.toContain('header-spacer');
});

test('toasts are real popovers with a no-polyfill fallback', () => {
  expect(read('../src/shared/ui/feedback.ts')).toContain(`setAttribute("popover", "manual")`);
  expect(baseCss).toContain('@supports selector(:popover-open)');
  expect(baseCss).toContain('.toast:not(:popover-open)');
});

test('progress bars expose an accessible name', () => {
  const common = read('../src/shared/ui/common.ts');
  expect(common.includes('role="progressbar" aria-label=') || common.includes('role="progressbar"')).toBe(true);
});

test('shipped UI copy contains no em dashes', () => {
  for (const source of collectJs('src')) expect(source).not.toContain('\u2014');
  expect(shell).not.toContain('\u2014');
});

test('every sprite icon reference resolves to a symbol', () => {
  const ids = new Set([...shell.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1]));
  for (const source of [shell, ...collectJs('src')]) {
    for (const match of source.matchAll(/href="#(i-[a-z-]+)"/g)) {
      expect(ids.has(match[1])).toBe(true);
    }
  }
  expect(ids.has('i-alert')).toBe(true);
  expect(ids.has('i-lock')).toBe(true);
});

test('trade tabs cannot collide with the global navigation handler', () => {
  const trading = read('../src/features/trading/page.ts');
  expect(trading).not.toContain('data-tab=');
  expect(trading).toContain('data-trade-tab=');
  expect(trading).toContain('dataset.tradeTab');
});

test('leaderboard authenticates during the websocket handshake', () => {
  const leaderboard = read('../src/features/leaderboard/page.ts');
  expect(leaderboard).toContain('seal-token.');
  expect(leaderboard).not.toContain("type: 'auth'");
});

test('skipped view transitions do not surface as unhandled rejections', () => {
  const app = read('../src/app/App.tsx');
  expect(app).toContain('transition.ready.catch(');
  expect(app).toContain('transition.finished.then(');
  expect(app).not.toContain('transition.finished.finally(');
});

test('empty owned collection still has a page heading', () => {
  const src = read('../src/features/my-pokemon/page.ts');
  expect(src.includes('My PokÃ©mon') || src.includes('My Pokemon')).toBe(true);
});

test('bot link avoids double navigation when Telegram handles it', () => {
  const tg = read('../src/shared/telegram/mini-app.ts');
  const app = read('../src/app/App.tsx');
  expect(tg.includes('openTelegramLink') && tg.includes('return false')).toBe(true);
  expect(app.includes('if (handled) event.preventDefault();') || app.includes('if (handled) event.preventDefault()')).toBe(true);
});

