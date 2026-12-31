import { expect, test } from 'bun:test';
import { createResource } from '../src/legacy/core/resource.js';

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

test('resource loads data, notifies subscribers and updates locally', async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return json({ value: calls });
  }) as typeof fetch;

  const resource = createResource('/test-resource', { initial: null });
  let notifications = 0;
  const off = resource.subscribe(() => { notifications += 1; });

  await resource.refresh();
  expect(resource.getState().data).toEqual({ value: 1 });
  expect(resource.getState().loading).toBe(false);
  expect(notifications).toBeGreaterThan(0);

  resource.setData({ value: 99 });
  expect(resource.getState().data).toEqual({ value: 99 });
  expect(calls).toBe(1);

  off();
  resource.destroy();
});
