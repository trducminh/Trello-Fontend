import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MAX_UPLOAD_BYTES,
  PRIORITY_LABEL,
  TICKET_STATUS_BADGE,
  TICKET_STATUS_LABEL,
  TICKET_TYPE_LABEL,
  api,
  downloadBlob,
  errorMessage,
  formatBytes,
  type Priority,
  type TicketAttachment,
  type TicketDetail,
  type TicketStatus,
} from '@taskboard/ui';
import { fmtTime } from '../dates';
import s from '../admin.module.scss';

const STAFF_STATUSES: TicketStatus[] = ['IN_PROGRESS', 'WAITING', 'RESOLVED'];

export function TicketDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const { data: t, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'support', 'ticket', id],
    queryFn: () => api.get<TicketDetail>(`/support/tickets/${id}`),
    refetchInterval: 30_000,
  });
  const [content, setContent] = useState('');
  const [replyStatus, setReplyStatus] = useState<TicketStatus | ''>('');
  const [files, setFiles] = useState<File[]>([]);
  const [pickerKey, setPickerKey] = useState(0);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  if (isLoading) return <span className="skeleton" style={{ height: 320 }} />;
  if (!t) {
    return (
      <div className="alert alert-error" role="alert">
        {errorMessage(error)}{' '}
        <button type="button" className="btn btn-sm" onClick={() => refetch()}>
          Thử lại
        </button>
      </div>
    );
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailure('');
    try {
      await action();
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      await qc.invalidateQueries({ queryKey: ['admin', 'support'] });
      setBusy(false);
    }
  }

  const update = (body: { status?: TicketStatus; priority?: Priority }) =>
    run(async () => {
      await api.patch(`/admin/support/tickets/${id}`, body);
    });

  function reply(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return setFailure('Vui lòng nhập nội dung.');
    const big = files.find((f) => f.size > MAX_UPLOAD_BYTES);
    if (big) return setFailure(`Tệp "${big.name}" vượt quá 10 MB.`);
    run(async () => {
      const message = await api.post<{ id: string }>(`/support/tickets/${id}/messages`, { content: content.trim(), ...(replyStatus && { status: replyStatus }) });
      setContent('');
      setReplyStatus('');
      const failed: string[] = [];
      for (const file of files) {
        const body = new FormData();
        body.append('file', file);
        await api.post(`/support/tickets/${id}/attachments?messageId=${message.id}`, body).catch(() => failed.push(file.name));
      }
      setFiles([]);
      setPickerKey((k) => k + 1);
      if (failed.length) setFailure(`Đã gửi phản hồi nhưng không tải lên được: ${failed.join(', ')}`);
    });
  }

  const download = (f: TicketAttachment) =>
    api
      .blob(`/support/attachments/${f.id}/download`)
      .then((b) => downloadBlob(b, f.fileName))
      .catch((err) => setFailure(errorMessage(err)));
  const fileList = (list: TicketAttachment[]) =>
    list.length > 0 && (
      <div className={s.filters}>
        {list.map((f) => (
          <button key={f.id} type="button" className="btn btn-sm" onClick={() => download(f)}>
            Tải {f.fileName} ({formatBytes(f.size)})
          </button>
        ))}
      </div>
    );

  return (
    <>
      <div className={s.header}>
        <h1>
          #{t.code} {t.title}
        </h1>
        <Link to="/support" className="btn">
          Quay lại
        </Link>
      </div>
      {failure && (
        <div className="alert alert-error" role="alert">
          {failure}
        </div>
      )}
      <section className={s.panel} aria-label="Nội dung yêu cầu">
        <p>
          <span className={`badge ${TICKET_STATUS_BADGE[t.status]}`}>{TICKET_STATUS_LABEL[t.status]}</span>{' '}
          <span className="muted">
            {TICKET_TYPE_LABEL[t.type]} - Gửi {fmtTime(t.createdAt)} bởi <Link to={`/users/${t.user.id}`}>{t.user.fullName}</Link> ({t.user.email})
            {t.assignee && ` - Xử lý: ${t.assignee.fullName}`}
            {t.resolvedAt && ` - Giải quyết ${fmtTime(t.resolvedAt)}`}
          </span>
        </p>
        <p className={s.prose}>{t.description}</p>
        {fileList(t.attachments)}
        <div className={s.filters}>
          <label>
            Trạng thái{' '}
            <select className="select" value={t.status} disabled={busy} onChange={(e) => update({ status: e.target.value as TicketStatus })}>
              {t.status === 'PENDING' && <option value="PENDING">{TICKET_STATUS_LABEL.PENDING}</option>}
              {STAFF_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {TICKET_STATUS_LABEL[st]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ưu tiên{' '}
            <select className="select" value={t.priority} disabled={busy} onChange={(e) => update({ priority: e.target.value as Priority })}>
              {Object.entries(PRIORITY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className={s.panel} aria-labelledby="t-thread">
        <h2 id="t-thread">Trao đổi</h2>
        {t.messages.length === 0 && <p className="muted">Chưa có phản hồi nào.</p>}
        {t.messages.map((m) => (
          <article key={m.id} className={m.isStaff ? s.messageStaff : s.message}>
            <strong>
              {m.author.fullName}
              {m.isStaff && ' (Hỗ trợ)'}
            </strong>{' '}
            <span className="muted">{fmtTime(m.createdAt)}</span>
            <p className={s.prose}>{m.content}</p>
            {fileList(m.attachments)}
          </article>
        ))}
        <form onSubmit={reply} noValidate>
          <div className="field">
            <label htmlFor="t-reply">Phản hồi</label>
            <textarea id="t-reply" className="textarea" maxLength={5000} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="t-files">Tệp đính kèm (tối đa 10 MB mỗi tệp)</label>
            <input key={pickerKey} id="t-files" type="file" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          </div>
          <div className="field">
            <label htmlFor="t-status">Trạng thái sau khi gửi</label>
            <select id="t-status" className="select" value={replyStatus} onChange={(e) => setReplyStatus(e.target.value as TicketStatus | '')}>
              <option value="">Tự động</option>
              {STAFF_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {TICKET_STATUS_LABEL[st]}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Đang gửi...' : 'Gửi phản hồi'}
          </button>
        </form>
      </section>
    </>
  );
}
