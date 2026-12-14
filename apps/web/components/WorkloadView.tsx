'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { format } from 'date-fns';
import {
  PRIORITIES,
  PRIORITY_LABEL,
  actionErrorMessage,
  api,
  dueStatus,
  type User,
  type Workload,
  type WorkloadCard,
  type WorkloadLevel,
} from '@taskboard/ui';
import { qk, useInvalidate, useWorkload, useWorkloadCards, useWorkspaces } from '@/lib/queries';
import { Avatar, EmptyState, ErrorState, Modal, Skeleton } from './ui';
import s from '@/app/(app)/pages.module.scss';

type Scope = 'board' | 'workspace';

const LEVEL: Record<WorkloadLevel, { label: string; badge: string }> = {
  NONE: { label: 'Chưa có việc', badge: '' },
  LOW: { label: 'Thấp', badge: 'badge-info' },
  NORMAL: { label: 'Bình thường', badge: 'badge-success' },
  HIGH: { label: 'Nguy cơ quá tải', badge: 'badge-danger' },
};

/** null = cards without assignee */
type Selection = { member: User | null };

export function WorkloadView({ scope, id }: { scope: Scope; id: string }) {
  const { data, isLoading, error, refetch } = useWorkload(scope, id);
  const { data: workspaces } = useWorkspaces();
  const role = scope === 'workspace' ? workspaces?.find((w) => w.id === id)?.role : undefined;
  const [selected, setSelected] = useState<Selection | null>(null);

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>Khối lượng công việc {scope === 'board' ? 'của bảng' : 'của không gian'}</h1>
        <Link href={scope === 'board' ? `/b/${id}` : `/w/${id}`} className="btn">
          Quay lại
        </Link>
      </div>
      {isLoading ? (
        <div aria-busy="true">
          <div className={s.kpis}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={96} />
            ))}
          </div>
          <Skeleton height={240} />
        </div>
      ) : error || !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <div className={s.kpis}>
            <div className={s.kpi}>
              <span>Thẻ đã giao</span>
              <strong>{data.summary.assigned}</strong>
            </div>
            <div className={s.kpi}>
              <span>Chưa có người phụ trách</span>
              <strong>{data.summary.unassigned}</strong>
              <button type="button" className="btn btn-sm" disabled={data.summary.unassigned === 0} onClick={() => setSelected({ member: null })}>
                Xem và phân công
              </button>
            </div>
            <div className={s.kpi}>
              <span>Thành viên</span>
              <strong>{data.summary.members}</strong>
            </div>
            <div className={clsx(s.kpi, data.summary.overloaded > 0 && s.kpiDanger)}>
              <span>Nguy cơ quá tải</span>
              <strong>{data.summary.overloaded}</strong>
            </div>
          </div>

          <section className={s.panel} aria-labelledby="wl-members">
            <h2 id="wl-members">Theo thành viên</h2>
            <MembersTable data={data} onSelect={(member) => setSelected({ member })} />
            <p className={clsx('muted', s.note)}>
              Mức tải tính trên thẻ chưa hoàn thành: từ 1 đến {data.thresholds.low} là thấp, đến {data.thresholds.high} là bình thường, trên {data.thresholds.high} là
              nguy cơ quá tải. Thẻ giao cho nhiều người được tính cho từng người.
            </p>
          </section>

          {(role === 'OWNER' || role === 'ADMIN') && <ThresholdForm workspaceId={id} thresholds={data.thresholds} />}
          {selected && <CardsModal scope={scope} id={id} member={selected.member} members={data.members.map((m) => m.user)} onClose={() => setSelected(null)} />}
        </>
      )}
    </div>
  );
}

function MembersTable({ data, onSelect }: { data: Workload; onSelect: (u: User) => void }) {
  return (
    <div className={s.tableWrap}>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Thành viên</th>
            <th scope="col">Tổng</th>
            <th scope="col">Hoàn thành</th>
            <th scope="col">Đang làm</th>
            <th scope="col">Quá hạn</th>
            <th scope="col">Theo ưu tiên</th>
            <th scope="col">Mức tải</th>
            <th scope="col">
              <span className="visually-hidden">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {data.members.map((m) => (
            <tr key={m.user.id}>
              <td>
                <span className={s.person}>
                  <Avatar name={m.user.fullName} url={m.user.avatarUrl} />
                  {m.user.fullName}
                </span>
              </td>
              <td>{m.total}</td>
              <td>{m.done}</td>
              <td>{m.inProgress}</td>
              <td className={m.overdue > 0 ? s.overdue : undefined}>{m.overdue}</td>
              <td>
                {PRIORITIES.filter((p) => m.byPriority[p] > 0)
                  .map((p) => `${PRIORITY_LABEL[p]}: ${m.byPriority[p]}`)
                  .join(', ') || '-'}
              </td>
              <td>
                <span className={clsx('badge', LEVEL[m.level].badge)}>{LEVEL[m.level].label}</span>
              </td>
              <td>
                <button type="button" className="btn btn-sm" disabled={m.total === 0} aria-label={`Xem thẻ của ${m.user.fullName}`} onClick={() => onSelect(m.user)}>
                  Xem thẻ
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ThresholdForm({ workspaceId, thresholds }: { workspaceId: string; thresholds: Workload['thresholds'] }) {
  const invalidate = useInvalidate();
  const [low, setLow] = useState(String(thresholds.low));
  const [high, setHigh] = useState(String(thresholds.high));
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    setLow(String(thresholds.low));
    setHigh(String(thresholds.high));
  }, [thresholds.low, thresholds.high]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = { low: Number(low), high: Number(high) };
    if (!Number.isInteger(body.low) || !Number.isInteger(body.high) || body.low < 1 || body.high <= body.low || body.high > 1000) {
      return setMsg({ type: 'error', text: 'Nhập số nguyên từ 1 đến 1000, ngưỡng bình thường phải lớn hơn ngưỡng thấp.' });
    }
    try {
      await api.put(`/workspaces/${workspaceId}/workload-thresholds`, body);
      // Boards of this workspace use the same thresholds.
      await invalidate(qk.workload('workspace', workspaceId), ['board']);
      setMsg({ type: 'success', text: 'Đã lưu ngưỡng.' });
    } catch (err) {
      setMsg({ type: 'error', text: actionErrorMessage(err) });
    }
  }

  return (
    <section className={s.panel} aria-labelledby="wl-thresholds">
      <h2 id="wl-thresholds">Ngưỡng cảnh báo</h2>
      {msg && (
        <div className={`alert alert-${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>
          {msg.text}
        </div>
      )}
      <form className={s.inline} onSubmit={save} noValidate>
        <div className="field">
          <label htmlFor="wl-low">Thấp: tối đa (thẻ)</label>
          <input id="wl-low" type="number" min={1} className="input" value={low} onChange={(e) => setLow(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="wl-high">Bình thường: tối đa (thẻ)</label>
          <input id="wl-high" type="number" min={2} className="input" value={high} onChange={(e) => setHigh(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">
          Lưu
        </button>
      </form>
    </section>
  );
}

function CardsModal({ scope, id, member, members, onClose }: { scope: Scope; id: string; member: User | null; members: User[]; onClose: () => void }) {
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch } = useWorkloadCards(scope, id, member?.id ?? 'none');
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState('');

  async function assign(card: WorkloadCard, userId: string) {
    setBusy(card.id);
    setFailure('');
    try {
      // Add first: if removing fails the card is shared rather than left without anyone.
      await api.post(`/cards/${card.id}/members`, { userId });
      if (member) await api.del(`/cards/${card.id}/members/${member.id}`);
    } catch (err) {
      setFailure(actionErrorMessage(err));
    } finally {
      await invalidate(qk.workload(scope, id), qk.board(card.board.id), qk.card(card.id));
      setBusy(null);
    }
  }

  return (
    <Modal size="lg" title={member ? `Thẻ của ${member.fullName}` : 'Thẻ chưa có người phụ trách'} onClose={onClose}>
      {failure && (
        <div className="alert alert-error" role="alert">
          {failure}
        </div>
      )}
      {isLoading ? (
        <Skeleton height={120} />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="Không còn thẻ nào" />
      ) : (
        <ul className={s.plainList}>
          {data.map((c) => {
            const overdue = dueStatus(c.dueDate, c.list.isDone) === 'overdue';
            return (
              <li key={c.id} className={s.memberRow}>
                <div className={s.memberInfo}>
                  <Link href={`/b/${c.board.id}?card=${c.id}`}>{c.title}</Link>
                  <div className="muted">
                    {scope === 'workspace' && `${c.board.name} - `}
                    {c.list.name} - {PRIORITY_LABEL[c.priority]}
                    {c.dueDate && (
                      <span className={overdue ? s.overdue : undefined}>
                        {' '}
                        - Hạn {format(new Date(c.dueDate), 'dd/MM/yyyy HH:mm')}
                        {overdue && ' (quá hạn)'}
                      </span>
                    )}
                  </div>
                </div>
                <select
                  className={`select ${s.roleSelect}`}
                  aria-label={`${member ? 'Chuyển' : 'Giao'} thẻ ${c.title} cho`}
                  value=""
                  disabled={busy !== null}
                  onChange={(e) => assign(c, e.target.value)}
                >
                  <option value="">{busy === c.id ? 'Đang lưu...' : member ? 'Chuyển cho...' : 'Giao cho...'}</option>
                  {members
                    .filter((m) => !c.memberIds.includes(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                </select>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
