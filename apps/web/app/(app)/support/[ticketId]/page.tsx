'use client';

import { useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { format } from 'date-fns';
import { PRIORITY_LABEL, TICKET_TYPE_LABEL, actionErrorMessage, api, useAuth } from '@taskboard/ui';
import { FilePicker, TicketFiles, TicketStatusBadge, tooLarge, uploadTicketFiles } from '@/components/support';
import { ErrorState, Skeleton } from '@/components/ui';
import { qk, useInvalidate, useTicket } from '@/lib/queries';
import s from '../../pages.module.scss';

const fmt = (d: string) => format(new Date(d), 'dd/MM/yyyy HH:mm');

export default function TicketPage({ params }: { params: { ticketId: string } }) {
  const id = params.ticketId;
  const me = useAuth((st) => st.user);
  const invalidate = useInvalidate();
  const { data: t, isLoading, error, refetch } = useTicket(id);
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [pickerKey, setPickerKey] = useState(0);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  if (isLoading) {
    return (
      <div className={s.container} aria-busy="true">
        <Skeleton height={320} />
      </div>
    );
  }
  if (error || !t) return <ErrorState error={error} onRetry={() => refetch()} />;

  async function reply(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return setFailure('Vui lòng nhập nội dung.');
    const big = tooLarge(files);
    if (big) return setFailure(`Tệp "${big.name}" vượt quá 10 MB.`);
    setBusy(true);
    setFailure('');
    try {
      const message = await api.post<{ id: string }>(`/support/tickets/${id}/messages`, { content: content.trim() });
      setContent('');
      const failed = await uploadTicketFiles(id, files, message.id);
      if (failed.length) setFailure(`Đã gửi phản hồi nhưng không tải lên được: ${failed.join(', ')}`);
      setFiles([]);
      setPickerKey((k) => k + 1);
    } catch (err) {
      setFailure(actionErrorMessage(err));
    } finally {
      await invalidate(qk.support);
      setBusy(false);
    }
  }

  return (
    <div className={s.container}>
      <div className={s.pageHeader}>
        <h1>
          #{t.code} {t.title}
        </h1>
        <Link href="/support" className="btn">
          Quay lại
        </Link>
      </div>
      <section className={s.panel} aria-label="Nội dung yêu cầu">
        <p>
          <TicketStatusBadge status={t.status} /> <span className="muted">{`${TICKET_TYPE_LABEL[t.type]} - Ưu tiên ${PRIORITY_LABEL[t.priority]} - Gửi ${fmt(t.createdAt)}`}</span>
        </p>
        <p className={s.prose}>{t.description}</p>
        <TicketFiles files={t.attachments} />
      </section>
      <section className={s.panel} aria-labelledby="t-thread">
        <h2 id="t-thread">Trao đổi</h2>
        {t.messages.length === 0 && <p className="muted">Chưa có phản hồi nào.</p>}
        {t.messages.map((m) => (
          <article key={m.id} className={clsx(s.message, m.author.id === me?.id && s.messageMine)}>
            <header>
              <strong>{m.isStaff ? `${m.author.fullName} (Hỗ trợ)` : m.author.fullName}</strong>
              <span>{fmt(m.createdAt)}</span>
            </header>
            <p className={s.prose}>{m.content}</p>
            <TicketFiles files={m.attachments} />
          </article>
        ))}
        <form onSubmit={reply} noValidate>
          {failure && (
            <div className="alert alert-error" role="alert">
              {failure}
            </div>
          )}
          <div className="field">
            <label htmlFor="t-reply">{t.status === 'RESOLVED' ? 'Gửi thêm phản hồi (yêu cầu sẽ được mở lại)' : 'Phản hồi'}</label>
            <textarea id="t-reply" className="textarea" maxLength={5000} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <FilePicker key={pickerKey} id="t-reply-files" onChange={setFiles} />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Đang gửi...' : 'Gửi'}
          </button>
        </form>
      </section>
    </div>
  );
}
