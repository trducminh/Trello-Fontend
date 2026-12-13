'use client';

import Link from 'next/link';
import { useToasts } from '@/lib/toast';
import s from './shell.module.scss';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className={s.toaster} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={s.toast}>
          {t.href ? (
            <Link href={t.href} className={s.toastText} onClick={() => dismiss(t.id)}>
              {t.text}
            </Link>
          ) : (
            <span className={s.toastText}>{t.text}</span>
          )}
          <button type="button" className={s.toastClose} onClick={() => dismiss(t.id)} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
