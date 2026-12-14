'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useQueryClient } from '@tanstack/react-query';
import { PRIORITY_LABEL, api, dueStatus, errorMessage, type BoardDetail, type CardSummary, type DueStatus } from '@taskboard/ui';
import { qk } from '@/lib/queries';
import { Avatar } from '../ui';
import s from './calendar.module.scss';

type Mode = 'month' | 'week' | 'day';
type Status = DueStatus | 'none';
interface Item {
  card: CardSummary;
  listName: string;
  status: Status;
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'month', label: 'Tháng' },
  { value: 'week', label: 'Tuần' },
  { value: 'day', label: 'Ngày' },
];
const STATUS_LABEL: Record<Status, string> = {
  done: 'Đã hoàn thành',
  normal: 'Còn thời hạn',
  soon: 'Sắp đến hạn',
  overdue: 'Quá hạn',
  none: 'Chưa có hạn',
};
const MAX_PER_DAY = 3;
/** Time given to a card without a deadline when it is dropped on a day. */
const DEFAULT_HOUR = 17;
const WEEK = { weekStartsOn: 1 } as const;
const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');

// Pointer drags follow the cursor; keyboard drags have no pointer and use overlap.
const collision: CollisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args));

/** Arrow keys move one day cell at a time. */
const cellCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates: c, context }) => {
  const width = context.over?.rect.width ?? 120;
  const height = context.over?.rect.height ?? 120;
  switch (event.code) {
    case 'ArrowRight':
      return { ...c, x: c.x + width };
    case 'ArrowLeft':
      return { ...c, x: c.x - width };
    case 'ArrowDown':
      return { ...c, y: c.y + height };
    case 'ArrowUp':
      return { ...c, y: c.y - height };
  }
};

function visibleDays(mode: Mode, date: Date): Date[] {
  if (mode === 'day') return [date];
  const start = startOfWeek(mode === 'month' ? startOfMonth(date) : date, WEEK);
  const end = endOfWeek(mode === 'month' ? endOfMonth(date) : date, WEEK);
  return eachDayOfInterval({ start, end });
}

function rangeTitle(mode: Mode, date: Date) {
  if (mode === 'month') return `Tháng ${format(date, 'M/yyyy')}`;
  if (mode === 'day') return format(date, 'EEEE, dd/MM/yyyy', { locale: vi });
  return `${format(startOfWeek(date, WEEK), 'dd/MM')} - ${format(endOfWeek(date, WEEK), 'dd/MM/yyyy')}`;
}

function CardChip({ item, onOpen, children }: { item: Item; onOpen: (id: string) => void; children?: React.ReactNode }) {
  const { card, status, listName } = item;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: card.id });
  const time = card.dueDate ? format(new Date(card.dueDate), 'HH:mm') : '';
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      className={clsx(s.chip, s[status], isDragging && s.dragging)}
      title={`${card.title} - ${STATUS_LABEL[status]} - ${listName}`}
      onClick={() => onOpen(card.id)}
    >
      <span className={s.chipTitle}>
        {time && <span className={s.chipTime}>{time}</span>} {card.title}
        <span className="visually-hidden"> ({STATUS_LABEL[status]})</span>
      </span>
      {children}
    </button>
  );
}

function DayCell({ date, className, children }: { date: Date; className?: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: dayKey(date), data: { date } });
  return (
    <div ref={setNodeRef} className={clsx(s.cell, isOver && s.over, className)} role="group" aria-label={format(date, 'EEEE dd/MM/yyyy', { locale: vi })}>
      {children}
    </div>
  );
}

export function CalendarView({
  board,
  visible,
  openCard,
  onDragging,
  onError,
}: {
  board: BoardDetail;
  /** Ids matching the board filter; null = no filter. */
  visible: Set<string> | null;
  openCard: (id: string) => void;
  onDragging: (dragging: boolean) => void;
  onError: (message: string) => void;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState(() => new Date());
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: cellCoordinates, keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );

  const { byDay, undated, byId } = useMemo(() => {
    const byDay = new Map<string, Item[]>();
    const undated: Item[] = [];
    const byId = new Map<string, Item>();
    for (const list of board.lists) {
      for (const card of list.cards) {
        if (visible && !visible.has(card.id)) continue;
        const item: Item = { card, listName: list.name, status: dueStatus(card.dueDate, list.isDone) ?? 'none' };
        byId.set(card.id, item);
        if (!card.dueDate) undated.push(item);
        else {
          const key = dayKey(new Date(card.dueDate));
          byDay.set(key, [...(byDay.get(key) ?? []), item]);
        }
      }
    }
    for (const items of byDay.values()) items.sort((a, b) => a.card.dueDate!.localeCompare(b.card.dueDate!));
    return { byDay, undated, byId };
  }, [board.lists, visible]);

  const members = new Map(board.members.map((m) => [m.userId, m]));
  const days = visibleDays(mode, date);

  function shift(step: 1 | -1) {
    setDate((d) => (mode === 'month' ? addMonths(d, step) : mode === 'week' ? addWeeks(d, step) : addDays(d, step)));
  }

  function setDragging(id: string | null) {
    setActiveId(id);
    onDragging(id !== null);
  }

  async function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(null);
    const card = byId.get(String(active.id))?.card;
    const target = over?.data.current?.date as Date | undefined;
    if (!card || !target) return;
    const old = card.dueDate ? new Date(card.dueDate) : null;
    if (old && dayKey(old) === dayKey(target)) return;
    const due = new Date(target);
    due.setHours(old?.getHours() ?? DEFAULT_HOUR, old?.getMinutes() ?? 0, old?.getSeconds() ?? 0, 0);
    const dueDate = due.toISOString();

    const key = qk.board(board.id);
    const put = (value: string | null) =>
      qc.setQueryData<BoardDetail>(
        key,
        (b) => b && { ...b, lists: b.lists.map((l) => ({ ...l, cards: l.cards.map((c) => (c.id === card.id ? { ...c, dueDate: value } : c)) })) },
      );
    put(dueDate);
    await qc.cancelQueries({ queryKey: key });
    try {
      await api.patch(`/cards/${card.id}`, { dueDate });
    } catch (err) {
      put(card.dueDate);
      onError(errorMessage(err));
    } finally {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: qk.card(card.id) });
    }
  }

  const openDay = (d: Date) => {
    setDate(d);
    setMode('day');
  };

  const dayItem = (item: Item) => (
    <CardChip key={item.card.id} item={item} onOpen={openCard}>
      <span className={s.details}>
        <span>{STATUS_LABEL[item.status]}</span>
        <span>{item.listName}</span>
        <span>Ưu tiên: {PRIORITY_LABEL[item.card.priority]}</span>
        <span className={s.people}>
          {item.card.memberIds.length === 0
            ? 'Chưa giao'
            : item.card.memberIds.map((id) => {
                const m = members.get(id);
                return m && <Avatar key={id} name={m.fullName} url={m.avatarUrl} />;
              })}
        </span>
      </span>
    </CardChip>
  );

  const active = activeId ? byId.get(activeId) : null;
  const today = byDay.get(dayKey(date)) ?? [];

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={(e) => setDragging(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className={s.wrap}>
        <div className={s.toolbar}>
          <button type="button" className="btn btn-sm" onClick={() => setDate(new Date())}>
            Hôm nay
          </button>
          <button type="button" className="btn btn-sm" aria-label="Khoảng trước" onClick={() => shift(-1)}>
            ‹
          </button>
          <button type="button" className="btn btn-sm" aria-label="Khoảng tiếp theo" onClick={() => shift(1)}>
            ›
          </button>
          <h2 aria-live="polite">{rangeTitle(mode, date)}</h2>
          <div className={s.modes} role="group" aria-label="Chế độ lịch">
            {MODES.map((m) => (
              <button key={m.value} type="button" className={clsx('btn btn-sm', mode === m.value && 'btn-primary')} aria-pressed={mode === m.value} onClick={() => setMode(m.value)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <ul className={s.legend} aria-label="Chú thích màu">
          {(Object.keys(STATUS_LABEL) as Status[]).map((st) => (
            <li key={st}>
              <span className={clsx(s.dot, s[st])} aria-hidden="true" />
              {STATUS_LABEL[st]}
            </li>
          ))}
        </ul>

        <div className={s.body}>
          <div className={s.scroll}>
            {mode === 'day' ? (
              <DayCell date={date} className={s.dayCell}>
                {today.map(dayItem)}
                {today.length === 0 && <p className="muted">Không có thẻ nào đến hạn trong ngày này.</p>}
              </DayCell>
            ) : (
              <div className={s.grid}>
                {days.slice(0, 7).map((d) => (
                  <div key={d.getDay()} className={s.weekday}>
                    {format(d, 'EEEE', { locale: vi })}
                  </div>
                ))}
                {days.map((d) => {
                  const items = byDay.get(dayKey(d)) ?? [];
                  // Showing "+1" would take the same room as the card itself.
                  const shown = mode === 'week' || items.length <= MAX_PER_DAY ? items : items.slice(0, MAX_PER_DAY - 1);
                  return (
                    <DayCell key={dayKey(d)} date={d} className={clsx(mode === 'week' && s.weekCell, mode === 'month' && !isSameMonth(d, date) && s.outside)}>
                      <button type="button" className={clsx(s.dayNumber, isToday(d) && s.today)} aria-label={`Xem ngày ${format(d, 'dd/MM/yyyy')}`} onClick={() => openDay(d)}>
                        {format(d, mode === 'week' ? 'd/M' : 'd')}
                      </button>
                      {shown.map((item) => (
                        <CardChip key={item.card.id} item={item} onOpen={openCard} />
                      ))}
                      {items.length > shown.length && (
                        <button type="button" className={s.more} onClick={() => openDay(d)}>
                          +{items.length - shown.length} thẻ khác
                        </button>
                      )}
                    </DayCell>
                  );
                })}
              </div>
            )}
          </div>
          <aside className={s.undated} aria-labelledby="cal-undated">
            <h3 id="cal-undated">Chưa có hạn ({undated.length})</h3>
            <p className="muted">Kéo thẻ vào một ngày để đặt hạn.</p>
            {undated.map((item) => (
              <CardChip key={item.card.id} item={item} onOpen={openCard} />
            ))}
          </aside>
        </div>
      </div>
      <DragOverlay>{active && <div className={clsx(s.chip, s[active.status])}>{active.card.title}</div>}</DragOverlay>
    </DndContext>
  );
}
