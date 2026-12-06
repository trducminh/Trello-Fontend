'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { format } from 'date-fns';
import { PRIORITY_LABEL, dueStatus, type CardSummary, type Label, type MemberUser } from '@taskboard/ui';
import { Avatar } from '../ui';
import s from './board.module.scss';

const DUE_CLASS = { overdue: 'badge-danger', soon: 'badge-warning', done: 'badge-success', normal: '' } as const;
const DUE_TEXT = { overdue: 'Quá hạn', soon: 'Sắp đến hạn', done: 'Hoàn thành', normal: 'Hạn' } as const;

export function CardTile({
  card,
  isDoneList,
  labels,
  members,
  disabled,
  onOpen,
}: {
  card: CardSummary;
  isDoneList: boolean;
  labels: Map<string, Label>;
  members: Map<string, MemberUser>;
  disabled: boolean;
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: `card:${card.id}`,
    data: { type: 'card' },
    disabled,
  });
  const due = dueStatus(card.dueDate, isDoneList);
  const cardLabels = card.labelIds.map((id) => labels.get(id)).filter((l): l is Label => !!l);
  const cardMembers = card.memberIds.map((id) => members.get(id)).filter((m): m is MemberUser => !!m);

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={clsx(s.card, isDragging && s.cardDragging)}>
      <div
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-label={`Thẻ ${card.title}. Enter để mở, Space để kéo.`}
        className={s.cardBody}
        onClick={() => onOpen(card.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onOpen(card.id);
            return;
          }
          listeners?.onKeyDown?.(e);
        }}
      >
        {cardLabels.length > 0 && (
          <span className={s.labels}>
            {cardLabels.map((l) => (
              <span key={l.id} className={s.labelChip} style={{ background: l.color }} title={l.name}>
                {l.name}
              </span>
            ))}
          </span>
        )}
        <span className={s.cardTitle}>{card.title}</span>
        <span className={s.meta}>
          {due && card.dueDate && (
            <span className={clsx('badge', DUE_CLASS[due])} title={`${DUE_TEXT[due]}: ${format(new Date(card.dueDate), 'dd/MM/yyyy HH:mm')}`}>
              <span aria-hidden="true">◷</span>
              {format(new Date(card.dueDate), 'dd/MM')}
              <span className="visually-hidden">{DUE_TEXT[due]}</span>
            </span>
          )}
          {card.priority !== 'MEDIUM' && <span className={clsx(s.priority, s[`prio-${card.priority}`])}>{PRIORITY_LABEL[card.priority]}</span>}
          {card.hasDescription && (
            <span className="badge" title="Có mô tả">
              <span aria-hidden="true">≡</span>
              <span className="visually-hidden">Có mô tả</span>
            </span>
          )}
          {card.checklist.total > 0 && (
            <span className={clsx('badge', card.checklist.done === card.checklist.total && 'badge-success')} title="Checklist">
              <span aria-hidden="true">☑</span>
              {card.checklist.done}/{card.checklist.total}
            </span>
          )}
          {card.commentCount > 0 && (
            <span className="badge" title={`${card.commentCount} bình luận`}>
              <span aria-hidden="true">✎</span>
              {card.commentCount}
            </span>
          )}
          {card.attachmentCount > 0 && (
            <span className="badge" title={`${card.attachmentCount} tệp đính kèm`}>
              <span aria-hidden="true">⎘</span>
              {card.attachmentCount}
            </span>
          )}
          {cardMembers.length > 0 && (
            <span className={s.members}>
              {cardMembers.slice(0, 4).map((m) => (
                <Avatar key={m.userId} name={m.fullName} url={m.avatarUrl} />
              ))}
            </span>
          )}
        </span>
      </div>
    </li>
  );
}
