'use client';

import { useEffect, useState } from 'react';
import { api, useAuth } from '@taskboard/ui';

export type SessionStatus = 'checking' | 'authed' | 'guest';

/** Silent renew on mount: restores the session from the HttpOnly refresh cookie. */
export function useSession(): SessionStatus {
  const token = useAuth((s) => s.accessToken);
  const [checked, setChecked] = useState(!!token);

  useEffect(() => {
    if (useAuth.getState().accessToken) return;
    let alive = true;
    api
      .renew()
      .catch(() => undefined)
      .finally(() => {
        if (alive) setChecked(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (token) return 'authed';
  return checked ? 'guest' : 'checking';
}

export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}
