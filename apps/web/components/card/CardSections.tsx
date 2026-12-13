'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { format } from 'date-fns';
import { MAX_UPLOAD_BYTES, api, downloadBlob, formatBytes, useAuth, type CardDetail, type Checklist } from '@taskboard/ui';
import { Avatar } from '../ui';
import s from './card.module.scss';

export type Run = (fn: () => Promise<unknown>, removed?: boolean) => Promise<boolean>;

const fmt = (d: string) => format(new Date(d), 'dd/MM/yyyy HH:mm');

function EditableText({ value, label, onSave, className }: { value: string; label: string; onSave: (v: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  if (!editing) {
    return (
      <button
        type="button"
        className={className}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        title="Nhấn để sửa"
      >
        {value}
      </button>
    );
  }
  const save = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== value) onSave(draft.trim());
  };
  return (
    <input
      name="edit-text"
      className="input"
      aria-label={label}
      value={draft}
      autoFocus
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') setEditing(false);
      }}
    />
  );
}

function AddForm({ placeholder, button, onAdd }: { placeholder: string; button: string; onAdd: (v: string) => Promise<boolean> }) {
  const [value, setValue] = useState('');
  return (
    <form
      className={s.row}
      onSubmit={async (e) => {
        e.preventDefault();
        if (value.trim() && (await onAdd(value.trim()))) setValue('');
      }}
    >
      <input name="new-entry" className="input" style={{ flex: 1, minWidth: 160 }} value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setValue(e.target.value)} />
      <button type="submit" className="btn btn-sm">
        {button}
      </button>
    </form>
  );
}

function ChecklistBlock({ checklist, run }: { checklist: Checklist; run: Run }) {
  const done = checklist.items.filter((i) => i.isCompleted).length;
  const total = checklist.items.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={s.checklist}>
      <div className={s.sectionHead}>
        <h4 style={{ margin: 0, flex: 1 }}>
          <EditableText value={checklist.title} label="Tên checklist" className={s.itemText} onSave={(title) => run(() => api.patch(`/checklists/${checklist.id}`, { title }))} />
        </h4>
        <button type="button" className="btn btn-sm" onClick={() => window.confirm(`Xóa checklist "${checklist.title}"?`) && run(() => api.del(`/checklists/${checklist.id}`))}>
          Xóa
        </button>
      </div>
      <div className={s.progress}>
        <span>{pct}%</span>
        <div className={s.progressTrack} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Tiến độ ${checklist.title}`}>
          <div className={clsx(s.progressFill, pct === 100 && s.progressDone)} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ul className={s.checkList}>
        {checklist.items.map((item) => (
          <li key={item.id} className={s.item}>
            <input
              type="checkbox"
              name="checklist-item"
              checked={item.isCompleted}
              aria-label={`Hoàn thành: ${item.content}`}
              onChange={(e) => run(() => api.patch(`/checklist-items/${item.id}`, { isCompleted: e.target.checked }))}
            />
            <EditableText
              value={item.content}
              label="Nội dung mục"
              className={clsx(s.itemText, item.isCompleted && s.itemDone)}
              onSave={(content) => run(() => api.patch(`/checklist-items/${item.id}`, { content }))}
            />
            <button type="button" className="btn btn-ghost btn-sm" aria-label={`Xóa mục ${item.content}`} onClick={() => run(() => api.del(`/checklist-items/${item.id}`))}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <AddForm placeholder="Thêm mục..." button="Thêm" onAdd={(content) => run(() => api.post(`/checklists/${checklist.id}/items`, { content }))} />
    </div>
  );
}

export function ChecklistsSection({ card, run }: { card: CardDetail; run: Run }) {
  return (
    <section className={s.section} aria-labelledby="sec-checklists">
      <h3 id="sec-checklists">Checklist</h3>
      {card.checklists.map((c) => (
        <ChecklistBlock key={c.id} checklist={c} run={run} />
      ))}
      <AddForm placeholder="Tên checklist mới" button="Thêm checklist" onAdd={(title) => run(() => api.post(`/cards/${card.id}/checklists`, { title }))} />
    </section>
  );
}

export function AttachmentsSection({ card, run, isBoardAdmin }: { card: CardDetail; run: Run; isBoardAdmin: boolean }) {
  const me = useAuth((st) => st.user);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    setError('');
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) return setError('Tệp vượt quá 10 MB.');
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    await run(() => api.post(`/cards/${card.id}/attachments`, fd));
    setBusy(false);
  }

  async function download(id: string, fileName: string) {
    setError('');
    try {
      downloadBlob(await api.blob(`/attachments/${id}/download`), fileName);
    } catch {
      setError('Không tải được tệp.');
    }
  }

  return (
    <section className={s.section} aria-labelledby="sec-attach">
      <div className={s.sectionHead}>
        <h3 id="sec-attach">Tệp đính kèm</h3>
        <label className="btn btn-sm" htmlFor="attach-file">
          {busy ? 'Đang tải lên...' : 'Tải lên'}
        </label>
        <input
          id="attach-file"
          type="file"
          className="visually-hidden"
          disabled={busy}
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {card.attachments.length === 0 ? (
        <p className={s.small}>Chưa có tệp nào.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {card.attachments.map((a) => (
            <li key={a.id} className={s.attachment}>
              <div className={s.attachmentInfo}>
                <strong>{a.fileName}</strong>
                <div className={s.small}>
                  {formatBytes(a.size)} - {a.uploadedBy.fullName} - {fmt(a.createdAt)}
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => download(a.id, a.fileName)}>
                Tải xuống
              </button>
              {(a.uploadedBy.id === me?.id || isBoardAdmin) && (
                <button type="button" className="btn btn-sm" onClick={() => window.confirm(`Xóa tệp "${a.fileName}"?`) && run(() => api.del(`/attachments/${a.id}`))}>
                  Xóa
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CommentsSection({ card, run }: { card: CardDetail; run: Run }) {
  const me = useAuth((st) => st.user);
  const [content, setContent] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  return (
    <section className={s.section} aria-labelledby="sec-comments">
      <h3 id="sec-comments">Bình luận</h3>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (content.trim() && (await run(() => api.post(`/cards/${card.id}/comments`, { content: content.trim() })))) setContent('');
        }}
      >
        <label htmlFor="new-comment" className="visually-hidden">
          Viết bình luận
        </label>
        <textarea id="new-comment" className="textarea" placeholder="Viết bình luận..." value={content} onChange={(e) => setContent(e.target.value)} style={{ minHeight: 64 }} />
        <div className={s.row}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!content.trim()}>
            Gửi
          </button>
        </div>
      </form>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {card.comments.map((c) => (
          <li key={c.id} className={s.comment}>
            <Avatar name={c.user.fullName} url={c.user.avatarUrl} />
            <div className={s.commentBody}>
              <strong>{c.user.fullName}</strong>{' '}
              <span className={s.small}>
                {fmt(c.createdAt)}
                {c.updatedAt !== c.createdAt && ' (đã sửa)'}
              </span>
              {editing === c.id ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (draft.trim() && (await run(() => api.patch(`/comments/${c.id}`, { content: draft.trim() })))) setEditing(null);
                  }}
                >
                  <textarea name="edit-comment" className="textarea" aria-label="Sửa bình luận" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus style={{ minHeight: 64 }} />
                  <div className={s.row}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Lưu
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setEditing(null)}>
                      Hủy
                    </button>
                  </div>
                </form>
              ) : (
                <p className={s.commentText}>{c.content}</p>
              )}
              {c.user.id === me?.id && editing !== c.id && (
                <div>
                  <button
                    type="button"
                    className={s.linkBtn}
                    onClick={() => {
                      setDraft(c.content);
                      setEditing(c.id);
                    }}
                  >
                    Sửa
                  </button>
                  <button type="button" className={s.linkBtn} onClick={() => window.confirm('Xóa bình luận này?') && run(() => api.del(`/comments/${c.id}`))}>
                    Xóa
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
