'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { ApiError, api, useAuth, type BoardChangedEvent, type BoardDeletedEvent, type Notification } from '@taskboard/ui';
import { notificationHref, notificationText } from './notificationText';
import { qk } from './queries';
import { showToast } from './toast';

// Next.js rewrites do not proxy WebSocket upgrades, so dev connects to the API directly; empty = same origin.
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : '');
const RETRY_MS = 10_000;

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    const opts = {
      path: '/api/socket.io',
      transports: ['websocket'],
      autoConnect: false,
      // Read on every attempt so reconnects always use the latest access token.
      auth: (cb: (data: object) => void) => cb({ token: useAuth.getState().accessToken }),
    };
    socket = SOCKET_URL ? io(SOCKET_URL, opts) : io(opts);
  }
  return socket;
}

/** Keeps one socket open while signed in. Mount once, in the authenticated layout. */
export function useRealtimeConnection() {
  const token = useAuth((s) => s.accessToken);
  const qc = useQueryClient();

  useEffect(() => {
    const s = getSocket();
    let retry: ReturnType<typeof setTimeout> | undefined;
    let wasConnected = false;
    const retryLater = () => {
      clearTimeout(retry);
      retry = setTimeout(() => useAuth.getState().accessToken && s.connect(), RETRY_MS);
    };

    const onConnect = () => {
      if (wasConnected) qc.invalidateQueries({ queryKey: qk.notifications });
      wasConnected = true;
    };
    const onDisconnect = (reason: string) => {
      // Server-side disconnect = token expired or sessions revoked; the new handshake tells which.
      if (reason === 'io server disconnect' && useAuth.getState().accessToken) s.connect();
    };
    const onError = (err: Error) => {
      if (s.active) return; // transport problem, socket.io retries by itself
      if (err.message === 'TOKEN_EXPIRED') {
        // A successful renew changes the token, and the effect below reconnects.
        api.renew().catch((e) => {
          if (!(e instanceof ApiError && e.status === 401)) retryLater();
        });
      } else if (err.message === 'INTERNAL') {
        retryLater();
      }
    };
    const onNotification = (n: Notification) => {
      qc.invalidateQueries({ queryKey: qk.notifications });
      if (n.ticket) qc.invalidateQueries({ queryKey: qk.support });
      showToast(notificationText(n), notificationHref(n));
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('connect_error', onError);
    s.on('notification:new', onNotification);
    return () => {
      clearTimeout(retry);
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('connect_error', onError);
      s.off('notification:new', onNotification);
      s.disconnect();
    };
  }, [qc]);

  useEffect(() => {
    if (token) getSocket().connect();
    else getSocket().disconnect();
  }, [token]);
}

/** Live updates for an open board. While `paused` (dragging), refetches wait so the dragged card is not reset. */
export function useBoardRealtime(boardId: string, paused: boolean) {
  const qc = useQueryClient();
  const router = useRouter();
  const pausedRef = useRef(paused);
  const pending = useRef(false);

  const refreshBoard = useCallback(() => {
    if (pausedRef.current) pending.current = true;
    else qc.invalidateQueries({ queryKey: qk.board(boardId) });
  }, [qc, boardId]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && pending.current) {
      pending.current = false;
      refreshBoard();
    }
  }, [paused, refreshBoard]);

  useEffect(() => {
    const s = getSocket();
    let joined = false;

    const join = () =>
      s.emit('board:join', { boardId }, (res: { ok: boolean }) => {
        // Changes made while the connection was down were missed.
        if (joined) {
          refreshBoard();
          qc.invalidateQueries({ queryKey: qk.cards });
        }
        joined = joined || res.ok;
      });
    const onChanged = (e: BoardChangedEvent) => {
      if (e.boardId !== boardId || e.actorId === useAuth.getState().user?.id) return;
      refreshBoard();
      // Board-level changes (labels, lists, members) can also affect the open card.
      qc.invalidateQueries({ queryKey: e.cardId ? qk.card(e.cardId) : qk.cards });
      if (e.entity === 'board') qc.invalidateQueries({ queryKey: qk.workspaces });
    };
    const onDeleted = (e: BoardDeletedEvent) => {
      if (e.boardId !== boardId || e.actorId === useAuth.getState().user?.id) return;
      showToast('Bảng này vừa bị xóa.');
      qc.invalidateQueries({ queryKey: qk.workspaces });
      router.replace('/dashboard');
    };

    s.on('connect', join);
    s.on('board:changed', onChanged);
    s.on('board:deleted', onDeleted);
    if (s.connected) join();
    return () => {
      s.off('connect', join);
      s.off('board:changed', onChanged);
      s.off('board:deleted', onDeleted);
      if (s.connected) s.emit('board:leave', { boardId });
    };
  }, [boardId, qc, refreshBoard, router]);
}
