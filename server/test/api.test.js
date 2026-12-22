import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';

const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessyfy-test-'));
let server;
let baseUrl;

before(async () => {
  const store = createStore({ storageDir });
  const app = createApp(store);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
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
});
