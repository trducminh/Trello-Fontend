'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { actionErrorMessage, api, errorMessage, moveCard, moveItem, neighbours, type BoardDetail, type CardSummary, type ListDto } from '@taskboard/ui';
import { isFilterActive, toSearchQuery, useBoardFilter } from '@/lib/boardFilter';
import { qk, useBoard, useInvalidate } from '@/lib/queries';
import { useBoardRealtime } from '@/lib/realtime';
import { useDebounced } from '@/lib/useDebounced';
import { CardModal } from '../card/CardModal';
import { ErrorState, Skeleton } from '../ui';
import { BoardHeader, FilterBar } from './BoardHeader';
import { CalendarView } from './CalendarView';
import { InlineComposer, ListColumn, type BoardActions } from './ListColumn';
import s from './board.module.scss';

type DndId = { type: 'list' | 'card'; id: string };
const parseId = (raw: string | number): DndId => {
  const [type, id] = String(raw).split(':');
  return { type: type as DndId['type'], id };
};
const listOfCard = (lists: ListDto[], cardId: string) => lists.find((l) => l.cards.some((c) => c.id === cardId));

export function BoardSkeleton() {
  return (
    <div className={s.board} aria-busy="true">
      <div className={s.header}>
        <Skeleton width={200} height={28} />
      </div>
      <div className={s.canvas}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={s.list} style={{ padding: 8, gap: 8 }}>
            <Skeleton height={20} width="50%" />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function BoardView({ boardId }: { boardId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const cardId = params.get('card');
  const calendar = params.get('view') === 'calendar';
  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const { data: board, isLoading, error, refetch } = useBoard(boardId);
  const filter = useBoardFilter((st) => st.filter);
  const resetFilter = useBoardFilter((st) => st.reset);
  const [filterOpen, setFilterOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [active, setActive] = useState<DndId | null>(null);
  const [calendarDragging, setCalendarDragging] = useState(false);
  const snapshot = useRef<BoardDetail | null>(null);
  useBoardRealtime(boardId, active !== null || calendarDragging);

  useEffect(() => {
    resetFilter();
    return () => resetFilter();
  }, [boardId, resetFilter]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const debounced = useDebounced(filter);
  const searchQuery = toSearchQuery(debounced);
  const filterActive = isFilterActive(filter);
  const search = useQuery({
    queryKey: qk.boardSearch(boardId, searchQuery),
    queryFn: () => api.get<CardSummary[]>(`/boards/${boardId}/cards/search`, { ...searchQuery }),
    enabled: isFilterActive(debounced),
  });
  const visible = useMemo(() => (filterActive && search.data ? new Set(search.data.map((c) => c.id)) : null), [filterActive, search.data]);

  const run = useCallback(
    async (fn: () => Promise<unknown>, removed = false) => {
      let gone = false;
      try {
        await fn();
        gone = removed;
        return true;
      } catch (err) {
        setToast(actionErrorMessage(err));
        return false;
      } finally {
        // A deleted board would answer 404: mark it stale without refetching.
        if (gone) await qc.invalidateQueries({ queryKey: qk.board(boardId), refetchType: 'none' });
        else await invalidate(qk.board(boardId));
      }
    },
    [boardId, invalidate, qc],
  );

  const actions: BoardActions = useMemo(
    () => ({ run, openCard: (id: string) => router.push(`/b/${boardId}?${calendar ? 'view=calendar&' : ''}card=${id}`, { scroll: false }) }),
    [run, router, boardId, calendar],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );

  const key = qk.board(boardId);
  const getLists = () => qc.getQueryData<BoardDetail>(key)?.lists ?? [];
  const setLists = (lists: ListDto[]) => qc.setQueryData<BoardDetail>(key, (b) => (b ? { ...b, lists } : b));

  function persist(path: string, body: Record<string, string | undefined>, snap: BoardDetail) {
    api
      .patch(path, body)
      .catch((err) => {
        qc.setQueryData(key, snap);
        setToast(errorMessage(err));
      })
      .finally(() => invalidate(key));
  }

  function onDragStart(e: DragStartEvent) {
    snapshot.current = qc.getQueryData<BoardDetail>(key) ?? null;
    setActive(parseId(e.active.id));
    qc.cancelQueries({ queryKey: key });
  }

  function onDragOver({ active: a, over }: DragOverEvent) {
    if (!over) return;
    const from = parseId(a.id);
    const to = parseId(over.id);
    if (from.type !== 'card') return;
    const lists = getLists();
    const src = listOfCard(lists, from.id);
    const dest = to.type === 'list' ? lists.find((l) => l.id === to.id) : listOfCard(lists, to.id);
    if (!src || !dest || src.id === dest.id) return;
    const index = to.type === 'list' ? dest.cards.length : dest.cards.findIndex((c) => c.id === to.id);
    setLists(moveCard(lists, from.id, dest.id, index).lists);
  }

  function onDragEnd({ active: a, over }: DragEndEvent) {
    setActive(null);
    const snap = snapshot.current;
    snapshot.current = null;
    if (!snap) return;
    if (!over) {
      qc.setQueryData(key, snap);
      return;
    }
    const from = parseId(a.id);
    const to = parseId(over.id);
    const lists = getLists();

    if (from.type === 'list') {
      const overListId = to.type === 'list' ? to.id : listOfCard(lists, to.id)?.id;
      if (!overListId) return;
      const r = moveItem(lists, from.id, lists.findIndex((l) => l.id === overListId));
      const before = neighbours(snap.lists, from.id);
      if (before.prevId === r.prevId && before.nextId === r.nextId) return;
      setLists(r.items);
      persist(`/lists/${from.id}/move`, { prevId: r.prevId ?? undefined, nextId: r.nextId ?? undefined }, snap);
      return;
    }

    const list = listOfCard(lists, from.id);
    if (!list) return;
    let index = list.cards.findIndex((c) => c.id === from.id);
    if (to.type === 'card' && to.id !== from.id) {
      const overIndex = list.cards.findIndex((c) => c.id === to.id);
      if (overIndex >= 0) index = overIndex;
    }
    const r = moveCard(lists, from.id, list.id, index);
    setLists(r.lists);
    const srcBefore = listOfCard(snap.lists, from.id);
    const before = srcBefore ? neighbours(srcBefore.cards, from.id) : { prevId: null, nextId: null };
    if (srcBefore?.id === list.id && before.prevId === r.prevId && before.nextId === r.nextId) return;
    persist(`/cards/${from.id}/move`, { toListId: list.id, prevId: r.prevId ?? undefined, nextId: r.nextId ?? undefined }, snap);
  }

  function onDragCancel() {
    setActive(null);
    if (snapshot.current) qc.setQueryData(key, snapshot.current);
    snapshot.current = null;
  }

  if (isLoading) return <BoardSkeleton />;
  if (error || !board) {
    return (
      <div className={s.boardError}>
        <ErrorState error={error} onRetry={() => refetch()} />
      </div>
    );
  }

  const labels = new Map(board.labels.map((l) => [l.id, l]));
  const members = new Map(board.members.map((m) => [m.userId, m]));
  const activeCard = active?.type === 'card' ? board.lists.flatMap((l) => l.cards).find((c) => c.id === active.id) : null;
  const activeList = active?.type === 'list' ? board.lists.find((l) => l.id === active.id) : null;

  return (
    <div className={s.board} style={{ background: board.background || undefined }}>
      <BoardHeader
        board={board}
        run={run}
        filterOpen={filterOpen || filterActive}
        onToggleFilter={() => setFilterOpen((o) => !o)}
        calendar={calendar}
        onToggleCalendar={() => router.push(calendar ? `/b/${boardId}` : `/b/${boardId}?view=calendar`, { scroll: false })}
      />
      {(filterOpen || filterActive) && (
        <FilterBar board={board} matchCount={visible ? visible.size : null} loading={filterActive && search.isFetching} error={search.error} />
      )}
      {calendar ? (
        <CalendarView board={board} visible={visible} openCard={actions.openCard} onDragging={setCalendarDragging} onError={setToast} />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={onDragCancel}>
          <div className={s.canvas}>
            <SortableContext items={board.lists.map((l) => `list:${l.id}`)} strategy={horizontalListSortingStrategy}>
              {board.lists.map((l) => (
                <ListColumn key={l.id} list={l} visible={visible} labels={labels} members={members} dndDisabled={filterActive} actions={actions} />
              ))}
            </SortableContext>
            <div className={s.addList}>
              <InlineComposer
                openLabel="+ Thêm danh sách"
                submitLabel="Thêm danh sách"
                placeholder="Nhập tên danh sách..."
                formClassName={s.addListForm}
                onSubmit={(name) => run(() => api.post(`/boards/${board.id}/lists`, { name }))}
              />
            </div>
          </div>
          <DragOverlay>
            {activeCard ? <div className={s.overlay}>{activeCard.title}</div> : activeList ? <div className={s.overlay}>{activeList.name}</div> : null}
          </DragOverlay>
        </DndContext>
      )}
      {cardId && <CardModal cardId={cardId} board={board} onClose={() => router.push(calendar ? `/b/${boardId}?view=calendar` : `/b/${boardId}`, { scroll: false })} />}
      {toast && (
        <div className={`alert alert-error ${s.toast}`} role="alert">
          {toast}
        </div>
      )}
    </div>
  );
}
