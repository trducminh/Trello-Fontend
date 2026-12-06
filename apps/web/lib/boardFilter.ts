'use client';

import { create } from 'zustand';
import type { CardSearchQuery, DueFilter, Priority } from '@taskboard/ui';

export interface BoardFilter {
  q: string;
  memberId: string;
  labelId: string;
  listId: string;
  priority: Priority | '';
  due: DueFilter | '';
}

export const emptyFilter: BoardFilter = { q: '', memberId: '', labelId: '', listId: '', priority: '', due: '' };

interface FilterState {
  filter: BoardFilter;
  set: (patch: Partial<BoardFilter>) => void;
  reset: () => void;
}

export const useBoardFilter = create<FilterState>()((set) => ({
  filter: emptyFilter,
  set: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } })),
  reset: () => set({ filter: emptyFilter }),
}));

export function toSearchQuery(f: BoardFilter): CardSearchQuery {
  const q: CardSearchQuery = {};
  if (f.q.trim()) q.q = f.q.trim();
  if (f.memberId) q.memberId = f.memberId;
  if (f.labelId) q.labelId = f.labelId;
  if (f.listId) q.listId = f.listId;
  if (f.priority) q.priority = f.priority;
  if (f.due) q.due = f.due;
  return q;
}

export const isFilterActive = (f: BoardFilter) => Object.keys(toSearchQuery(f)).length > 0;
