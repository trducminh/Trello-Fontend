'use client';

import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import {
  api,
  type Board,
  type BoardDetail,
  type CardDetail,
  type CardSearchQuery,
  type Stats,
  type WorkspaceDetail,
  type WorkspaceSummary,
} from '@taskboard/ui';

export const qk = {
  workspaces: ['workspaces'] as const,
  workspace: (id: string) => ['workspace', id] as const,
  workspaceBoards: (id: string, archived: boolean) => ['workspace', id, 'boards', archived] as const,
  workspaceStats: (id: string) => ['workspace', id, 'stats'] as const,
  board: (id: string) => ['board', id] as const,
  boardStats: (id: string) => ['board', id, 'stats'] as const,
  boardSearch: (id: string, q: CardSearchQuery) => ['board', id, 'search', q] as const,
  card: (id: string) => ['card', id] as const,
};

const byPosition = <T extends { position: string }>(a: T, b: T) => (a.position < b.position ? -1 : a.position > b.position ? 1 : 0);

export function sortBoard(board: BoardDetail): BoardDetail {
  return {
    ...board,
    lists: board.lists
      .slice()
      .sort(byPosition)
      .map((l) => ({ ...l, cards: l.cards.slice().sort(byPosition) })),
  };
}

export const useWorkspaces = () => useQuery({ queryKey: qk.workspaces, queryFn: () => api.get<WorkspaceSummary[]>('/workspaces') });

export const useWorkspace = (id: string) =>
  useQuery({ queryKey: qk.workspace(id), queryFn: () => api.get<WorkspaceDetail>(`/workspaces/${id}`) });

export const useWorkspaceBoards = (id: string, archived: boolean) =>
  useQuery({
    queryKey: qk.workspaceBoards(id, archived),
    queryFn: () => api.get<Board[]>(`/workspaces/${id}/boards`, { archived }),
  });

export const useBoard = (id: string) =>
  useQuery({ queryKey: qk.board(id), queryFn: async () => sortBoard(await api.get<BoardDetail>(`/boards/${id}`)) });

export const useCard = (id: string | null) =>
  useQuery({ queryKey: qk.card(id ?? ''), queryFn: () => api.get<CardDetail>(`/cards/${id}`), enabled: !!id });

export const useStats = (kind: 'board' | 'workspace', id: string) =>
  useQuery({
    queryKey: kind === 'board' ? qk.boardStats(id) : qk.workspaceStats(id),
    queryFn: () => api.get<Stats>(`/${kind === 'board' ? 'boards' : 'workspaces'}/${id}/stats`),
  });

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: QueryKey[]) => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
}
