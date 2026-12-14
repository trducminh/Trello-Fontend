'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
  PRIORITIES,
  PRIORITY_LABEL,
  TICKET_STATUS_LABEL,
  TICKET_TYPE_LABEL,
  actionErrorMessage,
  api,
  type Priority,
  type Ticket,
  type TicketStatus,
  type TicketType,
} from '@taskboard/ui';
import { FilePicker, TicketStatusBadge, tooLarge, uploadTicketFiles } from '@/components/support';
import { EmptyState, ErrorState, Modal, Skeleton } from '@/components/ui';
import { TICKET_PAGE_SIZE, qk, useInvalidate, useTickets } from '@/lib/queries';
import { showToast } from '@/lib/toast';
import s from '../pages.module.scss';

export default function SupportPage() {
  const [status, setStatus] = useState<TicketStatus | ''>('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data, isLoading, error, refetch } = useTickets(status, page);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / TICKET_PAGE_SIZE));

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>Yêu cầu hỗ trợ</h1>
        <div className={s.actions}>
          <select
            className={`select ${s.roleSelect}`}
            aria-label="Lọc theo trạng thái"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as TicketStatus | '');
              setPage(1);
            }}
          >
            <option value="">Mọi trạng thái</option>
            {Object.entries(TICKET_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            + Gửi yêu cầu
          </button>
        </div>
      </div>
      {isLoading ? (
        <Skeleton height={240} />
      ) : error || !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title={status ? 'Không có yêu cầu nào ở trạng thái này' : 'Bạn chưa gửi yêu cầu hỗ trợ nào'} />
      ) : (
        <div className={s.tableWrap}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Mã</th>
                <th scope="col">Tiêu đề</th>
                <th scope="col">Loại</th>
                <th scope="col">Ưu tiên</th>
                <th scope="col">Ngày gửi</th>
                <th scope="col">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((t) => (
                <tr key={t.id}>
                  <td>#{t.code}</td>
                  <td>
                    <Link href={`/support/${t.id}`}>{t.title}</Link>
                  </td>
                  <td>{TICKET_TYPE_LABEL[t.type]}</td>
                  <td>{PRIORITY_LABEL[t.priority]}</td>
                  <td>{format(new Date(t.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                  <td>
                    <TicketStatusBadge status={t.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className={s.actions} aria-label="Phân trang" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Trước
          </button>
          <span>
            Trang {page}/{pages}
          </span>
          <button type="button" className="btn btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Sau
          </button>
        </nav>
      )}
      {creating && <CreateTicketModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function CreateTicketModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TicketType>('TECHNICAL');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return setError('Vui lòng nhập tiêu đề và mô tả.');
    const big = tooLarge(files);
    if (big) return setError(`Tệp "${big.name}" vượt quá 10 MB.`);
    setBusy(true);
    setError('');
    try {
      const ticket = await api.post<Ticket>('/support/tickets', { title: title.trim(), type, priority, description: description.trim() });
      const failed = await uploadTicketFiles(ticket.id, files);
      if (failed.length) showToast(`Đã gửi yêu cầu nhưng không tải lên được: ${failed.join(', ')}`);
      await invalidate(qk.support);
      router.push(`/support/${ticket.id}`);
    } catch (err) {
      setError(actionErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Gửi yêu cầu hỗ trợ" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="t-title">Tiêu đề</label>
          <input id="t-title" className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </div>
        <div className="field">
          <label htmlFor="t-type">Loại yêu cầu</label>
          <select id="t-type" className="select" value={type} onChange={(e) => setType(e.target.value as TicketType)}>
            {Object.entries(TICKET_TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="t-priority">Mức độ ưu tiên</label>
          <select id="t-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="t-desc">Mô tả</label>
          <textarea id="t-desc" className="textarea" maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <FilePicker id="t-files" onChange={setFiles} />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Đang gửi...' : 'Gửi yêu cầu'}
        </button>
      </form>
    </Modal>
  );
}
