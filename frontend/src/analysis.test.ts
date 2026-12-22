import { describe, expect, it } from 'vitest';
import { analyzeGame } from './lib/analysis';
import type { GameMove } from './types';

function moves(list: [string, string, string, 'w' | 'b'][]): GameMove[] {
  return list.map(([san, from, to, color]) => ({ san, from, to, color }));
}

describe('engine game analysis', () => {
  it(
    'awards brilliant only for a heavy-piece sacrifice that forces mate',
    async () => {
      // Réti — Tartakower, Vienna 1910: 9.Qd8+!! Kxd8 10.Bg5+ Kc7 11.Bd8#
      const analysis = await analyzeGame({
        initialFen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9',
        moves: moves([
          ['Qd8+', 'd3', 'd8', 'w'],
          ['Kxd8', 'e8', 'd8', 'b'],
          ['Bg5+', 'd2', 'g5', 'w'],
          ['Kc7', 'd8', 'c7', 'b'],
          ['Bd8#', 'g5', 'd8', 'w'],
        ]),
      });

      const queenSac = analysis.moves[0];
      expect(queenSac.san).toBe('Qd8+');
      expect(queenSac.quality).toBe('brilliant');
      expect(queenSac.isBest).toBe(true);
      expect(queenSac.isSacrifice).toBe(true);
      expect(queenSac.lossCp).toBe(0);

      // Delivering mate is a great move, not a brilliant one.
      const mate = analysis.moves[4];
      expect(mate.san).toBe('Bd8#');
      expect(mate.quality).toBe('great');

      const brilliants = analysis.moves.filter((move) => move.quality === 'brilliant');
      expect(brilliants).toHaveLength(1);
      expect(analysis.summary.white.brilliant).toBe(1);
      expect(analysis.summary.black.brilliant).toBe(0);
    },
    30_000,
  );

  it(
    'does not award brilliant for a queen sacrifice without a forced mate',
    async () => {
      // 1.e4 e5 2.Qh5 Nc6 3.Qxe5+?? Nxe5 — the queen is simply lost.
      const analysis = await analyzeGame({
        moves: moves([
          ['e4', 'e2', 'e4', 'w'],
          ['e5', 'e7', 'e5', 'b'],
          ['Qh5', 'd1', 'h5', 'w'],
          ['Nc6', 'b8', 'c6', 'b'],
          ['Qxe5+', 'h5', 'e5', 'w'],
          ['Nxe5', 'c6', 'e5', 'b'],
        ]),
      });

      expect(analysis.moves.some((move) => move.quality === 'brilliant')).toBe(false);
      expect(['mistake', 'blunder']).toContain(analysis.moves[4].quality);
    },
    30_000,
  );
});
