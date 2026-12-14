'use client';

import { useInfiniteQuery, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import {
  api,
  type Activity,
  type ArchivedItems,
  type Board,
  type BoardDetail,
  type CardDetail,
  type CardSearchQuery,
  type CursorPage,
  type Notification,
  type Paged,
  type RecentCard,
  type Stats,
  type Ticket,
  type TicketDetail,
  type TicketStatus,
  type Workload,
  type WorkloadCard,
  type WorkspaceDetail,
  type WorkspaceSummary,
} from '@taskboard/ui';

type Scope = 'board' | 'workspace';

export const qk = {
  workspaces: ['workspaces'] as const,
  recentCards: ['recent-cards'] as const,
  workspace: (id: string) => ['workspace', id] as const,
  workspaceBoards: (id: string, archived: boolean) => ['workspace', id, 'boards', archived] as const,
  workspaceStats: (id: string) => ['workspace', id, 'stats'] as const,
  board: (id: string) => ['board', id] as const,
  boardStats: (id: string) => ['board', id, 'stats'] as const,
  // Nested under the board key so restoring an item or a realtime change refreshes it.
  boardArchived: (id: string) => ['board', id, 'archived'] as const,
  boardSearch: (id: string, q: CardSearchQuery) => ['board', id, 'search', q] as const,
  cards: ['card'] as const,
  card: (id: string) => ['card', id] as const,
  // Nested under the board/card key so invalidating those refreshes the activity too.
  activity: (scope: 'board' | 'card', id: string) => [scope, id, 'activity'] as const,
  notifications: ['notifications'] as const,
  notificationList: ['notifications', 'list'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  workload: (scope: Scope, id: string) => [scope, id, 'workload'] as const,
  workloadCards: (scope: Scope, id: string, memberId: string) => [scope, id, 'workload', 'cards', memberId] as const,
  support: ['support'] as const,
  tickets: (status: string, page: number) => ['support', 'list', status, page] as const,
  ticket: (id: string) => ['support', id] as const,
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

// Any card action changes this list, so always refetch when the dashboard opens.
export const useRecentCards = () =>
  useQuery({ queryKey: qk.recentCards, queryFn: () => api.get<RecentCard[]>('/users/me/recent-cards'), refetchOnMount: 'always' });

export const useWorkspace = (id: string) =>
  useQuery({ queryKey: qk.workspace(id), queryFn: () => api.get<WorkspaceDetail>(`/workspaces/${id}`) });

export const useWorkspaceBoards = (id: string, archived: boolean) =>
  useQuery({
    queryKey: qk.workspaceBoards(id, archived),
    queryFn: () => api.get<Board[]>(`/workspaces/${id}/boards`, { archived }),
  });

export const useBoard = (id: string) =>
  useQuery({ queryKey: qk.board(id), queryFn: async () => sortBoard(await api.get<BoardDetail>(`/boards/${id}`)) });

export const useArchivedItems = (boardId: string) =>
  useQuery({ queryKey: qk.boardArchived(boardId), queryFn: () => api.get<ArchivedItems>(`/boards/${boardId}/archived`) });

export const useCard = (id: string | null) =>
  useQuery({ queryKey: qk.card(id ?? ''), queryFn: () => api.get<CardDetail>(`/cards/${id}`), enabled: !!id });

export const useStats = (kind: 'board' | 'workspace', id: string) =>
  useQuery({
    queryKey: kind === 'board' ? qk.boardStats(id) : qk.workspaceStats(id),
    queryFn: () => api.get<Stats>(`/${kind === 'board' ? 'boards' : 'workspaces'}/${id}/stats`),
  });

export const useActivity = (scope: 'board' | 'card', id: string) =>
  useInfiniteQuery({
    queryKey: qk.activity(scope, id),
    queryFn: ({ pageParam }) => api.get<CursorPage<Activity>>(`/${scope}s/${id}/activity`, { cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });

export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: qk.notificationList,
    queryFn: ({ pageParam }) => api.get<CursorPage<Notification>>('/notifications', { cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });

export const useUnreadCount = () =>
  useQuery({ queryKey: qk.unreadCount, queryFn: async () => (await api.get<{ count: number }>('/notifications/unread-count')).count });

// Cards change on other screens, so always refetch when the view opens.
export const useWorkload = (scope: Scope, id: string) =>
  useQuery({ queryKey: qk.workload(scope, id), queryFn: () => api.get<Workload>(`/${scope}s/${id}/workload`), refetchOnMount: 'always' });

export const useWorkloadCards = (scope: Scope, id: string, memberId: string) =>
  useQuery({
    queryKey: qk.workloadCards(scope, id, memberId),
    queryFn: () => api.get<WorkloadCard[]>(`/${scope}s/${id}/workload/cards`, { memberId }),
    refetchOnMount: 'always',
  });

export const TICKET_PAGE_SIZE = 20;

export const useTickets = (status: TicketStatus | '', page: number) =>
  useQuery({
    queryKey: qk.tickets(status, page),
    queryFn: () => api.get<Paged<Ticket>>('/support/tickets', { status, page, pageSize: TICKET_PAGE_SIZE }),
  });

export const useTicket = (id: string) => useQuery({ queryKey: qk.ticket(id), queryFn: () => api.get<TicketDetail>(`/support/tickets/${id}`) });

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: QueryKey[]) => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
}
