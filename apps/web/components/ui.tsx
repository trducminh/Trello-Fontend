'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import clsx from 'clsx';
import { errorMessage, initials } from '@taskboard/ui';
import s from './ui.module.scss';

export function Logo({ light, href = '/dashboard' }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className={clsx(s.logo, light && s.logoLight)} aria-label="TaskBoard - trang chủ">
      <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#0065FF" />
        <rect x="7" y="7" width="7" height="16" rx="1.5" fill="#fff" />
        <rect x="18" y="7" width="7" height="10" rx="1.5" fill="#fff" />
      </svg>
      TaskBoard
    </Link>
  );
}

export function Avatar({ name, url, size }: { name: string; url?: string | null; size?: 'lg' }) {
  return (
    <span className={clsx('avatar', size === 'lg' && 'avatar-lg')} title={name}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={name} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  size,
}: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'lg';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, []);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className={s.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={clsx(s.dialog, size === 'lg' && s.lg)}>
        <div className={s.dialogHeader}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className={s.closeBtn} onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className={s.dialogBody}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Spinner({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <div className={s.center} role="status">
      <span className={s.spinner} aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className={s.state} role="alert">
      <span className={s.stateTitle}>Đã xảy ra lỗi</span>
      <span>{errorMessage(error)}</span>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className={s.state}>
      <span className={s.stateTitle}>{title}</span>
      {children}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 16, style }: { width?: number | string; height?: number | string; style?: React.CSSProperties }) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

/** Closes a popover on outside click or Escape. */
export function useDismiss(open: boolean, wrap: React.RefObject<HTMLElement>, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, wrap]);
}

export interface MenuItem {
  label: string;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
}

export function Dropdown({
  trigger,
  label,
  items,
  header,
  align = 'right',
  triggerClassName,
}: {
  trigger: React.ReactNode;
  label: string;
  items: MenuItem[];
  header?: React.ReactNode;
  align?: 'left' | 'right';
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useDismiss(open, wrap, () => setOpen(false));

  return (
    <div className={s.menuWrap} ref={wrap}>
      <button
        type="button"
        className={triggerClassName ?? 'btn btn-ghost'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger}
      </button>
      {open && (
        <div id={menuId} role="menu" className={clsx(s.menu, align === 'left' && s.menuLeft)}>
          {header}
          {items.map((it) =>
            it.href ? (
              <Link key={it.label} role="menuitem" href={it.href} className={s.menuItem} onClick={() => setOpen(false)}>
                {it.label}
              </Link>
            ) : (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                className={clsx(s.menuItem, it.danger && s.menuDanger)}
                onClick={() => {
                  setOpen(false);
                  it.onSelect?.();
                }}
              >
                {it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export const menuStyles = s;
