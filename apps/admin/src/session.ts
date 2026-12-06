import { useEffect, useState } from 'react';
import { api, useAuth } from '@taskboard/ui';

export type SessionStatus = 'checking' | 'authed' | 'guest';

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
