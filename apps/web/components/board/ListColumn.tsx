'use client';

import { useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { api, type CardSummary, type Label, type ListDto, type MemberUser } from '@taskboard/ui';
import { Dropdown } from '../ui';
import { CardTile } from './CardTile';
import s from './board.module.scss';

export interface BoardActions {
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  openCard: (id: string) => void;
}

export function InlineComposer({
  placeholder,
  submitLabel,
  openLabel,
  multiline,
  onSubmit,
  formClassName,
}: {
  placeholder: string;
  submitLabel: string;
  openLabel: string;
  multiline?: boolean;
  onSubmit: (value: string) => Promise<boolean>;
  formClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button type="button" className={s.addBtn} onClick={() => setOpen(true)}>
        {openLabel}
      </button>
    );
  }

  async function submit() {
    if (!value.trim() || busy) return;
    setBusy(true);
    const ok = await onSubmit(value.trim());
    setBusy(false);
    if (ok) setValue('');
  }

  const common = {
    name: 'composer',
    className: multiline ? 'textarea' : 'input',
    value,
    placeholder,
    'aria-label': placeholder,
    autoFocus: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setValue(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    },
  };

  return (
    <form
      className={clsx(s.composerForm, formClassName)}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {multiline ? <textarea {...common} /> : <input {...common} />}
      <div className={s.composerActions}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {submitLabel}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Hủy">
          ×
        </button>
      </div>
    </form>
  );
}

export function ListColumn({
  list,
  visible,
  labels,
  members,
  dndDisabled,
  actions,
}: {
  list: ListDto;
  visible: Set<string> | null;
  labels: Map<string, Label>;
  members: Map<string, MemberUser>;
  dndDisabled: boolean;
  actions: BoardActions;
}) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: `list:${list.id}`,
    data: { type: 'list' },
    disabled: dndDisabled,
  });
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(list.name);
  const cards = visible ? list.cards.filter((c) => visible.has(c.id)) : list.cards;
  const headingId = `list-h-${list.id}`;

  async function saveName() {
    setRenaming(false);
    const next = name.trim();
    if (!next || next === list.name) return setName(list.name);
    await actions.run(() => api.patch(`/lists/${list.id}`, { name: next }));
  }

  function startRename() {
    setName(list.name);
    setRenaming(true);
  }

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={clsx(s.list, isDragging && s.listDragging)}
      aria-labelledby={headingId}
    >
      <div className={s.listHeader}>
        <button type="button" className={s.dragHandle} {...attributes} {...listeners} aria-label={`Kéo để di chuyển danh sách ${list.name}`} disabled={dndDisabled}>
          ⋮⋮
        </button>
        {renaming ? (
          <input
            name="list-name"
            className="input"
            value={name}
            aria-label="Tên danh sách"
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveName();
              if (e.key === 'Escape') {
                setName(list.name);
                setRenaming(false);
              }
            }}
          />
        ) : (
          <h3 id={headingId} style={{ flex: 1, minWidth: 0, margin: 0, display: 'flex' }}>
            <button type="button" className={s.listName} onClick={startRename} title="Nhấn để đổi tên">
              {list.name}
            </button>
          </h3>
        )}
        {list.isDone && <span className="badge badge-success">Xong</span>}
        <span className={s.listCount} aria-label={`${cards.length} thẻ`}>
          {cards.length}
        </span>
        <Dropdown
          label={`Tùy chọn danh sách ${list.name}`}
          trigger={<span aria-hidden="true">⋯</span>}
          triggerClassName="btn btn-ghost btn-sm"
          items={[
            { label: 'Đổi tên', onSelect: startRename },
            {
              label: list.isDone ? 'Bỏ đánh dấu danh sách "Hoàn thành"' : 'Đánh dấu là danh sách "Hoàn thành"',
              onSelect: () => actions.run(() => api.patch(`/lists/${list.id}`, { isDone: !list.isDone })),
            },
            { label: 'Lưu trữ danh sách', onSelect: () => actions.run(() => api.patch(`/lists/${list.id}/archive`, { isArchived: true })) },
            {
              label: 'Xóa danh sách',
              danger: true,
              onSelect: () => {
                if (window.confirm(`Xóa danh sách "${list.name}" và toàn bộ thẻ bên trong?`)) actions.run(() => api.del(`/lists/${list.id}`));
              },
            },
          ]}
        />
      </div>
      <SortableContext items={cards.map((c) => `card:${c.id}`)} strategy={verticalListSortingStrategy}>
        <ol className={s.cards} aria-label={`Thẻ trong ${list.name}`}>
          {cards.map((c: CardSummary) => (
            <CardTile key={c.id} card={c} isDoneList={list.isDone} labels={labels} members={members} disabled={dndDisabled} onOpen={actions.openCard} />
          ))}
        </ol>
      </SortableContext>
      <div className={s.composer}>
        <InlineComposer
          multiline
          openLabel="+ Thêm thẻ"
          submitLabel="Thêm thẻ"
          placeholder="Nhập tiêu đề thẻ..."
          onSubmit={(title) => actions.run(() => api.post(`/lists/${list.id}/cards`, { title }))}
        />
      </div>
    </section>
  );
}
