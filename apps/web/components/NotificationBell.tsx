'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { format } from 'date-fns';
import { api, errorMessage, type Notification } from '@taskboard/ui';
import { notificationHref, notificationText } from '@/lib/notificationText';
import { qk, useInvalidate, useNotifications, useUnreadCount } from '@/lib/queries';
import { showToast } from '@/lib/toast';
import { ErrorState, Skeleton, useDismiss } from './ui';
import s from './shell.module.scss';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const { data: unread = 0 } = useUnreadCount();
  useDismiss(open, wrap, () => setOpen(false));

  return (
    <div ref={wrap} className={s.bellWrap}>
      <button
        type="button"
        className={s.bell}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className={s.badge} aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && <NotificationPanel unread={unread} onClose={() => setOpen(false)} />}
    </div>
  );
}

function NotificationPanel({ unread, onClose }: { unread: number; onClose: () => void }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useNotifications();
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  async function update(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      await invalidate(qk.notifications);
    }
  }

  function openItem(n: Notification) {
    if (!n.readAt) void update(() => api.patch(`/notifications/${n.id}/read`));
    onClose();
    router.push(notificationHref(n));
  }

  return (
    <div className={s.panel} role="dialog" aria-label="Thông báo">
      <div className={s.panelHead}>
        <h2>Thông báo</h2>
        <button type="button" className="btn btn-sm" disabled={unread === 0} onClick={() => update(() => api.post('/notifications/read-all'))}>
          Đánh dấu tất cả đã đọc
        </button>
      </div>
      {isLoading ? (
        <div className={s.panelLoading} aria-busy="true">
          <Skeleton height={40} />
          <Skeleton height={40} />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <p className={s.panelEmpty}>Bạn chưa có thông báo nào.</p>
      ) : (
        <ul className={s.panelList}>
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" className={clsx(s.notif, !n.readAt && s.notifUnread)} onClick={() => openItem(n)}>
                <span>
                  {!n.readAt && <span className="visually-hidden">Chưa đọc: </span>}
                  {notificationText(n)}
                </span>
                {n.data.excerpt && <span className={s.notifExcerpt}>{n.data.excerpt}</span>}
                <span className={s.notifMeta}>
                  {n.board?.name ?? n.ticket?.title} - {format(new Date(n.createdAt), 'dd/MM/yyyy HH:mm')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasNextPage && (
        <div className={s.panelMore}>
          <button type="button" className="btn btn-sm" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
            {isFetchingNextPage ? 'Đang tải...' : 'Xem thêm'}
          </button>
        </div>
      )}
    </div>
  );
}
