import { useEffect, useState } from 'react';
import { restoreSession, useAuth } from '@taskboard/ui';

export type SessionStatus = 'checking' | 'authed' | 'guest';

export function useSession(): SessionStatus {
  const token = useAuth((s) => s.accessToken);
  const [checked, setChecked] = useState(!!token);

  useEffect(() => {
    if (useAuth.getState().accessToken) return;
    let alive = true;
    restoreSession().finally(() => {
      if (alive) setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (token) return 'authed';
  return checked ? 'guest' : 'checking';
}
