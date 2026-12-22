import { Chess, type Square } from 'chess.js';
import type { Color, GameAnalysis, GameMove, MoveQuality, PlayerAnalysis, UserGame } from '../types';
import { requestBotMove } from './botClient';
import { evaluate, MATE_SCORE, type EngineResult } from './engine';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MATE_BOUND = MATE_SCORE - 1000;
const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const QUALITY_ORDER: MoveQuality[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
];

export const QUALITY_META: Record<
  MoveQuality,
  { label: string; short: string; color: string; icon: string; description: string }
> = {
  brilliant: {
    label: 'Бриллиантовый ход',
    short: '!!',
    color: '#22d3ee',
    icon: 'Gem',
    description: 'Жертва ферзя или ладьи, после которой движок видит форсированный мат',
  },
  great: {
    label: 'Отличный ход',
    short: '!',
    color: '#60a5fa',
    icon: 'Sparkles',
    description: 'Сильный тактический удар или решающий ход',
  },
  best: {
    label: 'Лучший ход',
    short: '★',
    color: '#34d399',
    icon: 'Star',
    description: 'Совпадает с выбором движка',
  },
  excellent: {
    label: 'Хороший ход',
    short: '✓',
    color: '#86efac',
    icon: 'CheckCircle2',
    description: 'Почти не уступает лучшему',
  },
  good: {
    label: 'Нормальный ход',
    short: '·',
    color: '#a3e635',
    icon: 'Circle',
    description: 'Разумный ход с небольшими потерями',
  },
  inaccuracy: {
    label: 'Неточность',
    short: '?!',
    color: '#fbbf24',
    icon: 'AlertTriangle',
    description: 'Упускает часть преимущества',
  },
  mistake: {
    label: 'Ошибка',
    short: '?',
    color: '#fb923c',
    icon: 'TriangleAlert',
    description: 'Заметно ухудшает позицию',
  },
  blunder: {
    label: 'Зевок',
    short: '??',
    color: '#f87171',
    icon: 'Skull',
    description: 'Серьёзная потеря материала или решающий промах',
  },
};

function emptyCounts(): Record<MoveQuality, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

function materialBalance(chess: Chess, color: Color): number {
  let own = 0;
  let opponent = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const value = PIECE_VALUES[cell.type] ?? 0;
      if (cell.color === color) own += value;
      else opponent += value;
    }
  }
  return own - opponent;
}

/** Terminal score in centipawns from White's point of view. */
function terminalScore(chess: Chess): number {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? -(MATE_SCORE - 1) : MATE_SCORE - 1;
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isThreefoldRepetition() || chess.isDrawByFiftyMoves() || chess.isDraw()) {
    return 0;
  }
  return evaluate(chess);
}

function lossBetween(before: number, after: number): number {
  const beforeWin = before >= MATE_BOUND;
  const afterWin = after >= MATE_BOUND;
  const beforeLose = before <= -MATE_BOUND;
  const afterLose = after <= -MATE_BOUND;

  if (beforeWin && afterWin) {
    const beforeDist = MATE_SCORE - before;
    const afterDist = MATE_SCORE - after;
    return afterDist > beforeDist ? Math.min(600, (afterDist - beforeDist) * 100) : 0;
  }
  if (beforeWin && !afterWin) return 1200;
  if (!beforeWin && afterWin) return 0;
  if (beforeLose && afterLose) {
    const beforeDist = MATE_SCORE + before;
    const afterDist = MATE_SCORE + after;
    return afterDist < beforeDist ? Math.min(600, (beforeDist - afterDist) * 100) : 0;
  }
  if (!beforeLose && afterLose) return 1200;
  if (beforeLose && !afterLose) return 0;
  return Math.max(0, before - after);
}

function classifyMove(params: {
  loss: number;
  isBest: boolean;
  isSacrifice: boolean;
  evalAfterMover: number;
  isCheckmate: boolean;
  isCheck: boolean;
  isCapture: boolean;
  isPromotion: boolean;
}): MoveQuality {
  const { loss, isBest, isSacrifice, evalAfterMover, isCheckmate, isCheck, isCapture, isPromotion } = params;
  // A brilliant move is never awarded here: it needs a separate deep
  // verification that the heavy-piece sacrifice forces mate.
  if (isBest && isSacrifice && evalAfterMover >= 150) return 'great';
  if (isBest && (isCheckmate || isPromotion || (isCheck && evalAfterMover >= 150) || (isCapture && evalAfterMover >= 200))) {
    return 'great';
  }
  if (isBest || loss <= 12) return 'best';
  if (loss <= 30) return 'excellent';
  if (loss <= 65) return 'good';
  if (loss <= 130) return 'inaccuracy';
  if (loss <= 260) return 'mistake';
  return 'blunder';
}

/** Deep search used only to confirm a brilliant-move candidate. */
const BRILLIANT_VERIFY_OPTIONS = { depth: 6, timeMs: 2600, randomness: 0, blunderChance: 0, aggression: 0 };

function accuracyFromAcpl(acpl: number): number {
  // Smooth 100% → 0% curve: ~95% at 10 cp, ~88% at 25 cp, ~77% at 50 cp, ~59% at 100 cp.
  return Math.max(0, Math.min(100, 100 * Math.exp(-Math.max(0, acpl) / 190)));
}

function summarize(moves: { color: Color; quality: MoveQuality; loss: number }[], color: Color): PlayerAnalysis {
  const own = moves.filter((move) => move.color === color);
  const counts = emptyCounts();
  let lossSum = 0;
  for (const move of own) {
    counts[move.quality] += 1;
    lossSum += Math.min(1000, Math.max(0, move.loss));
  }
  const acpl = own.length > 0 ? lossSum / own.length : 0;
  return {
    accuracy: own.length > 0 ? accuracyFromAcpl(acpl) : 100,
    acpl,
    counts,
    brilliant: counts.brilliant,
    blunders: counts.blunder,
    mistakes: counts.mistake,
    inaccuracies: counts.inaccuracy,
  };
}

export interface AnalysisProgress {
  done: number;
  total: number;
  stage: 'engine' | 'finish';
}

function replayMoves(initialFen: string, moves: GameMove[]): { fens: string[] } | null {
  try {
    const chess = new Chess(initialFen || START_FEN);
    const fens: string[] = [chess.fen()];
    for (const move of moves) {
      chess.move({ from: move.from, to: move.to, promotion: move.promotion });
      fens.push(chess.fen());
    }
    return { fens };
  } catch {
    return null;
  }
}

/**
 * Runs the built-in engine over every position of a finished game and grades
 * each move from "brilliant" to "blunder". Engine calls run sequentially in
 * the Web Worker, so the UI stays responsive and can show progress.
 */
export async function analyzeGame(
  game: Pick<UserGame, 'moves' | 'initialFen'>,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<GameAnalysis> {
  const moves = game.moves ?? [];
  const initialFen = game.initialFen || START_FEN;
  const replayed = replayMoves(initialFen, moves);
  if (!replayed) throw new Error('Не удалось восстановить партию для разбора');

  const { fens } = replayed;
  const total = fens.length;
  const timeMs = moves.length > 60 ? 150 : 230;
  const depth = moves.length > 60 ? 2 : 3;
  const options = { depth, timeMs, randomness: 0, blunderChance: 0, aggression: 0 };

  const results: EngineResult[] = [];
  for (let i = 0; i < fens.length; i += 1) {
    const chess = new Chess(fens[i]);
    let result: EngineResult | null = null;
    if (chess.isGameOver()) {
      result = { from: '', to: '', san: '', score: terminalScore(chess), depth: 0, nodes: 0 };
    } else {
      result = await requestBotMove(fens[i], options);
      if (!result) {
        result = { from: '', to: '', san: '', score: terminalScore(chess), depth: 0, nodes: 0 };
      }
    }
    results.push(result);
    onProgress?.({ done: i + 1, total, stage: 'engine' });
  }

  const analyzedMoves = [];
  const evalGraph: number[] = [];
  // EngineResult.score is always from White's perspective.
  for (let i = 0; i < results.length; i += 1) {
    evalGraph.push(results[i].score);
  }

  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const before = results[i];
    const after = results[i + 1];
    // Convert White-perspective scores into the mover's point of view.
    const moverSign = move.color === 'w' ? 1 : -1;
    const evalBeforeMover = before.score * moverSign;
    const evalAfterMover = after.score * moverSign;
    const matchesBest =
      Boolean(before.from) &&
      before.from === move.from &&
      before.to === move.to &&
      (before.promotion ?? '') === (move.promotion ?? '');

    const chessBefore = new Chess(fens[i]);
    const chessAfter = new Chess(fens[i + 1]);
    const moverColor = move.color;
    const opponentColor: Color = moverColor === 'w' ? 'b' : 'w';
    const materialBefore = materialBalance(chessBefore, moverColor);
    const materialAfter = materialBalance(chessAfter, moverColor);
    const materialDelta = materialAfter - materialBefore;
    const movedPiece = chessBefore.get(move.from as Square);
    const movedValue = movedPiece ? PIECE_VALUES[movedPiece.type] ?? 0 : 0;
    const capturedPiece = chessBefore.get(move.to as Square);
    const capturedValue = capturedPiece ? PIECE_VALUES[capturedPiece.type] ?? 0 : 0;
    const pieceAttackedAfter = chessAfter.isAttacked(move.to as Square, opponentColor);
    // A real sacrifice: a valuable piece is left en prise after the move.
    const isSacrifice = movedValue >= 3 && pieceAttackedAfter && evalAfterMover >= -80;
    const isCheck = chessAfter.isCheck();
    const isCheckmate = chessAfter.isCheckmate();
    const isCapture = move.san.includes('x');
    const isPromotion = Boolean(move.promotion);

    // Brilliant is reserved for a heavy-piece (queen or rook) sacrifice that
    // gives up real material and is confirmed by a deeper search to force mate.
    let verifiedBrilliant = false;
    const isBrilliantCandidate =
      !isCheckmate &&
      movedValue >= 5 &&
      movedValue - capturedValue >= 3 &&
      pieceAttackedAfter;
    if (isBrilliantCandidate) {
      const deep = await requestBotMove(fens[i + 1], BRILLIANT_VERIFY_OPTIONS);
      if (deep && deep.score * moverSign >= MATE_BOUND) {
        verifiedBrilliant = true;
      }
    }

    const isBest = matchesBest || verifiedBrilliant;
    // Matching the engine's top choice is never a loss, even when two shallow
    // searches disagree by a few centipawns on the exact evaluation.
    const loss = isBest ? 0 : lossBetween(evalBeforeMover, evalAfterMover);

    const quality: MoveQuality = verifiedBrilliant
      ? 'brilliant'
      : classifyMove({
          loss,
          isBest,
          isSacrifice,
          evalAfterMover,
          isCheckmate,
          isCheck,
          isCapture,
          isPromotion,
        });

    analyzedMoves.push({
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: move.color,
      san: move.san,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBefore: results[i].score,
      evalAfter: results[i + 1].score,
      lossCp: Math.round(loss),
      quality,
      bestSan: before.san || undefined,
      bestFrom: before.from || undefined,
      bestTo: before.to || undefined,
      bestPromotion: before.promotion || undefined,
      isBest,
      isSacrifice: isSacrifice || verifiedBrilliant,
      materialDelta,
    });
  }

  onProgress?.({ done: total, total, stage: 'finish' });

  const white = summarize(
    analyzedMoves.map((move) => ({ color: move.color, quality: move.quality, loss: move.lossCp })),
    'w',
  );
  const black = summarize(
    analyzedMoves.map((move) => ({ color: move.color, quality: move.quality, loss: move.lossCp })),
    'b',
  );

  return {
    moves: analyzedMoves,
    evalGraph,
    summary: { white, black },
    depth,
    createdAt: new Date().toISOString(),
  };
}

export function qualityFor(quality: MoveQuality) {
  return QUALITY_META[quality];
}
