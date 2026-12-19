import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Piece } from '../components/Piece';
import { Card, Chip, Dialog, Segmented } from '../components/ui';
import {
  PUZZLE_LEVELS,
  PUZZLE_THEME_GROUPS,
  getThemeGroup,
  puzzleLevelLabel,
  themeLabel,
} from '../data/puzzleThemes';
import {
  fetchDailyPuzzle,
  fetchLeaderboard,
  fetchMeta,
  fetchNextPuzzle,
  submitScore,
  type MetaResponse,
} from '../lib/api';
import { formatClock, formatNumber, parseUci, pluralRu } from '../lib/chess-utils';
import { fireConfetti } from '../lib/confetti';
import type { SoundName } from '../lib/sound';
import { localDateKey, useProgress } from '../store/useProgress';
import { useSettings, useSfx } from '../store/useSettings';
import type { LeaderboardEntry, Puzzle, PuzzleLevel, PuzzleMode } from '../types';

type PuzzleStatus = 'setup' | 'your-turn' | 'opponent' | 'solved' | 'revealed' | 'failed';
type FeedbackType = 'info' | 'success' | 'error' | 'warn';
type LeaderboardMode = 'rush' | 'rating';

interface Feedback {
  type: FeedbackType;
  text: string;
}

const RUSH_DURATION_MS = 180_000;
const RUSH_PENALTY_MS = 10_000;

const FEEDBACK_ICON: Record<FeedbackType, string> = {
  info: 'Info',
  success: 'CheckCircle2',
  error: 'XCircle',
  warn: 'Lightbulb',
};

function puzzleSound(move: Move, chess: Chess): SoundName {
  if (chess.isCheck()) return 'check';
  if (move.promotion) return 'promote';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

function remainingLine(fen: string, moves: string[], fromIndex: number): string[] {
  const out: string[] = [];
  try {
    const chess = new Chess(fen);
    for (let i = fromIndex; i < moves.length; i += 1) {
      const parsed = parseUci(moves[i]);
      if (!parsed) break;
      const move = chess.move(parsed);
      out.push(move.san);
    }
  } catch {
    // ignore broken lines
  }
  return out;
}

export function PuzzlesPage() {
  const [searchParams] = useSearchParams();
  const settings = useSettings();
  const updateSetting = useSettings((s) => s.update);
  const progress = useProgress();
  const sfx = useSfx();
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;

  /* ------------------------------ Core state ----------------------------- */
  const [mode, setMode] = useState<PuzzleMode>('train');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [fen, setFen] = useState('');
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [moveIndex, setMoveIndex] = useState(0);
  const [userColor, setUserColor] = useState<Color>('w');
  const [status, setStatus] = useState<PuzzleStatus>('setup');
  const [opponentMoving, setOpponentMoving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [shake, setShake] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({ type: 'info', text: 'Загружаем задачу…' });
  const [failed, setFailed] = useState(false);
  const [firstTry, setFirstTry] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [ratingChange, setRatingChange] = useState<{ ratingBefore: number; ratingAfter: number } | null>(null);
  const [solutionLine, setSolutionLine] = useState<string[]>([]);

  const [sessionSolved, setSessionSolved] = useState(0);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [sessionBestStreak, setSessionBestStreak] = useState(0);

  /* --------------------------------- Rush -------------------------------- */
  const [rushActive, setRushActive] = useState(false);
  const [rushEnded, setRushEnded] = useState(false);
  const [rushTime, setRushTime] = useState(RUSH_DURATION_MS);
  const [rushScore, setRushScore] = useState(0);
  const [rushDialogOpen, setRushDialogOpen] = useState(false);

  /* ------------------------------ Meta / board --------------------------- */
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<Record<LeaderboardMode, LeaderboardEntry[] | null>>({
    rush: null,
    rating: null,
  });
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardMode>('rush');
  const [leaderboardSource, setLeaderboardSource] = useState<'api' | 'local'>('local');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitMode, setSubmitMode] = useState<LeaderboardMode>('rush');
  const [nickname, setNickname] = useState(() => {
    try {
      return localStorage.getItem('chessyfy-nickname') ?? '';
    } catch {
      return '';
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastSubmittedId, setLastSubmittedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  /* --------------------------------- Refs -------------------------------- */
  const positionRef = useRef<Chess | null>(null);
  const modeRef = useRef<PuzzleMode>(mode);
  modeRef.current = mode;
  const statusRef = useRef<PuzzleStatus>(status);
  statusRef.current = status;
  const puzzleRef = useRef<Puzzle | null>(puzzle);
  puzzleRef.current = puzzle;
  const moveIndexRef = useRef(moveIndex);
  moveIndexRef.current = moveIndex;
  const firstTryRef = useRef(firstTry);
  firstTryRef.current = firstTry;
  const rushActiveRef = useRef(rushActive);
  rushActiveRef.current = rushActive;
  const rushScoreRef = useRef(rushScore);
  rushScoreRef.current = rushScore;
  const recordedFailRef = useRef(false);
  const sessionTokenRef = useRef(0);
  const fetchSeqRef = useRef(0);
  const loadingRef = useRef(false);
  const recentRef = useRef<string[]>([]);
  const setupTimerRef = useRef<number | null>(null);
  const opponentTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const todayKey = localDateKey();
  const dailySolved = progress.dailySolved[todayKey] === true;

  function showToast(text: string): void {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }

  function clearTimers(): void {
    if (setupTimerRef.current) window.clearTimeout(setupTimerRef.current);
    if (opponentTimerRef.current) window.clearTimeout(opponentTimerRef.current);
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    setupTimerRef.current = null;
    opponentTimerRef.current = null;
    nextTimerRef.current = null;
  }

  function triggerShake(): void {
    setShake(true);
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShake(false), 460);
  }

  function resetSession(): void {
    setSessionSolved(0);
    setSessionStreak(0);
    setSessionBestStreak(0);
  }

  /* ----------------------------- Loading logic --------------------------- */
  function preparePuzzle(nextPuzzle: Puzzle, targetMode: PuzzleMode): void {
    const token = (sessionTokenRef.current += 1);
    clearTimers();
    let chess: Chess;
    try {
      chess = new Chess(nextPuzzle.fen);
    } catch {
      setError('Некорректная позиция задачи. Попробуйте ещё раз.');
      setLoading(false);
      return;
    }
    positionRef.current = chess;
    const color: Color = chess.turn() === 'w' ? 'b' : 'w';
    setUserColor(color);
    setPuzzle(nextPuzzle);
    setFen(nextPuzzle.fen);
    setLastMove(null);
    setMoveIndex(0);
    setStatus('setup');
    setOpponentMoving(true);
    setSelected(null);
    setLegalTargets([]);
    setHint(null);
    setPendingPromotion(null);
    setFailed(false);
    setFirstTry(true);
    setAttempts(0);
    setRatingChange(null);
    setSolutionLine([]);
    setError(null);
    recordedFailRef.current = false;
    setFeedback({ type: 'info', text: 'Соперник делает ход…' });

    setupTimerRef.current = window.setTimeout(() => {
      if (token !== sessionTokenRef.current) return;
      try {
        const parsed = parseUci(nextPuzzle.moves[0]);
        if (!parsed) throw new Error('bad setup move');
        const move = chess.move(parsed);
        setFen(chess.fen());
        setLastMove({ from: move.from, to: move.to });
        setMoveIndex(1);
        setOpponentMoving(false);
        setStatus('your-turn');
        setFeedback({
          type: 'info',
          text:
            targetMode === 'rush'
              ? 'Время пошло! Найдите лучший ход.'
              : targetMode === 'daily'
                ? 'Задача дня: найдите лучший ход!'
                : 'Ваш ход! Найдите лучший ход.',
        });
        sfxRef.current(puzzleSound(move, chess));
      } catch {
        setOpponentMoving(false);
        setStatus('failed');
        setFeedback({ type: 'error', text: 'Не удалось разобрать позицию. Нажмите «Следующая».' });
      }
    }, 480);
  }

  async function loadNext(targetMode: PuzzleMode = modeRef.current): Promise<void> {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const seq = (fetchSeqRef.current += 1);
    clearTimers();
    try {
      const s = useSettings.getState();
      const { puzzle: nextPuzzle } = await fetchNextPuzzle({
        theme: s.puzzleTheme,
        level: s.puzzleLevel,
        exclude: recentRef.current,
      });
      if (seq !== fetchSeqRef.current) return;
      recentRef.current = [...recentRef.current.slice(-24), nextPuzzle.id];
      preparePuzzle(nextPuzzle, targetMode);
    } catch {
      if (seq === fetchSeqRef.current) {
        setError('Не удалось загрузить задачу. Проверьте соединение и попробуйте снова.');
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }

  async function loadDaily(): Promise<void> {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const seq = (fetchSeqRef.current += 1);
    clearTimers();
    try {
      const data = await fetchDailyPuzzle();
      if (seq !== fetchSeqRef.current) return;
      recentRef.current = [...recentRef.current.slice(-24), data.puzzle.id];
      preparePuzzle(data.puzzle, 'daily');
    } catch {
      if (seq === fetchSeqRef.current) setError('Не удалось загрузить задачу дня. Попробуйте позже.');
    } finally {
      if (seq === fetchSeqRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }

  function startRush(): void {
    clearTimers();
    fetchSeqRef.current += 1;
    loadingRef.current = false;
    modeRef.current = 'rush';
    rushActiveRef.current = true;
    rushScoreRef.current = 0;
    setRushActive(true);
    setRushEnded(false);
    setRushTime(RUSH_DURATION_MS);
    setRushScore(0);
    setRushDialogOpen(false);
    resetSession();
    void loadNext('rush');
  }

  function endRush(): void {
    if (!rushActiveRef.current) return;
    rushActiveRef.current = false;
    setRushActive(false);
    setRushEnded(true);
    clearTimers();
    setOpponentMoving(false);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    const score = rushScoreRef.current;
    useProgress.getState().recordRush(score);
    setRushDialogOpen(true);
    sfxRef.current('gameEnd');
    void fetchLeaderboard('rush')
      .then((data) => {
        setLeaderboard((prev) => ({ ...prev, rush: data.entries }));
        setLeaderboardSource(data.source);
      })
      .catch(() => undefined);
  }

  function switchMode(next: PuzzleMode): void {
    if (next === modeRef.current) {
      if (next === 'rush' && !rushActiveRef.current) startRush();
      return;
    }
    clearTimers();
    fetchSeqRef.current += 1;
    sessionTokenRef.current += 1;
    loadingRef.current = false;
    setRushDialogOpen(false);
    setRushActive(false);
    rushActiveRef.current = false;
    setRushEnded(false);
    setOpponentMoving(false);
    setSelected(null);
    setLegalTargets([]);
    setHint(null);
    setPendingPromotion(null);
    setPuzzle(null);
    setFen('');
    setError(null);
    modeRef.current = next;
    setMode(next);
    updateSetting('puzzleMode', next);
    resetSession();
    if (next === 'rush') {
      startRush();
    } else if (next === 'daily') {
      void loadDaily();
    } else {
      void loadNext('train');
    }
  }

  /* ------------------------------ Rush clock ----------------------------- */
  useEffect(() => {
    if (mode !== 'rush' || !rushActive) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setRushTime((prev) => Math.max(0, prev - dt));
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, rushActive]);

  useEffect(() => {
    if (mode === 'rush' && rushActive && rushTime <= 0) endRush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rushTime, mode, rushActive]);

  /* ------------------------------ Leaderboard ---------------------------- */
  useEffect(() => {
    let alive = true;
    void fetchLeaderboard(leaderboardTab).then((data) => {
      if (!alive) return;
      setLeaderboard((prev) => ({ ...prev, [leaderboardTab]: data.entries }));
      setLeaderboardSource(data.source);
    });
    return () => {
      alive = false;
    };
  }, [leaderboardTab]);

  /* --------------------------------- Mount ------------------------------- */
  useEffect(() => {
    let alive = true;
    void fetchMeta()
      .then((data) => {
        if (alive) setMeta(data);
      })
      .catch(() => undefined);

    const param = searchParams.get('mode');
    const saved = useSettings.getState().puzzleMode;
    const initial: PuzzleMode = param === 'daily' ? 'daily' : param === 'rush' ? 'rush' : saved === 'daily' ? 'daily' : saved === 'rush' ? 'rush' : 'train';
    modeRef.current = initial;
    setMode(initial);
    if (initial === 'rush') startRush();
    else if (initial === 'daily') void loadDaily();
    else void loadNext('train');

    return () => {
      alive = false;
      clearTimers();
      fetchSeqRef.current += 1;
      sessionTokenRef.current += 1;
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------ Game logic ----------------------------- */
  const canInteract =
    !loading &&
    status === 'your-turn' &&
    !opponentMoving &&
    (mode !== 'rush' || rushActive) &&
    puzzle !== null;

  function triggerWrongFeedback(text: string): void {
    sfxRef.current('error');
    if (useSettings.getState().haptics && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([24, 36, 24]);
      } catch {
        // ignore
      }
    }
    triggerShake();
    setFeedback({ type: 'error', text });
  }

  function failRush(text: string): void {
    const p = puzzleRef.current;
    if (!p || !rushActiveRef.current || statusRef.current === 'failed') return;
    const idx = moveIndexRef.current;
    const expected = p.moves[idx];
    if (expected) {
      const parsed = parseUci(expected);
      if (parsed) setHint({ from: parsed.from, to: parsed.to });
    }
    setStatus('failed');
    setOpponentMoving(false);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setRushTime((prev) => Math.max(0, prev - RUSH_PENALTY_MS));
    setSessionStreak(0);
    triggerWrongFeedback(text);
    if (!recordedFailRef.current) {
      recordedFailRef.current = true;
      const res = useProgress.getState().recordPuzzle(p.rating, false, false, 'rush', p.id);
      setRatingChange(res);
    }
    const token = sessionTokenRef.current;
    nextTimerRef.current = window.setTimeout(() => {
      if (token === sessionTokenRef.current && rushActiveRef.current) void loadNext('rush');
    }, 1300);
  }

  function handleWrongMove(): void {
    firstTryRef.current = false;
    setFirstTry(false);
    setAttempts((n) => n + 1);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    if (modeRef.current === 'rush') {
      failRush('Неверный ход! −10 секунд');
      return;
    }
    setFailed(true);
    triggerWrongFeedback(
      modeRef.current === 'daily'
        ? 'Неверный ход. Попробуйте ещё раз!'
        : 'Неверный ход. Попробуйте ещё раз или попросите подсказку.',
    );
  }

  function handleSolved(p: Puzzle, targetMode: PuzzleMode): void {
    setStatus('solved');
    setOpponentMoving(false);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setHint(null);
    setFailed(false);
    const res = useProgress.getState().recordPuzzle(p.rating, true, firstTryRef.current, targetMode, p.id);
    setRatingChange(res);
    const delta = res.ratingAfter - res.ratingBefore;
    const sign = delta >= 0 ? '+' : '';
    setSessionSolved((n) => n + 1);
    setSessionStreak((n) => {
      const next = n + 1;
      setSessionBestStreak((best) => Math.max(best, next));
      return next;
    });
    setFeedback({
      type: 'success',
      text:
        targetMode === 'daily'
          ? `Задача дня решена! Рейтинг: ${res.ratingBefore} → ${res.ratingAfter} (${sign}${delta})`
          : `Задача решена! Рейтинг: ${res.ratingBefore} → ${res.ratingAfter} (${sign}${delta})`,
    });
    sfxRef.current('success');
    const s = useSettings.getState();
    if (s.confetti && !s.reduceMotion) fireConfetti({ originY: 0.38 });
    if (targetMode === 'rush') {
      rushScoreRef.current += 1;
      setRushScore(rushScoreRef.current);
      const token = sessionTokenRef.current;
      nextTimerRef.current = window.setTimeout(() => {
        if (token === sessionTokenRef.current && rushActiveRef.current) void loadNext('rush');
      }, 850);
    }
  }

  function applyUserMove(from: Square, to: Square, promo?: 'q' | 'r' | 'b' | 'n'): void {
    const p = puzzleRef.current;
    const chess = positionRef.current;
    if (!p || !chess || statusRef.current !== 'your-turn') return;
    const idx = moveIndexRef.current;
    const expected = p.moves[idx];
    const parsed = parseUci(expected);
    if (!parsed) return;

    if (parsed.promotion && !promo && from === parsed.from && to === parsed.to) {
      setPendingPromotion({ from, to });
      setSelected(null);
      setLegalTargets([]);
      return;
    }

    const matches = from === parsed.from && to === parsed.to && (promo ?? '') === (parsed.promotion ?? '');
    if (!matches) {
      handleWrongMove();
      return;
    }

    let move: Move;
    try {
      move = chess.move({ from, to, promotion: parsed.promotion });
    } catch {
      handleWrongMove();
      return;
    }

    const targetMode = modeRef.current;
    const newIndex = idx + 1;
    setFen(chess.fen());
    setLastMove({ from: move.from, to: move.to });
    setMoveIndex(newIndex);
    moveIndexRef.current = newIndex;
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setHint(null);

    if (newIndex >= p.moves.length) {
      handleSolved(p, targetMode);
      return;
    }

    setStatus('opponent');
    setOpponentMoving(true);
    setFeedback({ type: 'info', text: 'Отличный ход! Соперник отвечает…' });
    sfxRef.current(puzzleSound(move, chess));

    const token = sessionTokenRef.current;
    opponentTimerRef.current = window.setTimeout(() => {
      if (token !== sessionTokenRef.current) return;
      try {
        const oppParsed = parseUci(p.moves[newIndex]);
        if (!oppParsed) throw new Error('bad reply');
        const oppMove = chess.move(oppParsed);
        const afterIndex = newIndex + 1;
        setFen(chess.fen());
        setLastMove({ from: oppMove.from, to: oppMove.to });
        setMoveIndex(afterIndex);
        moveIndexRef.current = afterIndex;
        setOpponentMoving(false);
        setStatus('your-turn');
        setFeedback({ type: 'info', text: 'Ваш ход! Продолжите комбинацию.' });
        sfxRef.current(puzzleSound(oppMove, chess));
      } catch {
        setOpponentMoving(false);
        setStatus('failed');
        setFeedback({ type: 'error', text: 'Не удалось продолжить линию. Нажмите «Следующая».' });
      }
    }, 540);
  }

  function handleSquareClick(square: Square): void {
    if (!canInteract) return;
    const chess = positionRef.current;
    if (!chess) return;
    const piece = chess.get(square);
    if (selected) {
      if (square === selected) {
        setSelected(null);
        setLegalTargets([]);
        return;
      }
      if (legalTargets.includes(square)) {
        applyUserMove(selected, square);
        return;
      }
    }
    if (piece && piece.color === userColor) {
      setSelected(square);
      setLegalTargets(Array.from(new Set(chess.moves({ square, verbose: true }).map((m) => m.to))));
      setHint(null);
      sfxRef.current('select');
    } else if (selected) {
      setSelected(null);
      setLegalTargets([]);
    }
  }

  function handleDrop(from: Square, to: Square): void {
    if (!canInteract) return;
    if (from === selected && !legalTargets.includes(to)) {
      handleWrongMove();
      return;
    }
    applyUserMove(from, to);
  }

  function handlePromotionPick(type: 'q' | 'r' | 'b' | 'n'): void {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    applyUserMove(from, to, type);
  }

  function handleHint(): void {
    const p = puzzleRef.current;
    if (!p || !canInteract || modeRef.current === 'rush') return;
    const parsed = parseUci(p.moves[moveIndexRef.current]);
    if (!parsed) return;
    firstTryRef.current = false;
    setFirstTry(false);
    setHint({ from: parsed.from, to: parsed.to });
    setFeedback({ type: 'warn', text: 'Подсказка: смотрите на стрелку. Какой фигурой и куда нужно пойти?' });
    sfxRef.current('hint');
  }

  function handleShowSolution(): void {
    const p = puzzleRef.current;
    const chess = positionRef.current;
    if (!p || !chess || statusRef.current !== 'your-turn') return;
    const idx = moveIndexRef.current;
    const parsed = parseUci(p.moves[idx]);
    const line = remainingLine(chess.fen(), p.moves, idx);
    setSolutionLine(line);
    setRevealedState(p, parsed ? { from: parsed.from, to: parsed.to } : null, line);
  }

  function setRevealedState(p: Puzzle, expected: { from: string; to: string } | null, line: string[]): void {
    setStatus('revealed');
    setOpponentMoving(false);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    if (expected) setHint(expected);
    firstTryRef.current = false;
    setFirstTry(false);
    setSessionStreak(0);
    if (!recordedFailRef.current) {
      recordedFailRef.current = true;
      const res = useProgress.getState().recordPuzzle(p.rating, false, false, modeRef.current, p.id);
      setRatingChange(res);
    }
    setFeedback({
      type: 'warn',
      text: line.length > 0 ? `Решение: ${line.join(' ')}` : 'Решение показано на доске.',
    });
    sfxRef.current('error');
  }

  function handleNext(): void {
    if (modeRef.current === 'daily') {
      switchMode('train');
      return;
    }
    void loadNext(modeRef.current);
  }

  function handleSkip(): void {
    if (modeRef.current === 'rush') {
      if (rushActiveRef.current && statusRef.current === 'your-turn') failRush('Пропущено! −10 секунд');
      return;
    }
    handleNext();
  }

  function handleFilterChange(kind: 'theme' | 'level', value: string): void {
    if (kind === 'theme') updateSetting('puzzleTheme', value);
    else updateSetting('puzzleLevel', value as PuzzleLevel);
    if (modeRef.current === 'train') void loadNext('train');
  }

  /* ------------------------------- Submit -------------------------------- */
  function openSubmit(target: LeaderboardMode): void {
    setSubmitMode(target);
    setLeaderboardTab(target);
    setSubmitError(null);
    setSubmitOpen(true);
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const name = nickname.trim() || 'Гость';
    const current = useProgress.getState();
    const score = submitMode === 'rush' ? Math.max(current.rushBest, rushScoreRef.current) : current.puzzleRating;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitScore({
        name,
        score,
        solved: current.puzzlesSolved,
        mode: submitMode,
      });
      try {
        localStorage.setItem('chessyfy-nickname', name);
      } catch {
        // ignore
      }
      setLeaderboard((prev) => ({ ...prev, [submitMode]: result.entries }));
      setLeaderboardSource(result.source);
      setLastSubmittedId(result.entry.id);
      setSubmitOpen(false);
      showToast(result.source === 'api' ? 'Результат отправлен в общий рейтинг!' : 'Сервер недоступен — результат сохранён локально.');
    } catch {
      setSubmitError('Не удалось отправить результат. Попробуйте ещё раз.');
    } finally {
      setSubmitting(false);
    }
  }

  /* ------------------------------- Derived ------------------------------- */
  const themeGroup = getThemeGroup(settings.puzzleTheme);
  const entries = leaderboard[leaderboardTab] ?? [];
  const submitScoreValue =
    submitMode === 'rush'
      ? Math.max(progress.rushBest, rushScore)
      : progress.puzzleRating;
  const remainingMoves = puzzle ? Math.max(0, Math.ceil((puzzle.moves.length - moveIndex) / 2)) : 0;

  const boardOrientation: Color = userColor;
  const isOverlayRushEnd = mode === 'rush' && rushEnded;

  const modeOptions: { value: PuzzleMode; label: string; icon: string }[] = [
    { value: 'train', label: 'Тренировка', icon: 'Brain' },
    { value: 'rush', label: 'Раш 3:00', icon: 'Timer' },
    { value: 'daily', label: 'Задача дня', icon: 'Sparkles' },
  ];

  const themeChips = useMemo(() => (puzzle ? puzzle.themes.slice(0, 4) : []), [puzzle]);

  return (
    <div className="puzzles-page">
      <div className="page-header">
        <div>
          <span className="section-kicker">Тренажёр</span>
          <h2 className="page-title">Задачи и головоломки</h2>
          <p className="page-lead">
            Настоящие позиции из партий: находите лучший ход, тренируйте тактическое зрение и поднимайте рейтинг.
          </p>
        </div>
        <div className="page-header__chips">
          <Chip icon={meta?.source === 'api' ? 'Wifi' : 'WifiOff'} tone={meta?.source === 'api' ? 'success' : 'default'}>
            {meta
              ? `${formatNumber(meta.total)} ${pluralRu(meta.total, 'задача', 'задачи', 'задач')} · ${meta.source === 'api' ? 'онлайн-база' : 'офлайн-набор'}`
              : 'Загружаем базу…'}
          </Chip>
        </div>
      </div>

      <div className="puzzle-stats">
        <div className="stat-pill">
          <span className="stat-pill__icon"><Icon name="TrendingUp" size={18} /></span>
          <span><em>Рейтинг</em><strong>{progress.puzzleRating}</strong></span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill__icon stat-pill__icon--flame"><Icon name="Flame" size={18} /></span>
          <span><em>Серия дней</em><strong>{progress.currentStreak}</strong></span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill__icon stat-pill__icon--green"><Icon name="CheckCircle2" size={18} /></span>
          <span><em>Сегодня решено</em><strong>{progress.solvedTodayCount}</strong></span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill__icon stat-pill__icon--amber"><Icon name="Timer" size={18} /></span>
          <span><em>Рекорд раша</em><strong>{progress.rushBest}</strong></span>
        </div>
      </div>

      <div className="puzzle-mode-row">
        <Segmented<PuzzleMode> ariaLabel="Режим решения задач" options={modeOptions} value={mode} onChange={switchMode} />
        {mode === 'train' && (
          <span className="puzzle-mode-note">
            {themeGroup.label} · {puzzleLevelLabel(settings.puzzleLevel)}
          </span>
        )}
      </div>

      <div className="puzzles-layout">
        <section className="puzzle-board-col" aria-label="Тренажёр задач">
          {mode === 'rush' && (
            <div className={`rush-hud ${rushTime < 30_000 ? 'is-low' : ''}`}>
              <div className="rush-hud__timer">
                <span className="rush-hud__label">Осталось времени</span>
                <strong>{formatClock(rushTime)}</strong>
              </div>
              <div className="rush-hud__bar">
                <span style={{ width: `${Math.max(0, Math.min(100, (rushTime / RUSH_DURATION_MS) * 100))}%` }} />
              </div>
              <div className="rush-hud__score">
                <span className="rush-hud__label">Решено</span>
                <strong>{rushScore}</strong>
              </div>
            </div>
          )}

          <div className={`puzzle-feedback puzzle-feedback--${feedback.type}`} role="status" aria-live="polite">
            <Icon name={FEEDBACK_ICON[feedback.type]} size={20} />
            <span>{feedback.text}</span>
            {puzzle && (
              <span className="puzzle-feedback__meta">
                {puzzle.themes[0] ? themeLabel(puzzle.themes[0]) : 'Тактика'} · {puzzle.rating}
              </span>
            )}
          </div>

          <div className="puzzle-board-wrap">
            {loading && !puzzle ? (
              <div className="board-skeleton board-skeleton--lg" aria-label="Загрузка задачи">
                <span className="spinner" />
              </div>
            ) : error && !puzzle ? (
              <div className="puzzle-error">
                <Icon name="WifiOff" size={34} />
                <strong>Задача не загрузилась</strong>
                <p>{error}</p>
                <Button icon="RefreshCw" onClick={() => (mode === 'daily' ? void loadDaily() : void loadNext())}>
                  Попробовать снова
                </Button>
              </div>
            ) : puzzle ? (
              <>
                <Board
                  fen={fen || puzzle.fen}
                  orientation={boardOrientation}
                  lastMove={lastMove}
                  selected={selected}
                  legalTargets={legalTargets}
                  onSquareClick={handleSquareClick}
                  onDrop={handleDrop}
                  movableColor={canInteract ? userColor : null}
                  interactive={canInteract}
                  hint={hint}
                  resetKey={`puzzle-${puzzle.id}`}
                  size="fluid"
                  shake={shake}
                  ariaLabel="Доска с задачей"
                />
                {loading && (
                  <div className="board-loading-overlay">
                    <span className="spinner" />
                  </div>
                )}
                {status === 'solved' && (
                  <div className="puzzle-stamp puzzle-stamp--solved" aria-hidden="true">
                    <Icon name="CheckCircle2" size={22} /> Решено
                  </div>
                )}
                {isOverlayRushEnd && !rushDialogOpen && (
                  <div className="rush-over">
                    <span className="rush-over__icon"><Icon name="Timer" size={30} /></span>
                    <h3>Время вышло!</h3>
                    <p>Ваш результат: <strong>{rushScore}</strong> {pluralRu(rushScore, 'задача', 'задачи', 'задач')}</p>
                    <Button magnetic icon="RefreshCw" onClick={startRush}>
                      Ещё раш
                    </Button>
                  </div>
                )}
              </>
            ) : null}
          </div>

          <div className="puzzle-actions">
            {mode === 'rush' ? (
              <>
                <Button
                  variant="tonal"
                  icon="SkipForward"
                  onClick={handleSkip}
                  disabled={!rushActive || status !== 'your-turn'}
                >
                  Пропустить (−10 сек)
                </Button>
                <Button variant="outlined" icon="Flag" onClick={endRush} disabled={!rushActive}>
                  Завершить раш
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="tonal"
                  icon="Lightbulb"
                  onClick={handleHint}
                  disabled={!canInteract}
                  title="Показать, какой фигурой ходить"
                >
                  Подсказка
                </Button>
                <Button
                  variant="outlined"
                  icon="Eye"
                  onClick={handleShowSolution}
                  disabled={status !== 'your-turn'}
                >
                  Показать решение
                </Button>
                <Button
                  variant={status === 'solved' || status === 'revealed' ? 'filled' : 'text'}
                  icon={mode === 'daily' ? 'Brain' : 'ArrowRight'}
                  iconAfter={mode === 'train' ? 'ArrowRight' : undefined}
                  onClick={handleNext}
                >
                  {mode === 'daily' ? 'К тренировке' : 'Следующая'}
                </Button>
              </>
            )}
          </div>

          {puzzle && mode !== 'rush' && (
            <div className="puzzle-meta-line">
              <span>Задача #{puzzle.id.replace(/^0+/, '') || puzzle.id}</span>
              <span className="puzzle-meta-line__dot">•</span>
              <span>Ход {userColor === 'w' ? 'белых' : 'чёрных'}</span>
              {remainingMoves > 0 && status !== 'solved' && status !== 'revealed' && (
                <>
                  <span className="puzzle-meta-line__dot">•</span>
                  <span>Ваших ходов в комбинации: {remainingMoves}</span>
                </>
              )}
              {!firstTry && status !== 'solved' && (
                <>
                  <span className="puzzle-meta-line__dot">•</span>
                  <span>Попыток: {attempts + 1}</span>
                </>
              )}
            </div>
          )}
        </section>

        <aside className="puzzle-side">
          <Card variant="filled" className="puzzle-info-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">О задаче</span>
                <h3 className="section-title section-title--sm">
                  {puzzle ? themeLabel(puzzle.themes[0] ?? 'tactics') : 'Загрузка…'}
                </h3>
              </div>
              {puzzle && <span className="rating-badge">{puzzle.rating}</span>}
            </div>
            {puzzle ? (
              <>
                <div className="chip-row">
                  {mode === 'daily' && (
                    <Chip icon={dailySolved ? 'CheckCircle2' : 'Sparkles'} tone={dailySolved ? 'success' : 'warn'} selected={dailySolved}>
                      {dailySolved ? 'Сегодня уже решено' : 'Задача дня'}
                    </Chip>
                  )}
                  {failed && status !== 'solved' && status !== 'revealed' && (
                    <Chip icon="Info" tone="warn">
                      Была ошибка
                    </Chip>
                  )}
                  {themeChips.map((theme) => (
                    <Chip key={theme}>{themeLabel(theme)}</Chip>
                  ))}
                  <Chip icon="Target">{puzzleLevelLabel(levelForRating(puzzle.rating))}</Chip>
                </div>
                <p className="muted-text">
                  {themeGroup.description}. {userColor === 'w' ? 'Белые' : 'Чёрные'} начинают и находят сильнейшее продолжение.
                  {status === 'solved' ? ' Задача решена — можно переходить к следующей.' : ''}
                </p>
                {solutionLine.length > 0 && (
                  <div className="solution-line">
                    <span>Решение</span>
                    <strong>{solutionLine.join(' ')}</strong>
                  </div>
                )}
                {ratingChange && (
                  <div className={`rating-delta ${ratingChange.ratingAfter >= ratingChange.ratingBefore ? 'is-up' : 'is-down'}`}>
                    <Icon name="TrendingUp" size={16} />
                    Рейтинг: {ratingChange.ratingBefore} → {ratingChange.ratingAfter}
                  </div>
                )}
              </>
            ) : (
              <p className="muted-text">Подбираем позицию…</p>
            )}
          </Card>

          <Card variant="filled" className="puzzle-session-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">{mode === 'rush' ? 'Текущий раш' : 'Сессия'}</span>
                <h3 className="section-title section-title--sm">
                  {mode === 'rush' ? `${rushScore} ${pluralRu(rushScore, 'задача', 'задачи', 'задач')}` : 'Твои результаты'}
                </h3>
              </div>
              <span className="session-flame" title="Текущая серия">
                <Icon name="Flame" size={17} /> {sessionStreak}
              </span>
            </div>
            <div className="session-grid">
              <div>
                <strong>{sessionSolved}</strong>
                <span>решено за сессию</span>
              </div>
              <div>
                <strong>{sessionBestStreak}</strong>
                <span>лучшая серия</span>
              </div>
              <div>
                <strong>{progress.currentStreak}</strong>
                <span>дней подряд</span>
              </div>
            </div>
          </Card>

          <Card variant="outlined" className="puzzle-filter-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Настройка тренировки</span>
                <h3 className="section-title section-title--sm">Что тренируем?</h3>
              </div>
              <Icon name="SlidersHorizontal" size={20} />
            </div>
            <label className="field-label" htmlFor="puzzle-theme-select">
              Мотив
            </label>
            <select
              id="puzzle-theme-select"
              className="select"
              value={settings.puzzleTheme}
              disabled={mode !== 'train'}
              onChange={(event) => handleFilterChange('theme', event.target.value)}
            >
              {PUZZLE_THEME_GROUPS.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
            <span className="field-label">Сложность</span>
            <div className="chip-row">
              {PUZZLE_LEVELS.map((level) => (
                <Chip
                  key={level.id}
                  selected={settings.puzzleLevel === level.id}
                  onClick={mode === 'train' ? () => handleFilterChange('level', level.id) : undefined}
                  title={level.hint}
                  disabled={mode !== 'train'}
                >
                  {level.label}
                </Chip>
              ))}
            </div>
            {mode !== 'train' && (
              <p className="field-hint">Фильтры доступны в режиме «Тренировка». В раше и задаче дня используются все мотивы.</p>
            )}
          </Card>

          <Card variant="filled" className="leaderboard-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Соревнование</span>
                <h3 className="section-title section-title--sm">Лидеры Chessyfy</h3>
              </div>
              <Icon name="Trophy" size={20} />
            </div>
            <Segmented<LeaderboardMode>
              size="sm"
              ariaLabel="Таблица лидеров"
              value={leaderboardTab}
              onChange={(value) => setLeaderboardTab(value)}
              options={[
                { value: 'rush', label: 'Раш' },
                { value: 'rating', label: 'Рейтинг' },
              ]}
            />
            <div className="leaderboard">
              {entries.length === 0 ? (
                <div className="leaderboard__empty">
                  <span className="spinner spinner--sm" /> Загружаем лидеров…
                </div>
              ) : (
                entries.slice(0, 5).map((entry, index) => (
                  <div key={entry.id} className={`leaderboard__row ${entry.id === lastSubmittedId ? 'is-you' : ''}`}>
                    <span className={`leaderboard__rank leaderboard__rank--${index + 1}`}>{index + 1}</span>
                    <span className="leaderboard__name">
                      {entry.name}
                      <em>{entry.solved} {pluralRu(entry.solved, 'задача', 'задачи', 'задач')}</em>
                    </span>
                    <strong className="leaderboard__score">
                      {entry.score}
                      {leaderboardTab === 'rush' ? ' задач' : ''}
                    </strong>
                  </div>
                ))
              )}
              {(() => {
                if (!lastSubmittedId) return null;
                const myIndex = entries.findIndex((entry) => entry.id === lastSubmittedId);
                if (myIndex < 5) return null;
                const entry = entries[myIndex];
                return (
                  <>
                    <div className="leaderboard__divider">твой результат</div>
                    <div className="leaderboard__row is-you">
                      <span className="leaderboard__rank">{myIndex + 1}</span>
                      <span className="leaderboard__name">
                        {entry.name}
                        <em>{entry.solved} {pluralRu(entry.solved, 'задача', 'задачи', 'задач')}</em>
                      </span>
                      <strong className="leaderboard__score">
                        {entry.score}
                        {leaderboardTab === 'rush' ? ' задач' : ''}
                      </strong>
                    </div>
                  </>
                );
              })()}
            </div>
            <Button variant="tonal" icon="Send" fullWidth onClick={() => openSubmit(leaderboardTab)}>
              Отправить результат
            </Button>
            <p className="field-hint field-hint--center">
              {leaderboardSource === 'api' ? 'Общий рейтинг на сервере Chessyfy' : 'Сервер недоступен — рейтинг сохраняется в браузере'}
            </p>
          </Card>
        </aside>
      </div>

      {/* -------------------------- Promotion dialog ------------------------ */}
      <Dialog
        open={pendingPromotion !== null}
        onClose={() => setPendingPromotion(null)}
        title="Превращение пешки"
        subtitle="Выберите фигуру"
        icon="Crown"
        size="sm"
      >
        <div className="promotion-picker">
          {(
            [
              { type: 'q', label: 'Ферзь' },
              { type: 'r', label: 'Ладья' },
              { type: 'b', label: 'Слон' },
              { type: 'n', label: 'Конь' },
            ] as const
          ).map((item) => (
            <button
              key={item.type}
              type="button"
              className="promotion-picker__item"
              onClick={() => handlePromotionPick(item.type)}
              aria-label={item.label}
            >
              <span className="promotion-picker__piece">
                <Piece type={item.type} color={userColor} setId={settings.pieceSet} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </Dialog>

      {/* ---------------------------- Rush dialog --------------------------- */}
      <Dialog
        open={rushDialogOpen}
        onClose={() => setRushDialogOpen(false)}
        title="Раш завершён!"
        subtitle="Три минуты пролетели незаметно"
        icon="Timer"
        size="md"
        footer={
          <>
            <Button variant="text" onClick={() => setRushDialogOpen(false)}>
              Закрыть
            </Button>
            <Button
              variant="tonal"
              icon="Send"
              onClick={() => {
                setRushDialogOpen(false);
                openSubmit('rush');
              }}
            >
              В рейтинг
            </Button>
            <Button magnetic icon="RefreshCw" onClick={startRush}>
              Ещё раш
            </Button>
          </>
        }
      >
        <div className="rush-result">
          <div className="rush-result__score">
            <strong>{rushScore}</strong>
            <span>{pluralRu(rushScore, 'задача', 'задачи', 'задач')} решено</span>
          </div>
          <div className="rush-result__stats">
            <div>
              <span>Лучшая серия</span>
              <strong>{sessionBestStreak}</strong>
            </div>
            <div>
              <span>Личный рекорд</span>
              <strong>{progress.rushBest}</strong>
            </div>
            <div>
              <span>Рейтинг задач</span>
              <strong>{progress.puzzleRating}</strong>
            </div>
          </div>
        </div>
      </Dialog>

      {/* --------------------------- Submit dialog -------------------------- */}
      <Dialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Отправить результат"
        subtitle={submitMode === 'rush' ? 'Таблица лидеров раша' : 'Таблица лидеров по рейтингу задач'}
        icon="Trophy"
        size="sm"
      >
        <form className="submit-form" onSubmit={handleSubmit}>
          <div className="submit-preview">
            <span>Ваш результат</span>
            <strong>
              {submitScoreValue}
              {submitMode === 'rush' ? ' задач' : ' рейтинга'}
            </strong>
          </div>
          <label className="field-label" htmlFor="nickname-input">
            Ник в таблице лидеров
          </label>
          <input
            id="nickname-input"
            className="text-input"
            type="text"
            value={nickname}
            maxLength={20}
            placeholder="Например, Гроссмейстер"
            onChange={(event) => setNickname(event.target.value)}
            autoComplete="nickname"
          />
          {submitError && <p className="form-error">{submitError}</p>}
          <p className="field-hint">
            Результат сохраняется на сервере Chessyfy (Railway). Если сервер недоступен, он попадёт в локальную таблицу.
          </p>
          <div className="submit-form__actions">
            <Button variant="text" onClick={() => setSubmitOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" magnetic icon="Send" disabled={submitting}>
              {submitting ? 'Отправляем…' : 'Отправить'}
            </Button>
          </div>
        </form>
      </Dialog>

      {toast && (
        <div className="toast" role="status">
          <Icon name="CheckCircle2" size={18} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function levelForRating(rating: number): PuzzleLevel {
  if (rating < 1200) return 'easy';
  if (rating < 1600) return 'medium';
  if (rating < 2000) return 'hard';
  return 'expert';
}
