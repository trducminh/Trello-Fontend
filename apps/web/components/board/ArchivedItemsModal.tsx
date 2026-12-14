'use client';

import { useState } from 'react';
import { api } from '@taskboard/ui';
import { useArchivedItems } from '@/lib/queries';
import { EmptyState, ErrorState, Modal, Spinner } from '../ui';
import s from './board.module.scss';

export function ArchivedItemsModal({
  boardId,
  run,
  onClose,
}: {
  boardId: string;
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  onClose: () => void;
}) {
  const { data, error, refetch } = useArchivedItems(boardId);
  const [busy, setBusy] = useState(false);

  async function restore(kind: 'lists' | 'cards', id: string) {
    setBusy(true);
    await run(() => api.patch(`/${kind}/${id}/archive`, { isArchived: false }));
    setBusy(false);
  }

  const row = (kind: 'lists' | 'cards', id: string, name: string, note: string, blocked = false) => (
    <li key={id} className={s.archivedRow}>
      <div>
        <strong>{name}</strong>
        <div className="muted">{note}</div>
      </div>
      <button type="button" className="btn btn-sm" disabled={busy || blocked} aria-label={`Khôi phục ${name}`} onClick={() => restore(kind, id)}>
        Khôi phục
      </button>
    </li>
  );

  return (
    <Modal title="Mục đã lưu trữ" onClose={onClose}>
      {!data ? (
        error ? <ErrorState error={error} onRetry={() => refetch()} /> : <Spinner />
      ) : !data.lists.length && !data.cards.length ? (
        <EmptyState title="Không có mục nào được lưu trữ" />
      ) : (
        <>
          {data.lists.length > 0 && (
            <section>
              <h3>Danh sách</h3>
              <ul className={s.archivedItems}>{data.lists.map((l) => row('lists', l.id, l.name, `${l.cardCount} thẻ`))}</ul>
            </section>
          )}
          {data.cards.length > 0 && (
            <section>
              <h3>Thẻ</h3>
              <ul className={s.archivedItems}>
                {data.cards.map((c) =>
                  row(
                    'cards',
                    c.id,
                    c.title,
                    c.list.isArchived ? `Cần khôi phục danh sách "${c.list.name}" trước` : `Trong danh sách "${c.list.name}"`,
                    c.list.isArchived,
                  ),
                )}
              </ul>
            </section>
          )}
        </>
      )}
    </Modal>
  );
}
