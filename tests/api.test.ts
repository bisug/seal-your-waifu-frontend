import { afterEach, beforeEach, expect, test } from 'bun:test';
import { apiFetch, ApiError, secureInit, setSessionToken } from '../src/shared/api/client.ts';
import { storage } from './setup';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

beforeEach(() => {
  storage.clear();
  setSessionToken(null);
});

afterEach(() => {
  setSessionToken(null);
});

test('secureInit uses the in-memory token when storage is unavailable', async () => {
  setSessionToken('memory-token');
  storage.delete('auth_token');
  let body: { token?: string } = {};
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    body = JSON.parse(String(init?.body ?? '{}'));
    return jsonResponse(200, { token: 'refreshed' });
  }) as typeof fetch;

  await secureInit();
  expect(body.token).toBe('memory-token');
});

test('apiFetch retries an idempotent GET on 500', async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return calls < 3 ? jsonResponse(500, { detail: 'boom' }) : jsonResponse(200, { ok: true });
  }) as typeof fetch;

  const result = await apiFetch<{ ok: boolean }>('/ping');
  expect(result).toEqual({ ok: true });
  expect(calls).toBe(3);
});

test('apiFetch honors a per-request timeout', async () => {
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const signal = init?.signal;
      signal?.addEventListener('abort', () => reject(signal.reason));
      setTimeout(() => resolve(jsonResponse(200, { ok: true })), 100);
    })) as typeof fetch;

  try {
    await apiFetch('/slow', { timeoutMs: 10 }, 0);
    throw new Error('Expected timeout');
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('timeout');
  }
});

test('apiFetch refreshes once and replays concurrent requests', async () => {
  setSessionToken('old');
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    urls.push(url);
    if (url.endsWith('/secure_init')) return jsonResponse(200, { token: 'new' });
    const headers = new Headers(init?.headers);
    return headers.get('Authorization') === 'Bearer old'
      ? jsonResponse(401, { detail: 'expired' })
      : jsonResponse(200, { ok: true });
  }) as typeof fetch;

  const results = await Promise.all([
    apiFetch<{ ok: boolean }>('/a'),
    apiFetch<{ ok: boolean }>('/b'),
  ]);
  expect(results).toEqual([{ ok: true }, { ok: true }]);
  expect(urls.filter((url) => url.endsWith('/secure_init'))).toHaveLength(1);
  expect(storage.get('auth_token')).toBe('new');
});

test('apiFetch stops replaying when a refreshed token is also rejected', async () => {
  setSessionToken('old');
  let refreshes = 0;
  let pings = 0;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/secure_init')) {
      refreshes += 1;
      return jsonResponse(200, { token: 'still-rejected' });
    }
    pings += 1;
    return jsonResponse(401, { detail: 'expired' });
  }) as typeof fetch;

  try {
    await apiFetch('/ping');
    throw new Error('Expected a 401 failure');
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
  }
  expect(pings).toBe(3);
  expect(refreshes).toBe(2);
});
