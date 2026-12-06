'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BOARD_COLORS, api, errorMessage, type Board, type WorkspaceSummary } from '@taskboard/ui';
import { qk, useInvalidate } from '@/lib/queries';
import { Modal } from './ui';
import s from '@/app/(app)/pages.module.scss';

export function ColorPicker({ value, onChange, legend }: { value: string; onChange: (c: string) => void; legend: string }) {
  return (
    <fieldset className={s.colors}>
      <legend className="visually-hidden">{legend}</legend>
      {BOARD_COLORS.map((c) => (
        <label key={c} className={s.swatch} style={{ background: c }} title={c}>
          <input type="radio" name={legend} value={c} checked={value === c} onChange={() => onChange(c)} aria-label={`Màu ${c}`} />
        </label>
      ))}
    </fieldset>
  );
}

export function CreateWorkspaceModal({ onClose }: { onClose: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên không gian làm việc');
      return;
    }
    setBusy(true);
    try {
      await api.post<WorkspaceSummary>('/workspaces', { name: name.trim(), description: description.trim() || undefined });
      await invalidate(qk.workspaces);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Tạo không gian làm việc" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="ws-name">Tên</label>
          <input id="ws-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={100} />
        </div>
        <div className="field">
          <label htmlFor="ws-desc">Mô tả (tùy chọn)</label>
          <textarea id="ws-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Đang tạo...' : 'Tạo'}
        </button>
      </form>
    </Modal>
  );
}

export function CreateBoardModal({ workspaceId, onClose }: { workspaceId: string; onClose: () => void }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [background, setBackground] = useState(BOARD_COLORS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên bảng');
      return;
    }
    setBusy(true);
    try {
      const board = await api.post<Board>(`/workspaces/${workspaceId}/boards`, {
        name: name.trim(),
        description: description.trim() || undefined,
        background,
      });
      await invalidate(qk.workspaces, qk.workspace(workspaceId));
      router.push(`/b/${board.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Tạo bảng mới" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="board-name">Tên bảng</label>
          <input id="board-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={100} />
        </div>
        <div className="field">
          <label htmlFor="board-desc">Mô tả (tùy chọn)</label>
          <textarea id="board-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <span className="label">Màu nền</span>
          <ColorPicker value={background} onChange={setBackground} legend="Màu nền bảng" />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Đang tạo...' : 'Tạo bảng'}
        </button>
      </form>
    </Modal>
  );
}
