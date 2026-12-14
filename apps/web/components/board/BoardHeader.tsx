'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LABEL_COLORS, PRIORITIES, PRIORITY_LABEL, api, errorMessage, type BoardDetail, type DueFilter, type Label, type Priority } from '@taskboard/ui';
import { useBoardFilter } from '@/lib/boardFilter';
import { qk, useInvalidate } from '@/lib/queries';
import { ActivityList } from '../ActivityList';
import { ColorPicker } from '../CreateModals';
import { ArchivedItemsModal } from './ArchivedItemsModal';
import { BoardMembersModal } from './BoardMembersModal';
import { Dropdown, Modal } from '../ui';
import s from './board.module.scss';

export function BoardHeader({
  board,
  run,
  filterOpen,
  onToggleFilter,
  calendar,
  onToggleCalendar,
}: {
  board: BoardDetail;
  run: (fn: () => Promise<unknown>, removed?: boolean) => Promise<boolean>;
  filterOpen: boolean;
  onToggleFilter: () => void;
  calendar: boolean;
  onToggleCalendar: () => void;
}) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const isAdmin = board.myRole === 'ADMIN';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(board.name);
  const [modal, setModal] = useState<'labels' | 'background' | 'activity' | 'archived' | 'members' | null>(null);

  async function saveName() {
    setEditing(false);
    const next = name.trim();
    if (!next || next === board.name) return setName(board.name);
    await run(() => api.patch(`/boards/${board.id}`, { name: next }));
    await invalidate(qk.workspaces);
  }

  async function archive() {
    if (!window.confirm(`Lưu trữ bảng "${board.name}"?`)) return;
    if (await run(() => api.patch(`/boards/${board.id}/archive`, { isArchived: true }))) {
      await invalidate(qk.workspaces, qk.workspace(board.workspaceId));
      router.replace(`/w/${board.workspaceId}`);
    }
  }

  async function remove() {
    if (!window.confirm(`Xóa vĩnh viễn bảng "${board.name}"? Thao tác không thể hoàn tác.`)) return;
    if (await run(() => api.del(`/boards/${board.id}`), true)) {
      await invalidate(qk.workspaces);
      router.replace('/dashboard');
    }
  }

  return (
    <div className={s.header}>
      {editing ? (
        <input
          name="board-name"
          className={`input ${s.nameInput}`}
          value={name}
          aria-label="Tên bảng"
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') saveName();
            if (e.key === 'Escape') {
              setName(board.name);
              setEditing(false);
            }
          }}
        />
      ) : (
        <h1 style={{ margin: 0, minWidth: 0, display: 'flex' }}>
          <button
            type="button"
            className={s.boardName}
            disabled={!isAdmin}
            onClick={() => {
              setName(board.name);
              setEditing(true);
            }}
            title={isAdmin ? 'Nhấn để đổi tên' : undefined}
          >
            {board.name}
          </button>
        </h1>
      )}
      <div className={s.headerActions}>
        <button type="button" className={s.hbtn} aria-pressed={filterOpen} onClick={onToggleFilter}>
          Lọc
        </button>
        <button type="button" className={s.hbtn} aria-pressed={calendar} onClick={onToggleCalendar}>
          Lịch
        </button>
        <button type="button" className={s.hbtn} onClick={() => setModal('members')}>
          Thành viên
        </button>
        <button type="button" className={s.hbtn} onClick={() => setModal('labels')}>
          Nhãn
        </button>
        <button type="button" className={s.hbtn} onClick={() => setModal('activity')}>
          Hoạt động
        </button>
        <button type="button" className={s.hbtn} onClick={() => setModal('archived')}>
          Đã lưu trữ
        </button>
        <Link href={`/b/${board.id}/stats`} className={s.hbtn}>
          Thống kê
        </Link>
        <Link href={`/b/${board.id}/workload`} className={s.hbtn}>
          Khối lượng
        </Link>
        {isAdmin && (
          <Dropdown
            label="Tùy chọn bảng"
            triggerClassName={s.hbtn}
            trigger={<span aria-hidden="true">⋯</span>}
            items={[
              { label: 'Đổi màu nền', onSelect: () => setModal('background') },
              { label: 'Lưu trữ bảng', onSelect: archive },
              { label: 'Xóa bảng', danger: true, onSelect: remove },
            ]}
          />
        )}
      </div>
      {modal === 'labels' && <LabelsManager board={board} run={run} onClose={() => setModal(null)} />}
      {modal === 'activity' && (
        <Modal title="Hoạt động của bảng" onClose={() => setModal(null)}>
          <ActivityList scope="board" id={board.id} onNavigate={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'members' && <BoardMembersModal board={board} run={run} onClose={() => setModal(null)} />}
      {modal === 'archived' && <ArchivedItemsModal boardId={board.id} run={run} onClose={() => setModal(null)} />}
      {modal === 'background' && (
        <Modal title="Đổi màu nền" onClose={() => setModal(null)}>
          <ColorPicker
            legend="Màu nền bảng"
            value={board.background ?? ''}
            onChange={async (c) => {
              await run(() => api.patch(`/boards/${board.id}`, { background: c }));
              await invalidate(qk.workspaces);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function LabelRow({ label, run }: { label: Label; run: (fn: () => Promise<unknown>) => Promise<boolean> }) {
  const [name, setName] = useState(label.name);
  const [color, setColor] = useState(label.color);
  const dirty = name !== label.name || color !== label.color;
  return (
    <li className={s.labelRow}>
      <span className={s.labelChip} style={{ background: color }} aria-hidden="true">
        {name || ' '}
      </span>
      <input name="label-name" className="input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Tên nhãn" />
      <ColorDots value={color} onChange={setColor} />
      <button type="button" className="btn btn-primary btn-sm" disabled={!dirty || !name.trim()} onClick={() => run(() => api.patch(`/labels/${label.id}`, { name: name.trim(), color }))}>
        Lưu
      </button>
      <button type="button" className="btn btn-sm" onClick={() => window.confirm(`Xóa nhãn "${label.name}"?`) && run(() => api.del(`/labels/${label.id}`))}>
        Xóa
      </button>
    </li>
  );
}

function ColorDots({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <span className={s.labelColors} role="group" aria-label="Màu nhãn">
      {LABEL_COLORS.map((c) => (
        <button key={c} type="button" className={s.colorDot} style={{ background: c }} aria-pressed={value === c} aria-label={`Màu ${c}`} onClick={() => onChange(c)} />
      ))}
    </span>
  );
}

function LabelsManager({ board, run, onClose }: { board: BoardDetail; run: (fn: () => Promise<unknown>) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(LABEL_COLORS[0]);
  return (
    <Modal title="Quản lý nhãn" onClose={onClose}>
      {board.labels.length === 0 ? (
        <p className="muted">Bảng chưa có nhãn nào.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0 }}>
          {board.labels.map((l) => (
            <LabelRow key={`${l.id}-${l.name}-${l.color}`} label={l} run={run} />
          ))}
        </ul>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (await run(() => api.post(`/boards/${board.id}/labels`, { name: name.trim(), color }))) setName('');
        }}
      >
        <h3>Tạo nhãn mới</h3>
        <div className={s.labelRow}>
          <input name="new-label-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên nhãn" aria-label="Tên nhãn mới" />
          <ColorDots value={color} onChange={setColor} />
          <button type="submit" className="btn btn-primary btn-sm">
            Tạo
          </button>
        </div>
      </form>
    </Modal>
  );
}

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'today', label: 'Hôm nay' },
  { value: 'week', label: 'Tuần này' },
  { value: 'none', label: 'Không có hạn' },
];

export function FilterBar({ board, matchCount, loading, error }: { board: BoardDetail; matchCount: number | null; loading: boolean; error: unknown }) {
  const filter = useBoardFilter((st) => st.filter);
  const set = useBoardFilter((st) => st.set);
  const reset = useBoardFilter((st) => st.reset);

  const select = (id: string, label: string, value: string, onChange: (v: string) => void, options: { value: string; label: string }[]) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Tất cả</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className={s.filterBar} role="search" aria-label="Lọc thẻ">
      <div className="field">
        <label htmlFor="f-q">Từ khóa</label>
        <input id="f-q" className="input" value={filter.q} onChange={(e) => set({ q: e.target.value })} placeholder="Tìm theo tiêu đề..." />
      </div>
      {select('f-member', 'Thành viên', filter.memberId, (v) => set({ memberId: v }), board.members.map((m) => ({ value: m.userId, label: m.fullName })))}
      {select('f-label', 'Nhãn', filter.labelId, (v) => set({ labelId: v }), board.labels.map((l) => ({ value: l.id, label: l.name })))}
      {select('f-list', 'Danh sách', filter.listId, (v) => set({ listId: v }), board.lists.map((l) => ({ value: l.id, label: l.name })))}
      {select('f-prio', 'Ưu tiên', filter.priority, (v) => set({ priority: v as Priority | '' }), PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] })))}
      {select('f-due', 'Hạn', filter.due, (v) => set({ due: v as DueFilter | '' }), DUE_OPTIONS)}
      <button type="button" className="btn" onClick={reset}>
        Xóa lọc
      </button>
      <span className={s.filterStatus} role="status" aria-live="polite">
        {error ? errorMessage(error) : loading ? 'Đang lọc...' : matchCount !== null ? `${matchCount} thẻ khớp` : ''}
      </span>
    </div>
  );
}
