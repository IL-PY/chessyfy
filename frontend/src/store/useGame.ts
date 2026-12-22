import { useMemo } from 'react';
import { create } from 'zustand';
import { Chess, type Move, type Square } from 'chess.js';
import { TIME_CONTROLS, estimateBotElo, getBotProfile, resolveBotTuning } from '../data/bots';
import { requestBotMove } from '../lib/botClient';
import { quickEval } from '../lib/engine';
import { sound, type PackId, type SoundName } from '../lib/sound';
import { useAuth } from './useAuth';
import { createGameId, useGames } from './useGames';
import { useProgress } from './useProgress';
import { useSettings } from './useSettings';
import type { BotLevel, BotTuning, Color, GameMode, GameResult, TimeControlId } from '../types';

export interface GameStatus {
  over: boolean;
  winner: Color | null;
  reason: string;
  result: string;
  check: boolean;
}

export interface GameSnapshot {
  fen: string;
  history: Move[];
  lastMove: { from: string; to: string } | null;
  turn: Color;
  status: GameStatus;
}

export interface ActiveConfig {
  mode: GameMode;
  levelId: BotLevel;
  profileId: string;
  timeId: TimeControlId;
  tuning: BotTuning;
  botElo: number;
  custom: boolean;
}

export interface EndOverride {
  winner: Color | null;
  reason: string;
}

export interface Outcome {
  title: string;
  subtitle: string;
  result: string;
  tone: 'win' | 'loss' | 'draw';
  icon: string;
}

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

interface GameState {
  /** False until the first game is started from a play view. */
  started: boolean;
  /** True while the board or the game hub is on screen (pauses the clocks elsewhere). */
  active: boolean;
  snap: GameSnapshot;
  config: ActiveConfig;
  playerColor: Color;
  orientation: Color;
  phase: 'playing' | 'over';
  endOverride: EndOverride | null;
  gameId: number;
  selected: Square | null;
  legalTargets: Square[];
  hint: { from: string; to: string } | null;
  hintBusy: boolean;
  promotion: { from: Square; to: Square; color: Color } | null;
  thinking: boolean;
  shake: boolean;
  evalCp: number;
  engineInfo: { depth: number; nodes: number } | null;
  clocks: { w: number | null; b: number | null };
  gameOverOpen: boolean;

  ensureStarted: () => void;
  startGame: () => void;
  setActive: (active: boolean) => void;
  selectSquare: (square: Square) => void;
  dropMove: (from: Square, to: Square) => void;
  pickPromotion: (type: PromotionPiece) => void;
  cancelPromotion: () => void;
  undo: () => void;
  askHint: () => Promise<void>;
  flip: () => void;
  resign: () => void;
  setGameOverOpen: (open: boolean) => void;
  runBotTurn: () => number;
  cancelBot: (token: number) => void;
  tickClocks: (deltaMs: number) => void;
}

/* --------------------------- Module-level runtime ------------------------- */

// The chess instance is intentionally kept outside React state: it is mutable
// and must survive navigation between the board view and the game hub.
const chessRef: { current: Chess } = { current: new Chess() };
let botToken = 0;
let hintToken = 0;
let shakeTimer: number | null = null;
let recordedGameId = -1;

function buildStatus(chess: Chess): GameStatus {
  const turn = chess.turn();
  if (chess.isCheckmate()) {
    const winner: Color = turn === 'w' ? 'b' : 'w';
    return { over: true, winner, reason: 'Мат', result: winner === 'w' ? '1–0' : '0–1', check: true };
  }
  if (chess.isStalemate()) return { over: true, winner: null, reason: 'Пат', result: '½–½', check: false };
  if (chess.isInsufficientMaterial()) return { over: true, winner: null, reason: 'Недостаточно материала', result: '½–½', check: false };
  if (chess.isThreefoldRepetition()) return { over: true, winner: null, reason: 'Троекратное повторение', result: '½–½', check: false };
  if (chess.isDrawByFiftyMoves()) return { over: true, winner: null, reason: 'Правило 50 ходов', result: '½–½', check: false };
  if (chess.isDraw()) return { over: true, winner: null, reason: 'Ничья', result: '½–½', check: false };
  return { over: false, winner: null, reason: '', result: '*', check: chess.isCheck() };
}

function makeSnapshot(chess: Chess): GameSnapshot {
  const history = chess.history({ verbose: true });
  const last = history[history.length - 1];
  return {
    fen: chess.fen(),
    history,
    lastMove: last ? { from: last.from, to: last.to } : null,
    turn: chess.turn(),
    status: buildStatus(chess),
  };
}

function soundForMove(move: Move, status: GameStatus): SoundName {
  if (status.over) return 'gameEnd';
  if (status.check) return 'check';
  if (move.promotion) return 'promote';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

function sfx(name: SoundName): void {
  const s = useSettings.getState();
  sound.play(name, s.soundPack as PackId, s.volume, s.soundEnabled);
}

// Browsers block vibration (and log an error) until the user has interacted with
// the page; remember the first gesture so the bot's opening move stays quiet.
let userActivated = false;
if (typeof window !== 'undefined') {
  const markActivated = () => {
    userActivated = true;
  };
  window.addEventListener('pointerdown', markActivated, { once: true, passive: true });
  window.addEventListener('keydown', markActivated, { once: true });
}

function vibrate(pattern: number | number[]): void {
  if (!userActivated || !useSettings.getState().haptics) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported devices
  }
}

function readConfig(): ActiveConfig {
  const s = useSettings.getState();
  const tuning = resolveBotTuning(s);
  return {
    mode: s.playMode,
    levelId: s.playLevel,
    profileId: s.playProfile,
    timeId: s.playTime,
    tuning,
    botElo: estimateBotElo(tuning),
    custom: s.playCustomBot,
  };
}

function isGameOver(state: Pick<GameState, 'phase' | 'snap' | 'endOverride'>): boolean {
  return state.phase === 'over' || state.snap.status.over || state.endOverride !== null;
}

export function computeOutcome(
  endOverride: EndOverride | null,
  status: GameStatus,
  mode: GameMode,
  playerColor: Color,
): Outcome | null {
  const resolve = (winner: Color | null, reason: string): Outcome => {
    if (winner === null) {
      return { title: 'Ничья', subtitle: reason, result: '½–½', tone: 'draw', icon: 'Shuffle' };
    }
    if (mode === 'bot') {
      const win = winner === playerColor;
      return {
        title: win ? 'Победа!' : 'Поражение',
        subtitle: reason,
        result: winner === 'w' ? '1–0' : '0–1',
        tone: win ? 'win' : 'loss',
        icon: win ? 'Trophy' : 'Flag',
      };
    }
    return {
      title: winner === 'w' ? 'Победа белых' : 'Победа чёрных',
      subtitle: reason,
      result: winner === 'w' ? '1–0' : '0–1',
      tone: 'win',
      icon: 'Trophy',
    };
  };
  if (endOverride) return resolve(endOverride.winner, endOverride.reason);
  if (status.over) return resolve(status.winner, status.reason);
  return null;
}

export function useGameOutcome(): Outcome | null {
  const endOverride = useGame((s) => s.endOverride);
  const status = useGame((s) => s.snap.status);
  const mode = useGame((s) => s.config.mode);
  const playerColor = useGame((s) => s.playerColor);
  return useMemo(() => computeOutcome(endOverride, status, mode, playerColor), [endOverride, status, mode, playerColor]);
}

export const useGame = create<GameState>()((set, get) => {
  const initialConfig = readConfig();
  const initialSnap = makeSnapshot(chessRef.current);

  function triggerIllegal(): void {
    sfx('illegal');
    vibrate([24, 36, 24]);
    set({ shake: true });
    if (shakeTimer) window.clearTimeout(shakeTimer);
    shakeTimer = window.setTimeout(() => set({ shake: false }), 460);
  }

  function addIncrement(color: Color): void {
    const tc = TIME_CONTROLS.find((t) => t.id === get().config.timeId);
    if (!tc || !tc.initialMs || !tc.incrementMs) return;
    const clocks = get().clocks;
    if (clocks[color] === null) return;
    set({ clocks: { ...clocks, [color]: (clocks[color] as number) + tc.incrementMs } });
  }

  function finishWithOverride(override: EndOverride): void {
    botToken += 1;
    hintToken += 1;
    set({
      thinking: false,
      endOverride: override,
      phase: 'over',
      selected: null,
      legalTargets: [],
      hint: null,
      hintBusy: false,
      promotion: null,
    });
    sfx('gameEnd');
  }

  function requestMove(from: Square, to: Square, promo?: PromotionPiece): boolean {
    const state = get();
    const canMoveNow =
      state.phase === 'playing' &&
      !isGameOver(state) &&
      !state.thinking &&
      (state.config.mode === 'local' || state.snap.turn === state.playerColor);
    if (!canMoveNow) return false;
    const chess = chessRef.current;
    const piece = chess.get(from);
    if (!piece) return false;
    const lastRank = piece.color === 'w' ? '8' : '1';
    if (piece.type === 'p' && to[1] === lastRank && !promo) {
      const legalPromo = chess.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion);
      if (!legalPromo) {
        triggerIllegal();
        return false;
      }
      set({ promotion: { from, to, color: piece.color }, selected: null, legalTargets: [], hint: null });
      return true;
    }
    let move: Move;
    try {
      move = chess.move({ from, to, promotion: promo });
    } catch {
      triggerIllegal();
      return false;
    }
    const next = makeSnapshot(chess);
    set({
      snap: next,
      selected: null,
      legalTargets: [],
      hint: null,
      promotion: null,
      evalCp: quickEval(next.fen),
      engineInfo: null,
    });
    addIncrement(move.color);
    sfx(soundForMove(move, next.status));
    vibrate(10);
    return true;
  }

  return {
    started: false,
    active: false,
    snap: initialSnap,
    config: initialConfig,
    playerColor: 'w',
    orientation: 'w',
    phase: 'playing',
    endOverride: null,
    gameId: 0,
    selected: null,
    legalTargets: [],
    hint: null,
    hintBusy: false,
    promotion: null,
    thinking: false,
    shake: false,
    evalCp: 0,
    engineInfo: null,
    clocks: { w: null, b: null },
    gameOverOpen: false,

    ensureStarted: () => {
      if (get().started) return;
      get().startGame();
    },

    startGame: () => {
      const s = useSettings.getState();
      const tc = TIME_CONTROLS.find((t) => t.id === s.playTime) ?? TIME_CONTROLS[0];
      const side: Color = s.playSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : s.playSide;
      const chess = new Chess();
      chessRef.current = chess;
      botToken += 1;
      hintToken += 1;
      if (shakeTimer) window.clearTimeout(shakeTimer);
      set({
        started: true,
        snap: makeSnapshot(chess),
        config: readConfig(),
        playerColor: side,
        orientation: side,
        phase: 'playing',
        endOverride: null,
        gameId: get().gameId + 1,
        selected: null,
        legalTargets: [],
        hint: null,
        hintBusy: false,
        promotion: null,
        thinking: false,
        shake: false,
        evalCp: 0,
        engineInfo: null,
        clocks: { w: tc.initialMs, b: tc.initialMs },
        gameOverOpen: false,
      });
      window.setTimeout(() => sfx('gameStart'), 80);
    },

    setActive: (active) => set({ active }),

    selectSquare: (square) => {
      const state = get();
      const canAct =
        state.phase === 'playing' &&
        !isGameOver(state) &&
        !state.thinking &&
        state.promotion === null &&
        (state.config.mode === 'local' || state.snap.turn === state.playerColor);
      if (!canAct) return;
      const chess = chessRef.current;
      const piece = chess.get(square);
      if (state.selected) {
        if (square === state.selected) {
          set({ selected: null, legalTargets: [] });
          return;
        }
        if (state.legalTargets.includes(square)) {
          requestMove(state.selected, square);
          return;
        }
      }
      if (piece && piece.color === state.snap.turn) {
        const moves = chess.moves({ square, verbose: true });
        set({ selected: square, legalTargets: moves.map((m) => m.to), hint: null });
        sfx('select');
        vibrate(6);
      } else if (state.selected) {
        set({ selected: null, legalTargets: [] });
      }
    },

    dropMove: (from, to) => {
      const state = get();
      if (state.selected === from && !state.legalTargets.includes(to)) {
        triggerIllegal();
        return;
      }
      requestMove(from, to);
    },

    pickPromotion: (type) => {
      const promotion = get().promotion;
      if (!promotion) return;
      set({ promotion: null });
      requestMove(promotion.from, promotion.to, type);
    },

    cancelPromotion: () => set({ promotion: null }),

    undo: () => {
      const state = get();
      if (state.snap.history.length === 0 || state.thinking) return;
      const chess = chessRef.current;
      const count = state.config.mode === 'bot' ? Math.min(2, state.snap.history.length) : 1;
      for (let i = 0; i < count; i += 1) chess.undo();
      botToken += 1;
      hintToken += 1;
      recordedGameId = -1;
      const next = makeSnapshot(chess);
      set({
        snap: next,
        selected: null,
        legalTargets: [],
        hint: null,
        hintBusy: false,
        promotion: null,
        thinking: false,
        evalCp: quickEval(next.fen),
        engineInfo: null,
        endOverride: null,
        phase: 'playing',
        gameOverOpen: false,
      });
      sfx('click');
    },

    askHint: async () => {
      const state = get();
      const canAct =
        state.phase === 'playing' &&
        !isGameOver(state) &&
        !state.thinking &&
        state.promotion === null &&
        (state.config.mode === 'local' || state.snap.turn === state.playerColor);
      if (!canAct || state.hintBusy) return;
      const fen = state.snap.fen;
      const token = (hintToken += 1);
      set({ hintBusy: true });
      try {
        const result = await requestBotMove(fen, {
          depth: 3,
          timeMs: 800,
          randomness: 0,
          blunderChance: 0,
          aggression: 0.2,
        });
        if (token === hintToken && result && get().snap.fen === fen) {
          set({ hint: { from: result.from, to: result.to } });
          sfx('hint');
        }
      } finally {
        if (token === hintToken) set({ hintBusy: false });
      }
    },

    flip: () => set({ orientation: get().orientation === 'w' ? 'b' : 'w' }),

    resign: () => {
      const state = get();
      const winner: Color | null = state.config.mode === 'bot' ? (state.playerColor === 'w' ? 'b' : 'w') : null;
      finishWithOverride({
        winner,
        reason: state.config.mode === 'bot' ? 'Вы сдались' : 'Ничья по договорённости',
      });
    },

    setGameOverOpen: (open) => set({ gameOverOpen: open }),

    runBotTurn: () => {
      const state = get();
      const token = (botToken += 1);
      const botColor: Color = state.playerColor === 'w' ? 'b' : 'w';
      const { tuning } = state.config;
      set({ thinking: true, hint: null });
      requestBotMove(state.snap.fen, {
        depth: tuning.depth,
        timeMs: tuning.timeMs,
        randomness: tuning.randomness,
        blunderChance: tuning.blunderChance,
        aggression: tuning.aggression,
      })
        .then((result) => {
          if (token !== botToken) return;
          set({ thinking: false });
          const chess = chessRef.current;
          if (!result || chess.isGameOver() || chess.turn() !== botColor) return;
          let move: Move;
          try {
            move = chess.move({ from: result.from, to: result.to, promotion: result.promotion });
          } catch {
            return;
          }
          const next = makeSnapshot(chess);
          set({
            snap: next,
            evalCp: result.score,
            engineInfo: { depth: result.depth, nodes: result.nodes },
            selected: null,
            legalTargets: [],
            hint: null,
            promotion: null,
          });
          addIncrement(botColor);
          sfx(soundForMove(move, next.status));
          vibrate(8);
        })
        .catch(() => {
          if (token === botToken) set({ thinking: false });
        });
      return token;
    },

    cancelBot: (token) => {
      if (token !== botToken) return;
      botToken += 1;
      set({ thinking: false });
    },

    tickClocks: (deltaMs) => {
      const state = get();
      if (state.phase !== 'playing' || isGameOver(state)) return;
      if (state.clocks.w === null || state.clocks.b === null) return;
      const turn = state.snap.turn;
      const value = state.clocks[turn];
      if (value === null || value <= 0) return;
      const next = Math.max(0, value - deltaMs);
      set({ clocks: { ...state.clocks, [turn]: next } });
      if (next <= 0) {
        const winner: Color = turn === 'w' ? 'b' : 'w';
        finishWithOverride({
          winner,
          reason: turn === 'w' ? 'Время белых истекло' : 'Время чёрных истекло',
        });
      }
    },
  };
});

/* ------------------------------- Runtime side ----------------------------- */

export interface RecordResult {
  /** True the first time this game id is recorded (prevents double counting). */
  first: boolean;
  /** True when the player beat the bot. */
  win: boolean;
}

export function recordFinishedGame(gameId: number, mode: GameMode, outcome: Outcome): RecordResult {
  if (recordedGameId === gameId) return { first: false, win: false };
  recordedGameId = gameId;
  const state = useGame.getState();
  const chess = chessRef.current;
  const history = chess.history({ verbose: true });
  const playerColor = state.playerColor;
  const isDraw = outcome.result.includes('½');
  const whiteWon = outcome.result === '1-0';
  const result: GameResult = isDraw
    ? 'draw'
    : mode === 'bot'
      ? outcome.tone === 'win'
        ? 'win'
        : 'loss'
      : playerColor === 'w'
        ? whiteWon
          ? 'win'
          : 'loss'
        : whiteWon
          ? 'loss'
          : 'win';
  const profile = getBotProfile(state.config.profileId);
  const record = {
    id: createGameId(),
    mode,
    opponent: mode === 'bot' ? profile.name : 'Локальная игра',
    playerColor,
    result,
    reason: outcome.subtitle,
    pgn: chess.pgn(),
    finalFen: chess.fen(),
    moves: history.map((move) => ({
      san: move.san,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      color: move.color,
    })),
    createdAt: new Date().toISOString(),
  };
  useGames.getState().addGame(record);
  if (useAuth.getState().token) {
    void useAuth.getState().saveGame(record);
  }
  if (mode !== 'bot') return { first: true, win: false };
  useProgress.getState().recordGame(result);
  return { first: true, win: result === 'win' };
}
