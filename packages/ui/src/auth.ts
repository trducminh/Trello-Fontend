import { create } from 'zustand';
import { ApiError, createApiClient } from './api';
import type { User } from './types';

export interface AuthState {
  accessToken: string | null;
  user: User | null;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  clear: () => void;
}

// Non-secret hint: '0' = known signed out, so the silent renew (a guaranteed 401) can be skipped.
// A missing hint still renews, so a live refresh cookie is never ignored.
const HINT_KEY = 'tb-session';

function setSessionHint(value: '0' | '1') {
  try {
    localStorage.setItem(HINT_KEY, value);
  } catch {
    // Storage unavailable (SSR, private mode): fall back to always renewing.
  }
}

function knownSignedOut() {
  try {
    return localStorage.getItem(HINT_KEY) === '0';
  } catch {
    return false;
  }
}

// Access token lives in memory only; the refresh token is an HttpOnly cookie.
export const useAuth = create<AuthState>()((set) => ({
  accessToken: null,
  user: null,
  setSession: (accessToken, user) => {
    setSessionHint('1');
    set({ accessToken, user });
  },
  setUser: (user) => set({ user }),
  clear: () => set({ accessToken: null, user: null }),
}));

let authFailHandler: (() => void) | null = null;

export function setAuthFailHandler(fn: (() => void) | null) {
  authFailHandler = fn;
}

export const api = createApiClient({
  getToken: () => useAuth.getState().accessToken,
  onSession: (token, user) => useAuth.getState().setSession(token, user),
  onAuthFail: () => {
    useAuth.getState().clear();
    authFailHandler?.();
  },
});

/** Silent renew from the HttpOnly refresh cookie; never rejects. */
export async function restoreSession() {
  if (knownSignedOut()) return;
  try {
    await api.renew();
  } catch (err) {
    const raceLost = err instanceof ApiError && (err.details as { retry?: unknown } | undefined)?.retry === true;
    if (err instanceof ApiError && err.status === 401 && !raceLost) setSessionHint('0');
  }
}

export async function logout() {
  try {
    await api.post('/auth/logout');
    setSessionHint('0');
  } catch {
    // Local session is cleared regardless of server result.
  }
  useAuth.getState().clear();
}
