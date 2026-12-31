import { expect, test } from 'bun:test';
import { getEntryState, invalidate, load, peek, setData, subscribe } from '../src/legacy/core/cache.js';

test('deduplicates concurrent loads and honors TTL', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await Promise.resolve();
    return { value: calls };
  };

  const [a, b] = await Promise.all([load('/x', fetcher), load('/x', fetcher)]);
  expect(a).toEqual({ value: 1 });
  expect(b).toEqual({ value: 1 });
  expect(calls).toBe(1);

  await load('/x', fetcher);
  expect(calls).toBe(1);

  invalidate('/x');
  await load('/x', fetcher);
  expect(calls).toBe(2);
});

test('invalidation during an in-flight load keeps the next load fresh', async () => {
  let resolve!: (value: number) => void;
  const first = new Promise<number>((done) => { resolve = done; });
  let firstCalls = 0;
  let secondCalls = 0;

  const pending = load('/inflight', async () => { firstCalls += 1; return first; });
  invalidate('/inflight');
  resolve(1);
  await pending;

  const value = await load('/inflight', async () => { secondCalls += 1; return 2; });
  expect(value).toBe(2);
  expect(firstCalls).toBe(1);
  expect(secondCalls).toBe(1);
});

test('notifies subscribers and supports setData', async () => {
  let notified = 0;
  const off = subscribe('/y', () => { notified += 1; });
  await load('/y', async () => 1);
  setData('/y', (value: number) => value + 1);
  expect(peek('/y')).toBe(2);
  expect(getEntryState('/y').data).toBe(2);
  expect(notified).toBeGreaterThan(0);
  off();
});
