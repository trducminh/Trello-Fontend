'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui';
import { safeNext, useSession } from '@/lib/session';
import s from './auth.module.scss';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthSkeleton() {
  return (
    <div className={s.skeleton} aria-busy="true">
      <Skeleton height={28} width="60%" style={{ alignSelf: 'center' }} />
      <Skeleton height={40} />
      <Skeleton height={40} />
      <Skeleton height={44} />
    </div>
  );
}

/** Public auth pages: silent renew, redirect to the app if a session already exists. */
export function useGuestOnly(): boolean {
  const status = useSession();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  useEffect(() => {
    if (status === 'authed') router.replace(next);
  }, [status, next, router]);
  return status === 'guest';
}

export function Field({
  id,
  label,
  error,
  ...input
}: { id: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        {...input}
      />
      {error && (
        <span id={`${id}-err`} className="field-error">
          {error}
        </span>
      )}
    </div>
  );
}

export const linksClass = s.links;
