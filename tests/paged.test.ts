import { expect, test } from 'bun:test';
import { createPagedGrid } from '../src/legacy/core/paged.js';

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

test('paged grid appends pages and stops at total', async () => {
  const seen: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    seen.push(url);
    const page = new URL(url, 'https://example.test').searchParams.get('page');
    return json({ items: page === '1' ? [{ id: 1 }, { id: 2 }] : [{ id: 3 }], total: 3 });
  }) as typeof fetch;

  const grid = createPagedGrid('/gallery', { limit: 2 });
  await grid.loadMore();
  expect(grid.getState().items).toEqual([{ id: 1 }, { id: 2 }]);
  expect(grid.getState().hasMore).toBe(true);

  await grid.loadMore();
  expect(grid.getState().items).toHaveLength(3);
  expect(grid.getState().hasMore).toBe(false);
  expect(seen).toHaveLength(2);
  grid.destroy();
});

test('paged grid rebuilds query from search and params', async () => {
  let last = '';
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    last = String(input);
    return json({ items: [], total: 0 });
  }) as typeof fetch;

  const grid = createPagedGrid('/gallery', { limit: 12, params: { sort: 'numeric', order: 'asc' } });
  grid.setSearch('Egg');
  await new Promise((resolve) => setTimeout(resolve, 450));
  expect(last).toContain('search=Egg');
  expect(last).toContain('sort=numeric');
  grid.destroy();
});
