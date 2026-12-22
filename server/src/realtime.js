import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const DISCONNECT_FORFEIT_MS = 45_000;

function makeCode() {
  let code = '';
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i += 1) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return code;
}

function safeSend(ws, payload) {
  if (!ws || ws.readyState !== 1) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // socket closed between check and send
  }
}

function playerInfo(player) {
  if (!player) return null;
  return {
    username: player.username,
    displayName: player.displayName,
    rating: player.rating ?? 1200,
    connected: player.connected,
    look: player.look ?? null,
  };
}

function gameResult(chess) {
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'b' : 'w';
    return { over: true, result: winner === 'w' ? '1-0' : '0-1', reason: 'Мат', winner };
  }
  if (chess.isStalemate()) return { over: true, result: '1/2-1/2', reason: 'Пат', winner: null };
  if (chess.isInsufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'Недостаточно материала', winner: null };
  if (chess.isThreefoldRepetition()) return { over: true, result: '1/2-1/2', reason: 'Троекратное повторение', winner: null };
  if (chess.isDrawByFiftyMoves()) return { over: true, result: '1/2-1/2', reason: 'Правило 50 ходов', winner: null };
  if (chess.isDraw()) return { over: true, result: '1/2-1/2', reason: 'Ничья', winner: null };
  return { over: false, result: '*', reason: '', winner: null };
}

export function createRealtimeServer({ server, userStore }) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const rooms = new Map();

  function serializeRoom(room) {
    const last = room.moves[room.moves.length - 1] ?? null;
    return {
      code: room.code,
      fen: room.chess.fen(),
      turn: room.chess.turn(),
      moves: room.moves,
      lastMove: last ? { from: last.from, to: last.to } : null,
      players: {
        w: playerInfo(room.players.w),
        b: playerInfo(room.players.b),
      },
      started: Boolean(room.players.w && room.players.b),
      over: room.over,
      result: room.result,
      reason: room.reason,
      check: room.chess.isCheck(),
      drawOffer: room.drawOffer,
      rematch: room.rematch,
      createdAt: room.createdAt,
    };
  }

  function broadcast(room, payload, exceptColor = null) {
    for (const color of ['w', 'b']) {
      if (color === exceptColor) continue;
      const player = room.players[color];
      safeSend(player?.ws, payload);
    }
  }

  function clearDisconnectTimer(room) {
    if (room.disconnectTimer) {
      clearTimeout(room.disconnectTimer);
      room.disconnectTimer = null;
    }
  }

  function cleanupRoom(room) {
    clearDisconnectTimer(room);
    for (const color of ['w', 'b']) {
      const player = room.players[color];
      if (player?.ws && player.ws.roomCode === room.code) {
        player.ws.roomCode = null;
      }
    }
    rooms.delete(room.code);
  }

  function finishRoom(room, result, reason) {
    if (room.over) return;
    clearDisconnectTimer(room);
    room.over = true;
    room.result = result;
    room.reason = reason;
    room.drawOffer = null;
    const white = room.players.w;
    const black = room.players.b;
    let records = null;
    if (white && black) {
      try {
        records = userStore.recordOnlineGame({
          whiteUserId: white.userId,
          blackUserId: black.userId,
          whiteName: white.displayName,
          blackName: black.displayName,
          pgn: room.chess.pgn(),
          moves: room.moves,
          finalFen: room.chess.fen(),
          result,
          reason,
        });
      } catch (error) {
        console.warn('[chessyfy-realtime] Could not record online game:', error.message);
      }
    }
    const base = {
      type: 'game_over',
      code: room.code,
      result,
      reason,
      pgn: room.chess.pgn(),
      finalFen: room.chess.fen(),
      moves: room.moves,
      room: serializeRoom(room),
    };
    for (const color of ['w', 'b']) {
      const player = room.players[color];
      if (!player) continue;
      const game = records ? (color === 'w' ? records.whiteGame : records.blackGame) : null;
      const user = records ? (color === 'w' ? records.white : records.black) : null;
      safeSend(player.ws, { ...base, color, game, user });
    }
  }

  function makeRoom(player, code) {
    const room = {
      code,
      chess: new Chess(),
      players: { w: player, b: null },
      moves: [],
      createdAt: Date.now(),
      started: false,
      over: false,
      result: '*',
      reason: '',
      drawOffer: null,
      rematch: { w: false, b: false },
      disconnectTimer: null,
    };
    rooms.set(code, room);
    return room;
  }

  function leaveCurrentRoom(ws, { explicit = false } = {}) {
    const code = ws.roomCode;
    if (!code) return;
    ws.roomCode = null;
    const room = rooms.get(code);
    if (!room) return;
    const color = room.players.w?.userId === ws.userId ? 'w' : room.players.b?.userId === ws.userId ? 'b' : null;
    if (!color) return;
    const player = room.players[color];
    if (!room.over && room.started && explicit) {
      const winner = color === 'w' ? 'b' : 'w';
      finishRoom(room, winner === 'w' ? '1-0' : '0-1', 'Соперник покинул партию');
    }
    room.players[color] = null;
    const otherColor = color === 'w' ? 'b' : 'w';
    const other = room.players[otherColor];
    if (other) {
      other.ws && (other.ws.roomCode = room.code);
      safeSend(other.ws, { type: 'opponent_left', code: room.code, room: serializeRoom(room) });
    } else {
      cleanupRoom(room);
    }
  }

  wss.on('connection', (ws) => {
    ws.userId = null;
    ws.username = null;
    ws.displayName = null;
    ws.rating = 1200;
    ws.roomCode = null;
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(String(raw));
      } catch {
        safeSend(ws, { type: 'error', message: 'Некорректный формат сообщения' });
        return;
      }
      if (!message || typeof message.type !== 'string') return;

      const type = message.type;
      if (type === 'ping') {
        safeSend(ws, { type: 'pong' });
        return;
      }

      if (type === 'auth') {
        const user = userStore.getUserByToken(message.token);
        if (!user) {
          safeSend(ws, { type: 'auth_error', message: 'Сессия истекла — войдите заново' });
          return;
        }
        ws.userId = user.id;
        ws.username = user.username;
        ws.displayName = user.displayName;
        ws.look = user.look ?? null;
        ws.rating = user.stats?.onlineRating ?? 1200;
        safeSend(ws, {
          type: 'auth_ok',
          user: { id: user.id, username: user.username, displayName: user.displayName },
        });
        return;
      }

      if (!ws.userId) {
        safeSend(ws, { type: 'error', message: 'Сначала войдите в аккаунт' });
        return;
      }

      if (type === 'create_room') {
        leaveCurrentRoom(ws, { explicit: true });
        let code = makeCode();
        while (rooms.has(code)) code = makeCode();
        const player = {
          userId: ws.userId,
          username: ws.username,
          displayName: ws.displayName,
          color: 'w',
          rating: ws.rating,
          look: ws.look ?? null,
          ws,
          connected: true,
        };
        const room = makeRoom(player, code);
        ws.roomCode = code;
        safeSend(ws, { type: 'room_created', code, color: 'w', room: serializeRoom(room) });
        return;
      }

      if (type === 'join_room' || type === 'rejoin_room') {
        const code = String(message.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'error', message: 'Комната не найдена или уже закрыта' });
          return;
        }
        let color = room.players.w?.userId === ws.userId ? 'w' : room.players.b?.userId === ws.userId ? 'b' : null;
        if (!color) {
          if (type === 'rejoin_room') {
            safeSend(ws, { type: 'error', message: 'Вы не участвуете в этой партии' });
            return;
          }
          if (room.over) {
            safeSend(ws, { type: 'error', message: 'Эта партия уже завершена' });
            return;
          }
          if (room.players.b) {
            safeSend(ws, { type: 'error', message: 'В комнате уже два игрока' });
            return;
          }
          color = 'b';
          room.players.b = {
            userId: ws.userId,
            username: ws.username,
            displayName: ws.displayName,
            color: 'b',
            rating: ws.rating,
            look: ws.look ?? null,
            ws,
            connected: true,
          };
          room.started = true;
        } else {
          const player = room.players[color];
          clearDisconnectTimer(room);
          player.ws = ws;
          player.connected = true;
          player.displayName = ws.displayName;
          player.look = ws.look ?? player.look ?? null;
        }
        leaveCurrentRoom(ws, { explicit: false });
        ws.roomCode = code;
        room.players[color].ws = ws;
        safeSend(ws, { type: 'room_joined', code, color, room: serializeRoom(room) });
        broadcast(room, { type: 'room_update', room: serializeRoom(room) }, color);
        if (room.started && !room.over) {
          broadcast(room, { type: 'opponent_reconnected', code, room: serializeRoom(room) }, color);
        }
        return;
      }

      const code = String(message.code ?? '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        safeSend(ws, { type: 'error', message: 'Комната не найдена' });
        return;
      }
      const color = room.players.w?.userId === ws.userId ? 'w' : room.players.b?.userId === ws.userId ? 'b' : null;
      if (!color) {
        safeSend(ws, { type: 'error', message: 'Вы не участвуете в этой партии' });
        return;
      }
      const player = room.players[color];

      if (type === 'leave_room') {
        leaveCurrentRoom(ws, { explicit: true });
        safeSend(ws, { type: 'left_room', code });
        return;
      }

      if (type === 'move') {
        if (room.over) {
          safeSend(ws, { type: 'error', message: 'Партия уже завершена' });
          return;
        }
        if (!room.players.w || !room.players.b) {
          safeSend(ws, { type: 'error', message: 'Соперник ещё не присоединился' });
          return;
        }
        if (room.chess.turn() !== color) {
          safeSend(ws, { type: 'error', message: 'Сейчас не ваш ход' });
          return;
        }
        let move;
        try {
          move = room.chess.move({
            from: String(message.from ?? ''),
            to: String(message.to ?? ''),
            promotion: message.promotion ? String(message.promotion) : undefined,
          });
        } catch {
          safeSend(ws, { type: 'error', message: 'Недопустимый ход' });
          return;
        }
        room.drawOffer = null;
        room.moves.push({
          san: move.san,
          from: move.from,
          to: move.to,
          promotion: move.promotion,
          color: move.color,
        });
        const status = gameResult(room.chess);
        broadcast(room, {
          type: 'move_made',
          code: room.code,
          move: {
            san: move.san,
            from: move.from,
            to: move.to,
            promotion: move.promotion,
            color: move.color,
          },
          fen: room.chess.fen(),
          turn: room.chess.turn(),
          lastMove: { from: move.from, to: move.to },
          check: room.chess.isCheck(),
          over: status.over,
          result: status.result,
          reason: status.reason,
          room: serializeRoom(room),
        });
        if (status.over) finishRoom(room, status.result, status.reason);
        return;
      }

      if (type === 'resign') {
        if (room.over || !room.players.w || !room.players.b) return;
        const winner = color === 'w' ? 'b' : 'w';
        finishRoom(room, winner === 'w' ? '1-0' : '0-1', color === 'w' ? 'Белые сдались' : 'Чёрные сдались');
        return;
      }

      if (type === 'offer_draw') {
        if (room.over || !room.players.w || !room.players.b) return;
        room.drawOffer = color;
        broadcast(room, { type: 'draw_offered', code: room.code, from: color, room: serializeRoom(room) }, color);
        return;
      }

      if (type === 'decline_draw') {
        if (room.over) return;
        room.drawOffer = null;
        broadcast(room, { type: 'draw_declined', code: room.code, room: serializeRoom(room) });
        return;
      }

      if (type === 'accept_draw') {
        if (room.over || !room.drawOffer || room.drawOffer === color) return;
        finishRoom(room, '1/2-1/2', 'Ничья по договорённости');
        return;
      }

      if (type === 'rematch') {
        if (!room.over || !room.players.w || !room.players.b) return;
        room.rematch[color] = true;
        const otherColor = color === 'w' ? 'b' : 'w';
        if (room.rematch[otherColor]) {
          const white = room.players.w;
          const black = room.players.b;
          white.color = 'b';
          black.color = 'w';
          room.players = { w: black, b: white };
          room.chess = new Chess();
          room.moves = [];
          room.over = false;
          room.result = '*';
          room.reason = '';
          room.drawOffer = null;
          room.rematch = { w: false, b: false };
          broadcast(room, { type: 'rematch_started', code: room.code, room: serializeRoom(room) });
        } else {
          broadcast(room, { type: 'rematch_requested', code: room.code, from: color }, color);
        }
        return;
      }

      if (type === 'sync_state') {
        safeSend(ws, { type: 'room_update', room: serializeRoom(room) });
      }
    });

    ws.on('close', () => {
      const code = ws.roomCode;
      if (!code) return;
      ws.roomCode = null;
      const room = rooms.get(code);
      if (!room) return;
      const color = room.players.w?.userId === ws.userId ? 'w' : room.players.b?.userId === ws.userId ? 'b' : null;
      if (!color) return;
      const player = room.players[color];
      if (!player) return;
      player.connected = false;
      player.ws = null;
      broadcast(room, { type: 'opponent_disconnected', code: room.code }, color);
      if (!room.over && room.started) {
        clearDisconnectTimer(room);
        room.disconnectTimer = setTimeout(() => {
          if (!room.over && room.players[color] && !room.players[color].connected) {
            const winner = color === 'w' ? 'b' : 'w';
            finishRoom(room, winner === 'w' ? '1-0' : '0-1', 'Соперник отключился');
          }
        }, DISCONNECT_FORFEIT_MS);
      }
    });
  });

  // Heartbeat keeps Railway / proxies from dropping idle sockets.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        // ignore
      }
    }
  }, 25_000);
  heartbeat.unref?.();

  // Periodic cleanup of stale rooms.
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      const stale = now - room.createdAt > ROOM_TTL_MS;
      const empty = !room.players.w && !room.players.b;
      if (stale || empty) cleanupRoom(room);
    }
  }, 10 * 60 * 1000);
  cleanup.unref?.();

  wss.on('close', () => {
    clearInterval(heartbeat);
    clearInterval(cleanup);
    for (const room of rooms.values()) clearDisconnectTimer(room);
    rooms.clear();
  });

  return {
    wss,
    rooms,
    close: () =>
      new Promise((resolve) => {
        wss.close(() => resolve());
      }),
  };
}
