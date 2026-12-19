import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { evalToWhiteProbability, evaluate, findBestMove, formatEval, MATE_SCORE, quickEval } from './lib/engine';

const NO_STYLE = { randomness: 0, blunderChance: 0, aggression: 0 };

describe('chess engine', () => {
  it('evaluates the starting position as roughly equal', () => {
    expect(Math.abs(evaluate(new Chess()))).toBeLessThan(20);
  });

  it('prefers being up a queen', () => {
    const upQueen = evaluate(new Chess('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
    expect(upQueen).toBeGreaterThan(500);
  });

  it('finds a mate in one (back-rank tactic)', () => {
    const result = findBestMove('3r2k1/5ppp/8/1Q6/8/8/5PPP/4R1K1 w - - 0 1', {
      ...NO_STYLE,
      depth: 2,
      timeMs: 1500,
    });
    expect(result).not.toBeNull();
    expect(['Re8+', 'Qe8+']).toContain(result!.san);
    expect(result!.score).toBeGreaterThan(MATE_SCORE - 1000);
  });

  it('finds the knight fork Nxc7+', () => {
    const result = findBestMove('r3k2r/ppp2ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1', {
      ...NO_STYLE,
      depth: 2,
      timeMs: 1500,
    });
    expect(result).not.toBeNull();
    expect(result!.san).toBe('Nxc7+');
  });

  it('returns null when the game is already over', () => {
    const checkmate = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(new Chess(checkmate).isCheckmate()).toBe(true);
    expect(findBestMove(checkmate, { ...NO_STYLE, depth: 2, timeMs: 300 })).toBeNull();
  });

  it('formats evaluations and mate scores', () => {
    expect(formatEval(0)).toBe('0.0');
    expect(formatEval(150)).toBe('+1.5');
    expect(formatEval(-80)).toBe('−0.8');
    expect(formatEval(MATE_SCORE - 3)).toMatch(/^Мат в/);
    expect(evalToWhiteProbability(0)).toBeCloseTo(0.5, 2);
    expect(evalToWhiteProbability(MATE_SCORE - 1)).toBeGreaterThan(0.9);
    expect(quickEval('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBeGreaterThan(500);
  });
});
