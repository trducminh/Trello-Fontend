import { create } from 'zustand';
import { createApiClient } from './api';
import type { User } from './types';

export interface AuthState {
  accessToken: string | null;
  user: User | null;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  clear: () => void;
}

// Access token lives in memory only; the refresh token is an HttpOnly cookie.
export const useAuth = create<AuthState>()((set) => ({
  accessToken: null,
  user: null,
  setSession: (accessToken, user) => set({ accessToken, user }),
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

export async function logout() {
  try {
    await api.post('/auth/logout');
  } catch {
    // Local session is cleared regardless of server result.
  }
  useAuth.getState().clear();
}
