import { useCallback, useEffect, useRef, useState } from 'react';
import { accountWsUrl } from '../lib/accountApi';
import { useAuth } from '../store/useAuth';
import { useGames } from '../store/useGames';
import type { Color, GameMove, ProfileLook, UserGame } from '../types';

export interface OnlinePlayer {
  username: string;
  displayName: string;
  rating: number;
  connected: boolean;
  look?: Partial<ProfileLook> | null;
}

export interface OnlineRoom {
  code: string;
  fen: string;
  turn: Color;
  moves: GameMove[];
  lastMove: { from: string; to: string } | null;
  players: { w: OnlinePlayer | null; b: OnlinePlayer | null };
  started: boolean;
  over: boolean;
  result: string;
  reason: string;
  check: boolean;
  drawOffer: Color | null;
  rematch: { w: boolean; b: boolean };
  createdAt: number;
}

export type OnlineStatus = 'idle' | 'connecting' | 'ready' | 'disconnected';

const ROOM_STORAGE_KEY = 'chessyfy-online-room';

function colorFromRoom(room: OnlineRoom | null, username: string | undefined): Color | null {
  if (!room || !username) return null;
  if (room.players.w?.username === username) return 'w';
  if (room.players.b?.username === username) return 'b';
  return null;
}

export function useOnlineGame() {
  const token = useAuth((s) => s.token);
  const username = useAuth((s) => s.user?.username);
  const [status, setStatus] = useState<OnlineStatus>('idle');
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [color, setColor] = useState<Color | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [gameRecord, setGameRecord] = useState<UserGame | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const colorRef = useRef<Color | null>(null);
  const usernameRef = useRef<string | undefined>(username);
  usernameRef.current = username;
  const retryRef = useRef(0);
  const reconnectTimer = useRef<number | null>(null);
  const manualCloseRef = useRef(false);

  const send = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== 1) {
      setError('Нет соединения с сервером. Подождите секунду…');
      return false;
    }
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  useEffect(() => {
    if (!token) {
      setStatus('idle');
      setRoom(null);
      setColor(null);
      setGameRecord(null);
      roomCodeRef.current = null;
      colorRef.current = null;
      return;
    }
    const url = accountWsUrl();
    if (!url) {
      setStatus('disconnected');
      setError('Онлайн-сервер не настроен');
      return;
    }

    let disposed = false;

    const connect = () => {
      if (disposed) return;
      manualCloseRef.current = false;
      setStatus('connecting');
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setStatus('disconnected');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = String(message.type ?? '');
        switch (type) {
          case 'auth_ok': {
            setStatus('ready');
            retryRef.current = 0;
            const saved = roomCodeRef.current ?? (() => {
              try {
                return sessionStorage.getItem(ROOM_STORAGE_KEY);
              } catch {
                return null;
              }
            })();
            if (saved) {
              roomCodeRef.current = saved;
              ws.send(JSON.stringify({ type: 'rejoin_room', code: saved }));
            }
            break;
          }
          case 'auth_error': {
            setStatus('disconnected');
            setError(String(message.message ?? 'Сессия истекла'));
            break;
          }
          case 'room_created': {
            const nextRoom = message.room as OnlineRoom;
            const nextColor = (message.color as Color) ?? 'w';
            roomCodeRef.current = nextRoom.code;
            colorRef.current = nextColor;
            try {
              sessionStorage.setItem(ROOM_STORAGE_KEY, nextRoom.code);
            } catch {
              // ignore
            }
            setRoom(nextRoom);
            setColor(nextColor);
            setGameRecord(null);
            setError(null);
            setNotice(null);
            break;
          }
          case 'room_joined': {
            const nextRoom = message.room as OnlineRoom;
            const nextColor = (message.color as Color) ?? colorFromRoom(nextRoom, usernameRef.current);
            if (nextRoom.code) roomCodeRef.current = nextRoom.code;
            if (nextColor) colorRef.current = nextColor;
            try {
              sessionStorage.setItem(ROOM_STORAGE_KEY, nextRoom.code);
            } catch {
              // ignore
            }
            setRoom(nextRoom);
            if (nextColor) setColor(nextColor);
            setGameRecord(null);
            setError(null);
            setNotice(null);
            break;
          }
          case 'room_update': {
            const nextRoom = message.room as OnlineRoom;
            if (nextRoom) setRoom(nextRoom);
            if (!colorRef.current) {
              const derived = colorFromRoom(nextRoom, usernameRef.current);
              if (derived) {
                colorRef.current = derived;
                setColor(derived);
              }
            }
            break;
          }
          case 'move_made': {
            const nextRoom = message.room as OnlineRoom;
            if (nextRoom) setRoom(nextRoom);
            setError(null);
            setNotice(null);
            break;
          }
          case 'game_over': {
            const nextRoom = message.room as OnlineRoom;
            if (nextRoom) setRoom(nextRoom);
            const nextColor = (message.color as Color) ?? colorRef.current;
            if (nextColor) {
              colorRef.current = nextColor;
              setColor(nextColor);
            }
            if (message.game) {
              const record = message.game as UserGame;
              setGameRecord(record);
              useGames.getState().addGame(record);
            }
            if (message.user) {
              // Server sends the updated public profile with online rating and stats.
              const auth = useAuth.getState();
              const updated = message.user as NonNullable<ReturnType<typeof useAuth.getState>['user']>;
              auth.setUser(updated);
              useGames.getState().mergeGames(updated.games ?? []);
            }
            setError(null);
            setNotice(null);
            break;
          }
          case 'draw_offered': {
            setNotice('Соперник предлагает ничью');
            setRoom((prev) => (prev ? { ...prev, drawOffer: (message.from as Color) ?? prev.drawOffer } : prev));
            break;
          }
          case 'draw_declined': {
            setNotice('Соперник отклонил предложение ничьей');
            setRoom((prev) => (prev ? { ...prev, drawOffer: null } : prev));
            break;
          }
          case 'opponent_disconnected': {
            setNotice('Соперник отключился. Ждём возвращения…');
            break;
          }
          case 'opponent_reconnected': {
            setNotice('Соперник вернулся в игру');
            if (message.room) setRoom(message.room as OnlineRoom);
            break;
          }
          case 'opponent_left': {
            if (message.room) setRoom(message.room as OnlineRoom);
            setNotice('Соперник покинул комнату');
            break;
          }
          case 'rematch_requested': {
            setNotice('Соперник предлагает реванш');
            break;
          }
          case 'rematch_started': {
            const nextRoom = message.room as OnlineRoom;
            const derived = colorFromRoom(nextRoom, usernameRef.current);
            if (derived) {
              colorRef.current = derived;
              setColor(derived);
            }
            setRoom(nextRoom);
            setGameRecord(null);
            setNotice(null);
            setError(null);
            break;
          }
          case 'left_room': {
            roomCodeRef.current = null;
            colorRef.current = null;
            try {
              sessionStorage.removeItem(ROOM_STORAGE_KEY);
            } catch {
              // ignore
            }
            setRoom(null);
            setColor(null);
            setGameRecord(null);
            setNotice(null);
            break;
          }
          case 'error': {
            const text = String(message.message ?? 'Ошибка онлайн-игры');
            setError(text);
            if (/не найдена|не участвуете|уже завершена/.test(text)) {
              roomCodeRef.current = null;
              try {
                sessionStorage.removeItem(ROOM_STORAGE_KEY);
              } catch {
                // ignore
              }
            }
            break;
          }
          default:
            break;
        }
      };

      ws.onclose = () => {
        if (disposed || manualCloseRef.current) return;
        setStatus('disconnected');
        if (retryRef.current < 5) {
          retryRef.current += 1;
          reconnectTimer.current = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        if (!disposed) setStatus('disconnected');
      };
    };

    connect();

    return () => {
      disposed = true;
      manualCloseRef.current = true;
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const createRoom = useCallback(() => {
    setError(null);
    setNotice(null);
    send({ type: 'create_room' });
  }, [send]);

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (code.length < 4) {
        setError('Введите код комнаты');
        return;
      }
      setError(null);
      setNotice(null);
      send({ type: 'join_room', code });
    },
    [send],
  );

  const leaveRoom = useCallback(() => {
    const code = roomCodeRef.current;
    if (code && wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'leave_room', code }));
    } else {
      roomCodeRef.current = null;
      colorRef.current = null;
      setRoom(null);
      setColor(null);
      setGameRecord(null);
      try {
        sessionStorage.removeItem(ROOM_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const sendMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      const code = roomCodeRef.current;
      if (!code) return;
      send({ type: 'move', code, from, to, promotion });
    },
    [send],
  );

  const resign = useCallback(() => {
    const code = roomCodeRef.current;
    if (code) send({ type: 'resign', code });
  }, [send]);

  const offerDraw = useCallback(() => {
    const code = roomCodeRef.current;
    if (code) send({ type: 'offer_draw', code });
  }, [send]);

  const acceptDraw = useCallback(() => {
    const code = roomCodeRef.current;
    if (code) send({ type: 'accept_draw', code });
  }, [send]);

  const declineDraw = useCallback(() => {
    const code = roomCodeRef.current;
    if (code) send({ type: 'decline_draw', code });
  }, [send]);

  const requestRematch = useCallback(() => {
    const code = roomCodeRef.current;
    if (code) send({ type: 'rematch', code });
  }, [send]);

  const clearError = useCallback(() => setError(null), []);

  return {
    status,
    room,
    color,
    error,
    notice,
    gameRecord,
    createRoom,
    joinRoom,
    leaveRoom,
    sendMove,
    resign,
    offerDraw,
    acceptDraw,
    declineDraw,
    requestRematch,
    clearError,
  };
}
