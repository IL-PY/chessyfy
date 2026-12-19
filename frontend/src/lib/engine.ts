import { Chess } from 'chess.js';

export const MATE_SCORE = 100_000;
const INF = 1_000_000;
const TIMEOUT = Symbol('engine-timeout');
const FILES = 'abcdefgh';

const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MIDDLE_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const KING_END_PST = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

const VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PSTS: Record<string, number[]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_MIDDLE_PST,
};

/**
 * chess.js `moves({ verbose: true })` computes SAN for every move, which is
 * ~15x slower than raw legal move generation. The engine only needs geometry,
 * so it uses the internal (but stable) `_moves({ legal: true })` generator.
 */
interface InternalMove {
  color: 'w' | 'b';
  from: number;
  to: number;
  piece: string;
  captured?: string;
  promotion?: string;
  flags: number;
}

interface ChessWithInternals {
  _moves(options?: { legal?: boolean }): InternalMove[];
}

function generateMoves(chess: Chess): InternalMove[] {
  return (chess as unknown as ChessWithInternals)._moves({ legal: true });
}

function squareToAlgebraic(square: number): string {
  const file = square & 15;
  const rank = 7 - (square >> 4);
  return `${FILES[file]}${rank + 1}`;
}

function moveArgs(move: InternalMove): { from: string; to: string; promotion?: string } {
  return { from: squareToAlgebraic(move.from), to: squareToAlgebraic(move.to), promotion: move.promotion };
}

function moveKey(move: InternalMove): string {
  return `${move.from}-${move.to}-${move.promotion ?? ''}`;
}

function mirror(index: number): number {
  return index ^ 56;
}

/** Static evaluation in centipawns, positive = white is better. */
export function evaluate(chess: Chess): number {
  const board = chess.board();
  let score = 0;
  let nonPawnMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  const whitePawnFiles = new Array<number>(8).fill(0);
  const blackPawnFiles = new Array<number>(8).fill(0);

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const cell = board[row][col];
      if (!cell) continue;
      if (cell.type !== 'p' && cell.type !== 'k') nonPawnMaterial += VALUES[cell.type];
      if (cell.type === 'p') {
        if (cell.color === 'w') whitePawnFiles[col] += 1;
        else blackPawnFiles[col] += 1;
      }
      if (cell.type === 'b') {
        if (cell.color === 'w') whiteBishops += 1;
        else blackBishops += 1;
      }
    }
  }

  const endgame = nonPawnMaterial < 2400;

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const cell = board[row][col];
      if (!cell) continue;
      const index = row * 8 + col;
      const pstIndex = cell.color === 'w' ? index : mirror(index);
      const table = cell.type === 'k' && endgame ? KING_END_PST : PSTS[cell.type];
      const value = VALUES[cell.type] + table[pstIndex];
      score += cell.color === 'w' ? value : -value;
    }
  }

  if (whiteBishops >= 2) score += 28;
  if (blackBishops >= 2) score -= 28;

  for (let file = 0; file < 8; file += 1) {
    const w = whitePawnFiles[file];
    const b = blackPawnFiles[file];
    if (w > 1) score -= 14 * (w - 1);
    if (b > 1) score += 14 * (b - 1);
    const wLeft = file > 0 ? whitePawnFiles[file - 1] : 0;
    const wRight = file < 7 ? whitePawnFiles[file + 1] : 0;
    const bLeft = file > 0 ? blackPawnFiles[file - 1] : 0;
    const bRight = file < 7 ? blackPawnFiles[file + 1] : 0;
    if (w > 0 && wLeft === 0 && wRight === 0) score -= 12;
    if (b > 0 && bLeft === 0 && bRight === 0) score += 12;
  }

  return score;
}

/** Converts a centipawn score (white perspective) into white winning probability. */
export function evalToWhiteProbability(scoreCp: number): number {
  if (scoreCp >= MATE_SCORE - 1000) return 0.985;
  if (scoreCp <= -(MATE_SCORE - 1000)) return 0.015;
  const prob = 1 / (1 + 10 ** (-scoreCp / 420));
  return Math.max(0.04, Math.min(0.96, prob));
}

export function formatEval(scoreCp: number): string {
  if (scoreCp >= MATE_SCORE - 1000) {
    const plies = MATE_SCORE - scoreCp;
    return `Мат в ${Math.max(1, Math.ceil(plies / 2))}`;
  }
  if (scoreCp <= -(MATE_SCORE - 1000)) {
    const plies = MATE_SCORE + scoreCp;
    return `Мат в ${Math.max(1, Math.ceil(plies / 2))}`;
  }
  const pawns = scoreCp / 100;
  const sign = pawns > 0 ? '+' : pawns < 0 ? '−' : '';
  return `${sign}${Math.abs(pawns).toFixed(1)}`;
}

function moveOrderScore(move: InternalMove): number {
  let score = 0;
  if (move.captured) score += 1000 + VALUES[move.captured] * 10 - VALUES[move.piece];
  if (move.promotion) score += 900 + VALUES[move.promotion];
  return score;
}

function orderMoves(moves: InternalMove[]): InternalMove[] {
  return moves.slice().sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
}

interface SearchContext {
  deadline: number;
  nodes: number;
}

function checkDeadline(ctx: SearchContext): void {
  if ((ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline) throw TIMEOUT;
}

function quiesce(chess: Chess, alpha: number, beta: number, qdepth: number, ply: number, ctx: SearchContext): number {
  ctx.nodes += 1;
  checkDeadline(ctx);

  const inCheck = chess.isCheck();
  const allMoves = generateMoves(chess);
  if (allMoves.length === 0) {
    return inCheck ? -(MATE_SCORE - ply) : 0;
  }

  let best = -INF;
  let a = alpha;
  if (!inCheck) {
    const stand = (chess.turn() === 'w' ? 1 : -1) * evaluate(chess);
    if (stand >= beta) return stand;
    best = stand;
    if (stand > a) a = stand;
    if (qdepth >= 2) return best;
  }

  const moves = inCheck ? orderMoves(allMoves) : orderMoves(allMoves.filter((m) => m.captured || m.promotion));
  if (moves.length === 0) return best;

  for (const move of moves) {
    chess.move(moveArgs(move));
    let score: number;
    try {
      score = -quiesce(chess, -beta, -a, qdepth + 1, ply + 1, ctx);
    } finally {
      chess.undo();
    }
    if (score > best) best = score;
    if (best > a) a = best;
    if (a >= beta) return best;
  }
  return best;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number, ply: number, ctx: SearchContext): number {
  ctx.nodes += 1;
  checkDeadline(ctx);

  if (depth <= 0) {
    return quiesce(chess, alpha, beta, 0, ply, ctx);
  }

  const rawMoves = generateMoves(chess);
  if (rawMoves.length === 0) {
    return chess.isCheck() ? -(MATE_SCORE - ply) : 0;
  }
  const moves = orderMoves(rawMoves);

  let best = -INF;
  for (const move of moves) {
    chess.move(moveArgs(move));
    let score: number;
    try {
      score = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, ctx);
    } finally {
      chess.undo();
    }
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export interface EngineOptions {
  depth: number;
  timeMs: number;
  randomness: number;
  blunderChance: number;
  aggression: number;
}

export interface EngineResult {
  from: string;
  to: string;
  promotion?: string;
  san: string;
  /** Centipawns, white perspective. */
  score: number;
  depth: number;
  nodes: number;
}

interface RootMove {
  move: InternalMove;
  score: number;
}

/**
 * Iterative-deepening fail-soft alpha-beta search. Always resolves within
 * roughly `timeMs` and falls back to the best move from the last completed depth.
 */
export function findBestMove(fen: string, options: EngineOptions): EngineResult | null {
  const chess = new Chess(fen);
  const legal = generateMoves(chess);
  if (legal.length === 0) return null;

  const side = chess.turn();
  const started = Date.now();
  const ctx: SearchContext = { deadline: started + Math.max(60, options.timeMs), nodes: 0 };

  // Deliberate "human" blunder for the easiest levels.
  if (options.blunderChance > 0 && Math.random() < options.blunderChance) {
    const random = legal[Math.floor(Math.random() * legal.length)];
    const applied = chess.move(moveArgs(random));
    const cp = evaluate(chess) * (side === 'w' ? 1 : -1);
    return {
      from: applied.from,
      to: applied.to,
      promotion: applied.promotion,
      san: applied.san,
      score: side === 'w' ? cp : -cp,
      depth: 0,
      nodes: 1,
    };
  }

  let ordered = orderMoves(legal);
  let completed: RootMove[] = ordered.map((move) => ({ move, score: 0 }));
  let reachedDepth = 0;

  const maxDepth = Math.max(1, options.depth);
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const iteration: RootMove[] = [];
    let alpha = -INF;
    let timedOut = false;
    try {
      for (const move of ordered) {
        if (Date.now() > ctx.deadline) throw TIMEOUT;
        chess.move(moveArgs(move));
        let score: number;
        try {
          // Fail-soft negamax keeps exact scores for moves that improve alpha;
          // refuted moves return a value <= alpha, so they never fake a mate score.
          score = -negamax(chess, depth - 1, -INF, -alpha, 1, ctx);
        } finally {
          chess.undo();
        }
        iteration.push({ move, score });
        if (score > alpha) alpha = score;
      }
    } catch (error) {
      if (error !== TIMEOUT) throw error;
      timedOut = true;
    }
    if (!timedOut && iteration.length === ordered.length) {
      completed = iteration;
      reachedDepth = depth;
      iteration.sort((a, b) => b.score - a.score);
      ordered = iteration.map((item) => item.move);
      if (Math.abs(iteration[0].score) > MATE_SCORE - 1000) break;
      if (Date.now() - started > options.timeMs * 0.78) break;
    } else {
      break;
    }
  }

  // Style bonuses reflect the bot's personality without corrupting the evaluation.
  const aggression = Math.max(0, Math.min(1, options.aggression));
  const styleBonus = new Map<string, number>();
  for (const item of completed) {
    let bonus = 0;
    chess.move(moveArgs(item.move));
    try {
      if (item.move.captured) bonus += (18 + VALUES[item.move.captured] * 0.1) * aggression;
      if (item.move.promotion) bonus += 35 * aggression;
      if (chess.isCheck()) bonus += 28 * aggression;
    } finally {
      chess.undo();
    }
    styleBonus.set(moveKey(item.move), bonus);
  }

  const noiseRange = (options.randomness + 0.0001) * 130;
  let best = completed[0];
  let bestTotal = -INF;
  for (const item of completed) {
    const noise = noiseRange > 0 ? (Math.random() * 2 - 1) * noiseRange : 0;
    const total = item.score + (styleBonus.get(moveKey(item.move)) ?? 0) + noise;
    if (total > bestTotal) {
      bestTotal = total;
      best = item;
    }
  }

  const chosen = completed.find((item) => item.move === best.move) ?? best;
  const finalChess = new Chess(fen);
  const applied = finalChess.move(moveArgs(chosen.move));
  return {
    from: applied.from,
    to: applied.to,
    promotion: applied.promotion,
    san: applied.san,
    score: side === 'w' ? chosen.score : -chosen.score,
    depth: reachedDepth,
    nodes: ctx.nodes,
  };
}

/** A quick white-perspective static evaluation for UI bars. */
export function quickEval(fen: string): number {
  try {
    return evaluate(new Chess(fen));
  } catch {
    return 0;
  }
}
