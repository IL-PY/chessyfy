import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { Arrow } from '../types';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export const ALL_SQUARES: Square[] = RANKS.flatMap((rank) => FILES.map((file) => `${file}${rank}` as Square));

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3.2,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_NAMES_RU: Record<PieceSymbol, string> = {
  p: 'пешка',
  n: 'конь',
  b: 'слон',
  r: 'ладья',
  q: 'ферзь',
  k: 'король',
};

export function isSquare(value: string): value is Square {
  return /^[a-h][1-8]$/.test(value);
}

export function isLightSquare(square: string): boolean {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return (file + rank) % 2 === 1;
}

/** Returns 0..7 column/row in visual coordinates for the given orientation. */
export function squareToDisplay(square: string, orientation: Color): { col: number; row: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  if (orientation === 'w') return { col: file, row: 7 - rank };
  return { col: 7 - file, row: rank };
}

export function displayToSquare(col: number, row: number, orientation: Color): Square | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const file = orientation === 'w' ? col : 7 - col;
  const rank = orientation === 'w' ? 7 - row : row;
  return `${FILES[file]}${rank + 1}` as Square;
}

export function findKing(chess: Chess, color: Color): Square | null {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === color) return cell.square;
    }
  }
  return null;
}

export function getCheckSquare(chess: Chess): Square | null {
  if (!chess.isCheck()) return null;
  return findKing(chess, chess.turn());
}

export function parseUci(uci: string): { from: Square; to: Square; promotion?: 'q' | 'r' | 'b' | 'n' } | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promotion = uci.length > 4 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined;
  return { from, to, promotion };
}

export function moveToUci(move: { from: string; to: string; promotion?: string }): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

export function moveToArrow(move: { from: string; to: string }, color?: string): Arrow {
  return { from: move.from, to: move.to, color };
}

export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export interface CapturedSummary {
  /** Pieces captured BY white (i.e. black pieces). */
  byWhite: PieceSymbol[];
  /** Pieces captured BY black (i.e. white pieces). */
  byBlack: PieceSymbol[];
  /** Positive = white is ahead in material. */
  diff: number;
}

export function capturedFromHistory(history: Move[]): CapturedSummary {
  const byWhite: PieceSymbol[] = [];
  const byBlack: PieceSymbol[] = [];
  let diff = 0;
  for (const move of history) {
    if (!move.captured) continue;
    if (move.color === 'w') {
      byWhite.push(move.captured);
      diff += PIECE_VALUES[move.captured];
    } else {
      byBlack.push(move.captured);
      diff -= PIECE_VALUES[move.captured];
    }
  }
  const order: Record<PieceSymbol, number> = { q: 0, r: 1, b: 2, n: 3, p: 4, k: 5 };
  byWhite.sort((a, b) => order[a] - order[b]);
  byBlack.sort((a, b) => order[a] - order[b]);
  return { byWhite, byBlack, diff: Math.round(diff * 10) / 10 };
}

export function formatClock(ms: number): string {
  if (ms === null || ms === undefined) return '∞';
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  if (safe < 20_000 && totalSeconds < 20) {
    const tenths = Math.floor((safe % 1000) / 100);
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('ru-RU').format(value);
}

export function formatDateRu(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' }).format(date);
}

export function pluralRu(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

/** Creates a Chess instance from FEN, returning null instead of throwing. */
export function safeChess(fen: string): Chess | null {
  try {
    return new Chess(fen);
  } catch {
    return null;
  }
}

/** Replays a SAN line from a starting FEN and returns FENs for every step. */
export function lineFens(startFen: string | undefined, sans: string[]): { fens: string[]; moves: Move[] } | null {
  try {
    const chess = startFen ? new Chess(startFen) : new Chess();
    const fens = [chess.fen()];
    const moves: Move[] = [];
    for (const san of sans) {
      const move = chess.move(san);
      moves.push(move);
      fens.push(chess.fen());
    }
    return { fens, moves };
  } catch {
    return null;
  }
}

/** Plays a list of UCI moves from FEN and returns verbose moves. */
export function replayUci(startFen: string, ucis: string[]): Move[] | null {
  try {
    const chess = new Chess(startFen);
    const moves: Move[] = [];
    for (const uci of ucis) {
      const parsed = parseUci(uci);
      if (!parsed) return null;
      moves.push(chess.move(parsed));
    }
    return moves;
  } catch {
    return null;
  }
}
