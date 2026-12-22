import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { createRealtimeServer } from '../src/realtime.js';
import { createStore } from '../src/store.js';
import { createUserStore } from '../src/userStore.js';

const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessyfy-test-'));
let server;
let baseUrl;
let realtime;
let userStore;

before(async () => {
  const store = createStore({ storageDir });
  userStore = createUserStore({ storageDir });
  const app = createApp(store, userStore);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  realtime = createRealtimeServer({ server, userStore });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  for (const ws of realtime.wss.clients) ws.terminate();
  await new Promise((resolve) => realtime.wss.close(() => resolve()));
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(storageDir, { recursive: true, force: true });
});

describe('Chessyfy API', () => {
  it('responds to health checks with 50 000 puzzles', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.puzzles, 50_000);
  });

  it('returns meta with theme and level counts', async () => {
    const res = await fetch(`${baseUrl}/api/meta`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.total, 50_000);
    assert.equal(body.source, 'api');
    assert.ok(body.levels.easy > 0 && body.levels.expert > 0);
    assert.ok(body.themes.fork > 0 && body.themes.smothered > 0);
    assert.ok(body.themes.skewer > 0 && body.themes['mate-patterns'] > 0);
    assert.ok(body.themes.defense > 0 && body.themes.special > 0);
    assert.equal(body.themes.all, 50_000);
  });

  it('serves a random puzzle matching the requested filter', async () => {
    const res = await fetch(`${baseUrl}/api/puzzles/next?theme=fork&level=medium`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.puzzle.id);
    assert.ok(body.puzzle.rating >= 1200 && body.puzzle.rating < 1600);
    assert.ok(body.puzzle.themes.includes('fork'));
    assert.equal(body.puzzle.moves.length % 2, 0);
  });

  it('respects the exclude list when alternatives exist', async () => {
    const first = await (await fetch(`${baseUrl}/api/puzzles/next?theme=pin&level=medium`)).json();
    const second = await (await fetch(`${baseUrl}/api/puzzles/next?theme=pin&level=medium&exclude=${first.puzzle.id}`)).json();
    assert.notEqual(first.puzzle.id, second.puzzle.id);
  });

  it('returns the same daily puzzle for the same day', async () => {
    const a = await (await fetch(`${baseUrl}/api/puzzles/daily`)).json();
    const b = await (await fetch(`${baseUrl}/api/puzzles/daily`)).json();
    assert.equal(a.puzzle.id, b.puzzle.id);
    assert.match(a.date, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('finds puzzles by id and 404s for unknown ids', async () => {
    const list = await (await fetch(`${baseUrl}/api/puzzles?theme=mate2&level=hard&limit=3`)).json();
    assert.equal(list.items.length, 3);
    const one = await (await fetch(`${baseUrl}/api/puzzles/${list.items[0].id}`)).json();
    assert.equal(one.puzzle.id, list.items[0].id);
    const missing = await fetch(`${baseUrl}/api/puzzles/does-not-exist`);
    assert.equal(missing.status, 404);
  });

  it('validates leaderboard submissions and ranks new scores', async () => {
    const bad = await fetch(`${baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'x', score: -5, mode: 'rush' }),
    });
    assert.equal(bad.status, 400);

    const created = await fetch(`${baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '  Тестер <b>  ', score: 42, solved: 120, mode: 'rush' }),
    });
    assert.equal(created.status, 201);
    const body = await created.json();
    assert.equal(body.entry.name, 'Тестер b');
    assert.equal(body.entry.score, 42);
    assert.equal(body.entries[0].name, 'Тестер b');

    const board = await (await fetch(`${baseUrl}/api/leaderboard?mode=rush`)).json();
    assert.equal(board.entries[0].score, 42);
  });

  it('registers, logs in and syncs progress with token auth', async () => {
    const register = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester', password: 'secret123', displayName: 'Тестер' }),
    });
    assert.equal(register.status, 201);
    const auth = await register.json();
    assert.ok(auth.token.length > 20);
    assert.equal(auth.user.displayName, 'Тестер');

    const duplicate = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester', password: 'secret123' }),
    });
    assert.equal(duplicate.status, 400);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const headers = { Authorization: `Bearer ${auth.token}`, 'Content-Type': 'application/json' };
    const me = await (await fetch(`${baseUrl}/api/auth/me`, { headers })).json();
    assert.equal(me.user.username, 'tester');

    const synced = await (
      await fetch(`${baseUrl}/api/profile/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          progress: {
            gamesPlayed: 4,
            wins: 3,
            puzzlesSolved: 12,
            puzzleRating: 1310,
            activity: { '2026-12-22': 5 },
            ratingHistory: [{ date: '2026-12-22', puzzle: 1310 }],
          },
        }),
      })
    ).json();
    assert.equal(synced.user.stats.gamesPlayed, 4);
    assert.equal(synced.user.stats.puzzlesSolved, 12);
    assert.equal(synced.user.stats.activity['2026-12-22'], 5);

    // Profile appearance: valid values persist, unknown ones fall back.
    const lookUpdate = await (
      await fetch(`${baseUrl}/api/profile`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          look: {
            avatarGlyph: '♞',
            avatarColor: 'ocean',
            avatarFrame: 'gold',
            banner: 'sunset',
            accent: 'rose',
            title: 'tactician',
          },
        }),
      })
    ).json();
    assert.equal(lookUpdate.user.look.avatarGlyph, '♞');
    assert.equal(lookUpdate.user.look.avatarColor, 'ocean');
    assert.equal(lookUpdate.user.look.avatarFrame, 'gold');
    assert.equal(lookUpdate.user.look.banner, 'sunset');
    assert.equal(lookUpdate.user.look.accent, 'rose');
    assert.equal(lookUpdate.user.look.title, 'tactician');

    const badLook = await (
      await fetch(`${baseUrl}/api/profile`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ look: { avatarGlyph: '<script>', avatarColor: 'hacker', banner: 'nope', title: 'admin' } }),
      })
    ).json();
    assert.equal(badLook.user.look.avatarGlyph, '♞');
    assert.equal(badLook.user.look.avatarColor, 'ocean');
    assert.equal(badLook.user.look.banner, 'sunset');
    assert.equal(badLook.user.look.title, 'tactician');

    const saved = await (
      await fetch(`${baseUrl}/api/games`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          game: {
            mode: 'bot',
            opponent: 'Лис',
            playerColor: 'w',
            result: 'win',
            reason: 'Мат',
            pgn: '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#',
            finalFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 4 4',
            moves: [
              { san: 'e4', from: 'e2', to: 'e4', color: 'w' },
              { san: 'e5', from: 'e7', to: 'e5', color: 'b' },
            ],
          },
        }),
      })
    ).json();
    assert.ok(saved.game.id);
    const gameId = saved.game.id;
    const one = await (await fetch(`${baseUrl}/api/games/${gameId}`, { headers })).json();
    assert.equal(one.game.opponent, 'Лис');
    const analyzed = await (
      await fetch(`${baseUrl}/api/games/${gameId}/analysis`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ analysis: { moves: [], summary: { white: { brilliant: 1 }, black: { brilliant: 0 } } } }),
      })
    ).json();
    assert.equal(analyzed.user.stats.analysesCount, 1);
    assert.equal(analyzed.user.stats.brilliantMoves, 1);
  });

  it('changes the password and signs out other sessions', async () => {
    const register = async (username, password) =>
      (
        await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        })
      ).json();
    const first = await register('pw_user', 'oldpass1');
    const secondLogin = await (
      await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'pw_user', password: 'oldpass1' }),
      })
    ).json();
    assert.ok(first.token && secondLogin.token && first.token !== secondLogin.token);

    const headers = { Authorization: `Bearer ${first.token}`, 'Content-Type': 'application/json' };
    const wrongCurrent = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: 'nope', newPassword: 'newpass1' }),
    });
    assert.equal(wrongCurrent.status, 400);

    const tooShort = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: 'oldpass1', newPassword: '123' }),
    });
    assert.equal(tooShort.status, 400);

    const same = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: 'oldpass1', newPassword: 'oldpass1' }),
    });
    assert.equal(same.status, 400);

    const changed = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword: 'oldpass1', newPassword: 'newpass2' }),
    });
    assert.equal(changed.status, 200);
    const payload = await changed.json();
    assert.equal(payload.ok, true);
    assert.equal(payload.user.username, 'pw_user');

    const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'pw_user', password: 'oldpass1' }),
    });
    assert.equal(oldLogin.status, 401);
    const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'pw_user', password: 'newpass2' }),
    });
    assert.equal(newLogin.status, 200);

    // Current session stays valid, the other one is revoked.
    assert.equal((await fetch(`${baseUrl}/api/auth/me`, { headers })).status, 200);
    const otherMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${secondLogin.token}` },
    });
    assert.equal(otherMe.status, 401);
  });

  it('plays an online game between two friends over WebSocket', async () => {
    const reg = async (username) =>
      (
        await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password: 'secret123', displayName: username }),
        })
      ).json();
    const a = await reg('online_a');
    const b = await reg('online_b');
    const open = (token) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`${baseUrl.replace('http', 'ws')}/ws`);
        const inbox = [];
        ws.on('message', (raw) => {
          const msg = JSON.parse(String(raw));
          inbox.push(msg);
          if (msg.type === 'auth_ok') resolve({ ws, inbox });
        });
        ws.on('error', reject);
        ws.on('open', () => ws.send(JSON.stringify({ type: 'auth', token })));
      });
    const waitFor = (inbox, type, timeout = 3000, from = 0) =>
      new Promise((resolve, reject) => {
        const started = Date.now();
        const tick = () => {
          const found = inbox.slice(from).find((msg) => msg.type === type);
          if (found) return resolve(found);
          if (Date.now() - started > timeout) return reject(new Error(`timeout waiting for ${type}`));
          setTimeout(tick, 20);
        };
        tick();
      });

    const wa = await open(a.token);
    const wb = await open(b.token);
    wa.ws.send(JSON.stringify({ type: 'create_room' }));
    const created = await waitFor(wa.inbox, 'room_created');
    wb.ws.send(JSON.stringify({ type: 'join_room', code: created.code }));
    const joined = await waitFor(wb.inbox, 'room_joined');
    assert.equal(joined.color, 'b');
    await waitFor(wa.inbox, 'room_update');

    wa.ws.send(JSON.stringify({ type: 'move', code: created.code, from: 'f2', to: 'f3' }));
    const move = await waitFor(wb.inbox, 'move_made');
    assert.equal(move.move.san, 'f3');
    assert.equal(move.turn, 'b');

    // Fool's mate: 1...e5 2.g4 Qh4#
    const aIndex = wa.inbox.length;
    wb.ws.send(JSON.stringify({ type: 'move', code: created.code, from: 'e7', to: 'e5' }));
    await waitFor(wa.inbox, 'move_made', 3000, aIndex);
    const bIndex = wb.inbox.length;
    wa.ws.send(JSON.stringify({ type: 'move', code: created.code, from: 'g2', to: 'g4' }));
    await waitFor(wb.inbox, 'move_made', 3000, bIndex);
    const overIndex = wa.inbox.length;
    wb.ws.send(JSON.stringify({ type: 'move', code: created.code, from: 'd8', to: 'h4' }));
    const over = await waitFor(wa.inbox, 'game_over', 3000, overIndex);
    assert.equal(over.result, '0-1');
    assert.ok(over.game && over.game.id);
    assert.equal(over.game.result, 'loss');
    assert.equal(over.user.stats.onlineGames, 1);
    assert.equal(over.user.stats.losses, 1);
    assert.equal(over.room.players.w.look.avatarColor, 'violet');
    assert.equal(over.room.players.b.look.title, 'default');

    wa.ws.close();
    wb.ws.close();
  });
});
