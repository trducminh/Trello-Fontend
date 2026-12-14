'use client';

import { MAX_UPLOAD_BYTES, TICKET_STATUS_BADGE, TICKET_STATUS_LABEL, api, downloadBlob, errorMessage, formatBytes, type TicketAttachment, type TicketStatus } from '@taskboard/ui';
import { showToast } from '@/lib/toast';
import s from '@/app/(app)/pages.module.scss';

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge ${TICKET_STATUS_BADGE[status]}`}>{TICKET_STATUS_LABEL[status]}</span>;
}

export function TicketFiles({ files }: { files: TicketAttachment[] }) {
  if (files.length === 0) return null;
  async function download(f: TicketAttachment) {
    try {
      downloadBlob(await api.blob(`/support/attachments/${f.id}/download`), f.fileName);
    } catch (err) {
      showToast(errorMessage(err));
    }
  }
  return (
    <div className={s.files}>
      {files.map((f) => (
        <button key={f.id} type="button" className="btn btn-sm" onClick={() => download(f)}>
          Tải {f.fileName} ({formatBytes(f.size)})
        </button>
      ))}
    </div>
  );
}

export function FilePicker({ id, onChange }: { id: string; onChange: (files: File[]) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>Tệp đính kèm (tối đa 10 MB mỗi tệp)</label>
      <input id={id} type="file" multiple onChange={(e) => onChange([...(e.target.files ?? [])])} />
    </div>
  );
}

export const tooLarge = (files: File[]) => files.find((f) => f.size > MAX_UPLOAD_BYTES);

/** Uploads one by one; returns the names that failed so the ticket or reply itself is not lost. */
export async function uploadTicketFiles(ticketId: string, files: File[], messageId?: string): Promise<string[]> {
  const failed: string[] = [];
  for (const file of files) {
    const body = new FormData();
    body.append('file', file);
    try {
      await api.post(`/support/tickets/${ticketId}/attachments${messageId ? `?messageId=${messageId}` : ''}`, body);
    } catch {
      failed.push(file.name);
    }
  }
  return failed;
}
