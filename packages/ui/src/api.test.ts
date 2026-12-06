import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, parseError } from './api';
import type { User } from './types';

const user: User = { id: 'u1', fullName: 'Demo', email: 'demo@taskboard.local', avatarUrl: null, systemRole: 'USER' };

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const expired = () => json(401, { error: { code: 'TOKEN_EXPIRED', message: 'expired' } });

function setup(handler: (url: string, init: RequestInit) => Promise<Response>) {
  let token: string | null = 'old';
  const onAuthFail = vi.fn(() => {
    token = null;
  });
  const onSession = vi.fn((t: string) => {
    token = t;
  });
  const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init ?? {}));
  const client = createApiClient({ getToken: () => token, onSession, onAuthFail, fetchImpl: fetchImpl as unknown as typeof fetch });
  return { client, fetchImpl, onAuthFail, onSession, getToken: () => token };
}

const authOf = (init: RequestInit) => (init.headers as Record<string, string> | undefined)?.Authorization;

describe('api client renew', () => {
  it('runs a single renew for parallel TOKEN_EXPIRED responses and retries both', async () => {
    let renewCalls = 0;
    const { client, fetchImpl, onAuthFail } = setup(async (url, init) => {
      if (url === '/api/auth/renew') {
        renewCalls++;
        await new Promise((r) => setTimeout(r, 10));
        return json(200, { data: { accessToken: 'new', user } });
      }
      if (authOf(init) === 'Bearer old') return expired();
      return json(200, { data: { url } });
    });

    const [a, b] = await Promise.all([client.get<{ url: string }>('/a'), client.get<{ url: string }>('/b')]);

    expect(renewCalls).toBe(1);
    expect(a.url).toBe('/api/a');
    expect(b.url).toBe('/api/b');
    const retried = fetchImpl.mock.calls.filter(([, init]) => authOf(init as RequestInit) === 'Bearer new');
    expect(retried).toHaveLength(2);
    expect(onAuthFail).not.toHaveBeenCalled();
  });

  it('clears auth when renew fails', async () => {
    const { client, onAuthFail, getToken } = setup(async (url) => {
      if (url === '/api/auth/renew') return json(401, { error: { code: 'TOKEN_INVALID', message: 'no cookie' } });
      return expired();
    });

    await expect(client.get('/boards/1')).rejects.toMatchObject({ code: 'TOKEN_EXPIRED', status: 401 });
    expect(onAuthFail).toHaveBeenCalledTimes(1);
    expect(getToken()).toBeNull();
  });

  it('retries renew once when the server reports a rotation race (details.retry)', async () => {
    let renewCalls = 0;
    const { client, onAuthFail, getToken } = setup(async (url, init) => {
      if (url === '/api/auth/renew') {
        renewCalls++;
        return renewCalls === 1
          ? json(401, { error: { code: 'TOKEN_INVALID', message: 'race', details: { retry: true } } })
          : json(200, { data: { accessToken: 'new', user } });
      }
      return authOf(init) === 'Bearer new' ? json(200, { data: 'ok' }) : expired();
    });

    await expect(client.get('/x')).resolves.toBe('ok');
    expect(renewCalls).toBe(2);
    expect(onAuthFail).not.toHaveBeenCalled();
    expect(getToken()).toBe('new');
  });

  it('logs out when the retried renew also fails', async () => {
    let renewCalls = 0;
    const { client, onAuthFail } = setup(async (url) => {
      if (url === '/api/auth/renew') {
        renewCalls++;
        return json(401, { error: { code: 'TOKEN_INVALID', message: 'race', details: { retry: true } } });
      }
      return expired();
    });

    await expect(client.get('/x')).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(renewCalls).toBe(2);
    expect(onAuthFail).toHaveBeenCalledTimes(1);
  });

  it('does not renew for requests with auth: false', async () => {
    const { client, fetchImpl } = setup(async () => json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'bad' } }));
    await expect(client.post('/auth/login', { email: 'x', password: 'y' }, { auth: false })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('error envelope parsing', () => {
  it('maps the error envelope to ApiError', async () => {
    const err = await parseError(json(423, { error: { code: 'LOCKED_OUT', message: 'locked', details: { retryAfter: 60 } } }));
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'LOCKED_OUT', message: 'locked', status: 423, details: { retryAfter: 60 } });
  });

  it('falls back to a status-based code when body is not an envelope', async () => {
    const err = await parseError(new Response('<html>bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }));
    expect(err).toMatchObject({ code: 'INTERNAL', status: 502 });
    const err404 = await parseError(new Response(null, { status: 404 }));
    expect(err404.code).toBe('NOT_FOUND');
  });

  it('unwraps data and returns undefined for 204', async () => {
    const { client } = setup(async (url) => (url.endsWith('/x') ? json(200, { data: { ok: 1 } }) : new Response(null, { status: 204 })));
    await expect(client.get('/x')).resolves.toEqual({ ok: 1 });
    await expect(client.del('/y')).resolves.toBeUndefined();
  });
});
