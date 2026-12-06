import type { AuthResponse, User } from './types';

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

export interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Query;
  /** false = do not attach Bearer and never trigger renew (login, register, ...) */
  auth?: boolean;
  signal?: AbortSignal;
}

export interface ApiClientConfig {
  baseUrl?: string;
  getToken: () => string | null;
  onSession: (token: string, user: User) => void;
  onAuthFail: () => void;
  fetchImpl?: typeof fetch;
}

const STATUS_CODES: Record<number, string> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  423: 'LOCKED_OUT',
  429: 'RATE_LIMITED',
};

export async function parseError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const err = (body as { error?: { code?: unknown; message?: unknown; details?: unknown } } | null)?.error;
  if (err && typeof err.code === 'string') {
    return new ApiError(err.code, typeof err.message === 'string' ? err.message : err.code, res.status, err.details);
  }
  return new ApiError(STATUS_CODES[res.status] ?? 'INTERNAL', res.statusText || 'Request failed', res.status);
}

export function buildQuery(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

const FORCE_LOGOUT_CODES = ['TOKEN_INVALID', 'REUSE_DETECTED', 'UNAUTHORIZED', 'ACCOUNT_DISABLED'];

export function createApiClient(cfg: ApiClientConfig) {
  const base = cfg.baseUrl ?? '/api';
  const doFetch: typeof fetch = (input, init) => (cfg.fetchImpl ?? fetch)(input, init);
  let renewing: Promise<AuthResponse> | null = null;

  function renew(): Promise<AuthResponse> {
    if (!renewing) {
      renewing = (async () => {
        const call = () => doFetch(`${base}/auth/renew`, { method: 'POST', credentials: 'include' });
        let res = await call();
        if (!res.ok) {
          const err = await parseError(res);
          // Lost a concurrent rotation race (other tab): the cookie is still valid, so retry once.
          if ((err.details as { retry?: unknown } | undefined)?.retry !== true) throw err;
          res = await call();
          if (!res.ok) throw await parseError(res);
        }
        const json = (await res.json()) as { data: AuthResponse };
        cfg.onSession(json.data.accessToken, json.data.user);
        return json.data;
      })().finally(() => {
        renewing = null;
      });
    }
    return renewing;
  }

  async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    let body: BodyInit | undefined;
    if (opts.body instanceof FormData) {
      body = opts.body;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      return await doFetch(`${base}${path}${buildQuery(opts.query)}`, {
        method: opts.method ?? 'GET',
        headers,
        body,
        credentials: 'include',
        signal: opts.signal,
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
      throw new ApiError('NETWORK_ERROR', 'Network error', 0);
    }
  }

  async function raw(path: string, opts: RequestOptions = {}): Promise<Response> {
    const auth = opts.auth !== false;
    const tokenUsed = auth ? cfg.getToken() : null;
    const res = await send(path, opts, tokenUsed);
    if (res.ok) return res;
    const err = await parseError(res);
    if (!auth || err.status !== 401) throw err;

    if (err.code === 'TOKEN_EXPIRED') {
      let token = cfg.getToken();
      // Another request may already have renewed while this one was in flight.
      if (!token || token === tokenUsed) {
        try {
          token = (await renew()).accessToken;
        } catch {
          cfg.onAuthFail();
          throw err;
        }
      }
      const retry = await send(path, opts, token);
      if (retry.ok) return retry;
      const retryErr = await parseError(retry);
      if (retryErr.status === 401) cfg.onAuthFail();
      throw retryErr;
    }
    if (FORCE_LOGOUT_CODES.includes(err.code)) cfg.onAuthFail();
    throw err;
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const res = await raw(path, opts);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    if (!text) return undefined as T;
    return (JSON.parse(text) as { data: T }).data;
  }

  return {
    renew,
    raw,
    request,
    get: <T>(path: string, query?: Query) => request<T>(path, { query }),
    post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'POST', body }),
    patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
    put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
    del: <T = void>(path: string) => request<T>(path, { method: 'DELETE' }),
    blob: async (path: string) => (await raw(path)).blob(),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
