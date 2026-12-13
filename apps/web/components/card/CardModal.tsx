'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { PRIORITIES, PRIORITY_LABEL, actionErrorMessage, api, type BoardDetail, type CardDetail, type Priority } from '@taskboard/ui';
import { qk, useCard, useInvalidate } from '@/lib/queries';
import { ActivityList } from '../ActivityList';
import { ErrorState, Modal, Skeleton } from '../ui';
import { AttachmentsSection, ChecklistsSection, CommentsSection, type Run } from './CardSections';
import s from './card.module.scss';

const toLocalInput = (iso: string | null) => (iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : '');

export function CardModal({ cardId, board, onClose }: { cardId: string; board: BoardDetail; onClose: () => void }) {
  const { data: card, isLoading, error, refetch } = useCard(cardId);
  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const [actionError, setActionError] = useState('');

  const run: Run = async (fn, removed = false) => {
    let gone = false;
    setActionError('');
    try {
      await fn();
      gone = removed;
      return true;
    } catch (err) {
      setActionError(actionErrorMessage(err));
      return false;
    } finally {
      // A deleted card would answer 404: mark it stale without refetching.
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.card(cardId), refetchType: gone ? 'none' : 'active' }),
        invalidate(qk.board(board.id)),
      ]);
    }
  };

  return (
    <Modal title="Chi tiết thẻ" onClose={onClose} size="lg">
      {isLoading ? (
        <div aria-busy="true">
          <Skeleton height={32} style={{ marginBottom: 16 }} />
          <Skeleton height={96} style={{ marginBottom: 16 }} />
          <Skeleton height={160} />
        </div>
      ) : error || !card ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          {actionError && (
            <div className="alert alert-error" role="alert">
              {actionError}
            </div>
          )}
          <CardBody card={card} board={board} run={run} onClose={onClose} />
        </>
      )}
    </Modal>
  );
}

function CardBody({ card, board, run, onClose }: { card: CardDetail; board: BoardDetail; run: Run; onClose: () => void }) {
  const [title, setTitle] = useState(card.title);
  const [descEditing, setDescEditing] = useState(false);
  const [desc, setDesc] = useState(card.description ?? '');
  const [due, setDue] = useState(toLocalInput(card.dueDate));
  const [moveTo, setMoveTo] = useState(card.listId);
  const listName = board.lists.find((l) => l.id === card.listId)?.name ?? '';
  const memberIds = new Set(card.members.map((m) => m.id));
  const labelIds = new Set(card.labels.map((l) => l.id));

  useEffect(() => setTitle(card.title), [card.title]);
  useEffect(() => setDue(toLocalInput(card.dueDate)), [card.dueDate]);
  useEffect(() => setMoveTo(card.listId), [card.listId]);

  const patch = (body: Record<string, unknown>) => run(() => api.patch(`/cards/${card.id}`, body));

  async function move() {
    if (moveTo === card.listId) return;
    const target = board.lists.find((l) => l.id === moveTo);
    const last = target?.cards.filter((c) => c.id !== card.id).at(-1);
    await run(() => api.patch(`/cards/${card.id}/move`, { toListId: moveTo, prevId: last?.id }));
  }

  return (
    <div className={s.layout}>
      <div>
        <label htmlFor="card-title" className="visually-hidden">
          Tiêu đề thẻ
        </label>
        <input
          id="card-title"
          className={`input ${s.titleInput}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => (title.trim() && title.trim() !== card.title ? patch({ title: title.trim() }) : setTitle(card.title))}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <p className={s.inList}>Trong danh sách: {listName}</p>

        <section className={s.section} aria-labelledby="sec-desc">
          <div className={s.sectionHead}>
            <h3 id="sec-desc">Mô tả</h3>
            {!descEditing && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setDesc(card.description ?? '');
                  setDescEditing(true);
                }}
              >
                Chỉnh sửa
              </button>
            )}
          </div>
          {descEditing ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await patch({ description: desc.trim() ? desc : null })) setDescEditing(false);
              }}
            >
              <textarea name="card-description" className="textarea" aria-label="Mô tả" value={desc} onChange={(e) => setDesc(e.target.value)} autoFocus />
              <div className={s.row}>
                <button type="submit" className="btn btn-primary btn-sm">
                  Lưu
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setDescEditing(false)}>
                  Hủy
                </button>
              </div>
            </form>
          ) : (
            <div className={s.description}>{card.description || <span className="muted">Thêm mô tả chi tiết hơn...</span>}</div>
          )}
        </section>

        <ChecklistsSection card={card} run={run} />
        <AttachmentsSection card={card} run={run} isBoardAdmin={board.myRole === 'ADMIN'} />
        <CommentsSection card={card} run={run} />
        <section className={s.section} aria-labelledby="sec-activity">
          <div className={s.sectionHead}>
            <h3 id="sec-activity">Hoạt động</h3>
          </div>
          <ActivityList scope="card" id={card.id} />
        </section>
      </div>

      <aside className={s.side} aria-label="Thuộc tính thẻ">
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>
            <h3>Thành viên</h3>
          </legend>
          <ul className={s.checkList}>
            {board.members.map((m) => (
              <li key={m.userId}>
                <label className={s.checkOption}>
                  <input
                    type="checkbox"
                    name="card-members"
                    checked={memberIds.has(m.userId)}
                    onChange={(e) =>
                      run(() =>
                        e.target.checked ? api.post(`/cards/${card.id}/members`, { userId: m.userId }) : api.del(`/cards/${card.id}/members/${m.userId}`),
                      )
                    }
                  />
                  {m.fullName}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>
            <h3>Nhãn</h3>
          </legend>
          {board.labels.length === 0 && <p className={s.small}>Chưa có nhãn. Tạo trong mục &quot;Nhãn&quot; của bảng.</p>}
          <ul className={s.checkList}>
            {board.labels.map((l) => (
              <li key={l.id}>
                <label className={s.checkOption}>
                  <input
                    type="checkbox"
                    name="card-labels"
                    checked={labelIds.has(l.id)}
                    onChange={(e) =>
                      run(() => (e.target.checked ? api.post(`/cards/${card.id}/labels`, { labelId: l.id }) : api.del(`/cards/${card.id}/labels/${l.id}`)))
                    }
                  />
                  <span className={s.chip} style={{ background: l.color }}>
                    {l.name}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div className="field">
          <label htmlFor="card-due">
            <h3 style={{ margin: 0 }}>Hạn chót</h3>
          </label>
          <input id="card-due" type="datetime-local" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className={s.row}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={due === toLocalInput(card.dueDate)}
              onClick={() => patch({ dueDate: due ? new Date(due).toISOString() : null })}
            >
              Lưu
            </button>
            {card.dueDate && (
              <button type="button" className="btn btn-sm" onClick={() => patch({ dueDate: null })}>
                Xóa hạn
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="card-prio">
            <h3 style={{ margin: 0 }}>Độ ưu tiên</h3>
          </label>
          <select id="card-prio" className="select" value={card.priority} onChange={(e) => patch({ priority: e.target.value as Priority })}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="card-move">
            <h3 style={{ margin: 0 }}>Di chuyển</h3>
          </label>
          <select id="card-move" className="select" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
            {board.lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" disabled={moveTo === card.listId} onClick={move}>
            Di chuyển
          </button>
        </div>

        <div>
          <h3>Thao tác</h3>
          <div className={s.row}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                if (await run(() => api.patch(`/cards/${card.id}/archive`, { isArchived: true }))) onClose();
              }}
            >
              Lưu trữ
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={async () => {
                if (window.confirm(`Xóa vĩnh viễn thẻ "${card.title}"?`) && (await run(() => api.del(`/cards/${card.id}`), true))) onClose();
              }}
            >
              Xóa thẻ
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
