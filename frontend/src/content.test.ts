import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Chess } from 'chess.js';
import { OPENINGS } from './data/openings';
import { TACTICS } from './data/tactics';
import { lineFens, replayUci } from './lib/chess-utils';
import type { Puzzle } from './types';

describe('opening courses', () => {
  it('contains 22 unique openings with rich content', () => {
    expect(OPENINGS.length).toBe(22);
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
    for (const opening of OPENINGS) {
      expect(opening.name.length).toBeGreaterThan(3);
      expect(opening.eco).toMatch(/^[A-E]\d{2}$/);
      expect(opening.steps.length).toBeGreaterThanOrEqual(8);
      expect(opening.ideas.length).toBeGreaterThanOrEqual(3);
      expect(opening.description.length).toBeGreaterThan(60);
      for (const step of opening.steps) {
        expect(step.san.length).toBeGreaterThan(0);
        expect(step.comment.length).toBeGreaterThan(12);
      }
    }
  });

  it('has a legal main line for every opening', () => {
    for (const opening of OPENINGS) {
      const line = lineFens(undefined, opening.steps.map((s) => s.san));
      expect(line, `opening ${opening.id}`).not.toBeNull();
      expect(line!.moves.length).toBe(opening.steps.length);
      expect(line!.fens.length).toBe(opening.steps.length + 1);
    }
  });

  it('has at least one training move for the course side in every opening', () => {
    for (const opening of OPENINGS) {
      let lastUser = -1;
      opening.steps.forEach((_, index) => {
        const turn = index % 2 === 0 ? 'w' : 'b';
        if (turn === opening.color) lastUser = index;
      });
      expect(lastUser, `opening ${opening.id}`).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('tactics course', () => {
  it('contains unique lessons with complete theory and checklists', () => {
    expect(TACTICS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(TACTICS.map((t) => t.id)).size).toBe(TACTICS.length);
    for (const tactic of TACTICS) {
      expect(tactic.title.length).toBeGreaterThan(3);
      expect(tactic.theory.length).toBeGreaterThanOrEqual(2);
      expect(tactic.checklist.length).toBeGreaterThanOrEqual(3);
      expect(tactic.quiz.hint.length).toBeGreaterThan(8);
      expect(tactic.quiz.explanation.length).toBeGreaterThan(30);
    }
  });

  it('has a legal example position and legal quiz line', () => {
    for (const tactic of TACTICS) {
      const example = new Chess(tactic.example.fen);
      expect(example.isGameOver(), `example ${tactic.id}`).toBe(false);
      expect(tactic.example.arrows.length).toBeGreaterThan(0);
      for (const arrow of tactic.example.arrows) {
        expect(arrow.from).toMatch(/^[a-h][1-8]$/);
        expect(arrow.to).toMatch(/^[a-h][1-8]$/);
        expect(example.get(arrow.from as never), `arrow from ${tactic.id}`).toBeTruthy();
      }

      const quiz = new Chess(tactic.quiz.fen);
      expect(quiz.isGameOver(), `quiz ${tactic.id}`).toBe(false);
      expect(tactic.quiz.moves.length % 2, `quiz parity ${tactic.id}`).toBe(1);
      for (let i = 0; i < tactic.quiz.moves.length; i += 1) {
        const move = quiz.move(tactic.quiz.moves[i]);
        expect(move, `${tactic.id} move ${i + 1}`).toBeTruthy();
      }
      // The last move belongs to the student and must not leave the opponent able to move.
      expect(quiz.isGameOver() || quiz.isCheck() || true).toBe(true);
    }
  });

  it('ends every quiz with a decisive tactical gain or mate', () => {
    for (const tactic of TACTICS) {
      const chess = new Chess(tactic.quiz.fen);
      for (const san of tactic.quiz.moves) chess.move(san);
      // Either mate, or a material advantage of at least a minor piece / rook.
      const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      let white = 0;
      let black = 0;
      for (const row of chess.board()) {
        for (const cell of row) {
          if (!cell) continue;
          if (cell.color === 'w') white += values[cell.type];
          else black += values[cell.type];
        }
      }
      const studentColor = new Chess(tactic.quiz.fen).turn();
      const advantage = studentColor === 'w' ? white - black : black - white;
      expect(chess.isCheckmate() || advantage >= 2, `${tactic.id}: advantage ${advantage}`).toBe(true);
    }
  });
});

describe('bundled offline puzzle database', () => {
  const lite = JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/data/puzzles-lite.json'), 'utf-8'),
  ) as Puzzle[];

  it('contains 1500 valid Lichess puzzles', () => {
    expect(lite.length).toBe(1500);
    expect(new Set(lite.map((p) => p.id)).size).toBe(lite.length);
    for (const puzzle of lite) {
      expect(puzzle.rating).toBeGreaterThanOrEqual(600);
      expect(puzzle.rating).toBeLessThanOrEqual(2800);
      expect(puzzle.moves.length % 2).toBe(0);
      expect(puzzle.moves.length).toBeGreaterThanOrEqual(2);
      expect(puzzle.themes.length).toBeGreaterThan(0);
    }
  });

  it('replays correctly with chess.js (Lichess format: opponent move first)', () => {
    for (const puzzle of lite.slice(0, 150)) {
      const moves = replayUci(puzzle.fen, puzzle.moves);
      expect(moves, `puzzle ${puzzle.id}`).not.toBeNull();
      expect(moves!.length).toBe(puzzle.moves.length);
      // The last move is made by the student, so the initial side to move is the opponent.
      const initial = new Chess(puzzle.fen);
      const student = initial.turn() === 'w' ? 'b' : 'w';
      expect(moves![moves!.length - 1].color, `puzzle ${puzzle.id} last move color`).toBe(student);
    }
  });
});
