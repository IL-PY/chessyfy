import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Piece } from '../components/Piece';
import { Card, Chip, Dialog, Segmented } from '../components/ui';
import { BOT_LEVELS, BOT_PROFILES, TIME_CONTROLS, getBotLevel, getBotProfile } from '../data/bots';
import { requestBotMove } from '../lib/botClient';
import { capturedFromHistory, formatClock, formatNumber } from '../lib/chess-utils';
import { fireConfetti } from '../lib/confetti';
import { evalToWhiteProbability, formatEval, quickEval } from '../lib/engine';
import type { SoundName } from '../lib/sound';
import { useProgress } from '../store/useProgress';
import { useSettings, useSfx } from '../store/useSettings';
import type { BotLevel, Color as PieceColor, GameMode, GameResult, TimeControlId } from '../types';

interface GameStatus {
  over: boolean;
  winner: PieceColor | null;
  reason: string;
  result: string;
  check: boolean;
}

interface Snapshot {
  fen: string;
  history: Move[];
  lastMove: { from: string; to: string } | null;
  turn: PieceColor;
  status: GameStatus;
}

interface ActiveConfig {
  mode: GameMode;
  levelId: BotLevel;
  profileId: string;
  timeId: TimeControlId;
}

interface EndOverride {
  winner: PieceColor | null;
  reason: string;
}

interface Outcome {
  title: string;
  subtitle: string;
  result: string;
  tone: 'win' | 'loss' | 'draw';
  icon: string;
}

function buildStatus(chess: Chess): GameStatus {
  const turn = chess.turn();
  if (chess.isCheckmate()) {
    const winner: PieceColor = turn === 'w' ? 'b' : 'w';
    return { over: true, winner, reason: 'Мат', result: winner === 'w' ? '1–0' : '0–1', check: true };
  }
  if (chess.isStalemate()) return { over: true, winner: null, reason: 'Пат', result: '½–½', check: false };
  if (chess.isInsufficientMaterial()) return { over: true, winner: null, reason: 'Недостаточно материала', result: '½–½', check: false };
  if (chess.isThreefoldRepetition()) return { over: true, winner: null, reason: 'Троекратное повторение', result: '½–½', check: false };
  if (chess.isDrawByFiftyMoves()) return { over: true, winner: null, reason: 'Правило 50 ходов', result: '½–½', check: false };
  if (chess.isDraw()) return { over: true, winner: null, reason: 'Ничья', result: '½–½', check: false };
  return { over: false, winner: null, reason: '', result: '*', check: chess.isCheck() };
}

function makeSnapshot(chess: Chess): Snapshot {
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

function vibrate(pattern: number | number[], enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported devices
  }
}

export function PlayPage() {
  const settings = useSettings();
  const updateSetting = useSettings((s) => s.update);
  const sfx = useSfx();
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;

  const chessRef = useRef(new Chess());
  const [snap, setSnap] = useState<Snapshot>(() => makeSnapshot(chessRef.current));
  const snapRef = useRef(snap);
  snapRef.current = snap;

  const [config, setConfig] = useState<ActiveConfig>(() => ({
    mode: settings.playMode,
    levelId: settings.playLevel,
    profileId: settings.playProfile,
    timeId: settings.playTime,
  }));
  const configRef = useRef(config);
  configRef.current = config;

  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [phase, setPhase] = useState<'playing' | 'over'>('playing');
  const [endOverride, setEndOverride] = useState<EndOverride | null>(null);
  const [gameId, setGameId] = useState(0);

  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square; color: PieceColor } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [shake, setShake] = useState(false);
  const shakeTimer = useRef<number | null>(null);

  const [evalCp, setEvalCp] = useState(0);
  const [engineInfo, setEngineInfo] = useState<{ depth: number; nodes: number } | null>(null);
  const [clocks, setClocks] = useState<{ w: number | null; b: number | null }>({ w: null, b: null });

  const [setupOpen, setSetupOpen] = useState(false);
  const [resignOpen, setResignOpen] = useState(false);
  const [gameOverOpen, setGameOverOpen] = useState(false);

  const botTokenRef = useRef(0);
  const recordedRef = useRef(-1);
  const moveListRef = useRef<HTMLDivElement>(null);

  const over = phase === 'over' || snap.status.over || endOverride !== null;

  const haptic = useCallback(
    (pattern: number | number[]) => vibrate(pattern, useSettings.getState().haptics),
    [],
  );

  const triggerIllegal = useCallback(() => {
    sfxRef.current('illegal');
    haptic([24, 36, 24]);
    setShake(true);
    if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(false), 460);
  }, [haptic]);

  const addIncrement = useCallback((color: PieceColor) => {
    const tc = TIME_CONTROLS.find((t) => t.id === configRef.current.timeId);
    if (!tc || !tc.initialMs || !tc.incrementMs) return;
    setClocks((prev) => (prev[color] === null ? prev : { ...prev, [color]: (prev[color] as number) + tc.incrementMs }));
  }, []);

  const startGame = useCallback(() => {
    const s = useSettings.getState();
    const tc = TIME_CONTROLS.find((t) => t.id === s.playTime) ?? TIME_CONTROLS[0];
    const side: PieceColor = s.playSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : s.playSide;
    const chess = new Chess();
    chessRef.current = chess;
    botTokenRef.current += 1;
    recordedRef.current = -1;

    setConfig({ mode: s.playMode, levelId: s.playLevel, profileId: s.playProfile, timeId: s.playTime });
    setPlayerColor(side);
    setOrientation(side);
    setSnap(makeSnapshot(chess));
    setPhase('playing');
    setEndOverride(null);
    setSelected(null);
    setLegalTargets([]);
    setHint(null);
    setHintBusy(false);
    setPromotion(null);
    setThinking(false);
    setEvalCp(0);
    setEngineInfo(null);
    setClocks({ w: tc.initialMs, b: tc.initialMs });
    setSetupOpen(false);
    setResignOpen(false);
    setGameOverOpen(false);
    setShake(false);
    setGameId((id) => id + 1);
    window.setTimeout(() => sfxRef.current('gameStart'), 80);
  }, []);

  // Start the first game automatically so "Играть" is always one click away.
  useEffect(() => {
    startGame();
    return () => {
      botTokenRef.current += 1;
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
    };
  }, [startGame]);

  // Whether a move can be executed right now. Unlike `canPlayerAct`, this does
  // not depend on the promotion dialog: the picker closes it and immediately
  // requests the promotion move within the same render.
  const canMoveNow =
    phase === 'playing' && !over && !thinking && (config.mode === 'local' || snap.turn === playerColor);
  const canPlayerAct = canMoveNow && promotion === null;

  /* ------------------------------ Bot turn ------------------------------ */
  useEffect(() => {
    if (phase !== 'playing' || over || config.mode !== 'bot' || snap.turn === playerColor) return;
    const token = (botTokenRef.current += 1);
    const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
    const level = getBotLevel(config.levelId);
    const profile = getBotProfile(config.profileId);
    setThinking(true);
    setHint(null);

    requestBotMove(snap.fen, {
      depth: level.depth,
      timeMs: level.timeMs,
      randomness: Math.min(0.9, level.randomness + profile.noise * 0.25),
      blunderChance: level.blunderChance,
      aggression: profile.aggression,
    })
      .then((result) => {
        if (token !== botTokenRef.current) return;
        setThinking(false);
        const chess = chessRef.current;
        if (!result || chess.isGameOver() || chess.turn() !== botColor) return;
        let move: Move;
        try {
          move = chess.move({ from: result.from, to: result.to, promotion: result.promotion });
        } catch {
          return;
        }
        const next = makeSnapshot(chess);
        setSnap(next);
        setEvalCp(result.score);
        setEngineInfo({ depth: result.depth, nodes: result.nodes });
        setSelected(null);
        setLegalTargets([]);
        setHint(null);
        setPromotion(null);
        addIncrement(botColor);
        sfxRef.current(soundForMove(move, next.status));
        haptic(8);
      })
      .catch(() => {
        if (token === botTokenRef.current) setThinking(false);
      });

    return () => {
      if (botTokenRef.current === token) botTokenRef.current += 1;
    };
  }, [
    phase,
    over,
    snap.fen,
    snap.turn,
    config.mode,
    config.levelId,
    config.profileId,
    config.timeId,
    playerColor,
    gameId,
    addIncrement,
    haptic,
  ]);

  /* ------------------------------- Clocks ------------------------------- */
  const hasClock = clocks.w !== null && clocks.b !== null;
  useEffect(() => {
    if (!hasClock || phase !== 'playing' || over) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      const turn = snapRef.current.turn;
      setClocks((prev) => {
        if (prev.w === null || prev.b === null) return prev;
        const value = prev[turn];
        if (value === null || value <= 0) return prev;
        return { ...prev, [turn]: Math.max(0, value - dt) };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [hasClock, phase, over]);

  const finishWithOverride = useCallback(
    (override: EndOverride) => {
      botTokenRef.current += 1;
      setThinking(false);
      setEndOverride(override);
      setPhase('over');
      setSelected(null);
      setLegalTargets([]);
      setHint(null);
      setPromotion(null);
      sfxRef.current('gameEnd');
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'playing' || over || clocks.w === null || clocks.b === null) return;
    if (clocks.w <= 0) finishWithOverride({ winner: 'b', reason: 'Время белых истекло' });
    else if (clocks.b <= 0) finishWithOverride({ winner: 'w', reason: 'Время чёрных истекло' });
  }, [clocks, phase, over, finishWithOverride]);

  /* ------------------------------- Outcome ------------------------------ */
  const outcome = useMemo<Outcome | null>(() => {
    const resolve = (winner: PieceColor | null, reason: string): Outcome => {
      if (winner === null) {
        return { title: 'Ничья', subtitle: reason, result: '½–½', tone: 'draw', icon: 'Shuffle' };
      }
      if (config.mode === 'bot') {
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
    if (snap.status.over) return resolve(snap.status.winner, snap.status.reason);
    return null;
  }, [endOverride, snap.status, config.mode, playerColor]);

  useEffect(() => {
    if (!outcome || recordedRef.current === gameId) return;
    recordedRef.current = gameId;
    if (config.mode === 'bot') {
      const result: GameResult = outcome.tone === 'win' ? 'win' : outcome.tone === 'loss' ? 'loss' : 'draw';
      useProgress.getState().recordGame(result);
      if (result === 'win') {
        const s = useSettings.getState();
        if (s.confetti && !s.reduceMotion) {
          window.setTimeout(() => fireConfetti({ originY: 0.4 }), 260);
        }
      }
    }
    setGameOverOpen(true);
  }, [outcome, gameId, config.mode]);

  /* ------------------------------- Moves -------------------------------- */
  const requestMove = useCallback(
    (from: Square, to: Square, promo?: 'q' | 'r' | 'b' | 'n'): boolean => {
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
        setPromotion({ from, to, color: piece.color });
        setSelected(null);
        setLegalTargets([]);
        setHint(null);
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
      setSnap(next);
      setSelected(null);
      setLegalTargets([]);
      setHint(null);
      setPromotion(null);
      setEvalCp(quickEval(next.fen));
      setEngineInfo(null);
      addIncrement(move.color);
      sfxRef.current(soundForMove(move, next.status));
      haptic(10);
      return true;
    },
    [canMoveNow, triggerIllegal, addIncrement, haptic],
  );

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (!canPlayerAct) return;
      const chess = chessRef.current;
      const piece = chess.get(square);
      if (selected) {
        if (square === selected) {
          setSelected(null);
          setLegalTargets([]);
          return;
        }
        if (legalTargets.includes(square)) {
          requestMove(selected, square);
          return;
        }
      }
      if (piece && piece.color === snapRef.current.turn) {
        setSelected(square);
        const moves = chess.moves({ square, verbose: true });
        setLegalTargets(moves.map((m) => m.to));
        setHint(null);
        sfxRef.current('select');
        haptic(6);
      } else if (selected) {
        setSelected(null);
        setLegalTargets([]);
      }
    },
    [canPlayerAct, selected, legalTargets, requestMove, haptic],
  );

  const handleDrop = useCallback(
    (from: Square, to: Square) => {
      if (!canPlayerAct) return;
      if (from === selected && !legalTargets.includes(to)) {
        triggerIllegal();
        return;
      }
      requestMove(from, to);
    },
    [canPlayerAct, selected, legalTargets, requestMove, triggerIllegal],
  );

  const handlePromotionPick = (type: 'q' | 'r' | 'b' | 'n') => {
    if (!promotion) return;
    const { from, to } = promotion;
    setPromotion(null);
    requestMove(from, to, type);
  };

  const handleUndo = () => {
    if (snap.history.length === 0 || thinking) return;
    const chess = chessRef.current;
    const count = config.mode === 'bot' ? Math.min(2, snap.history.length) : 1;
    for (let i = 0; i < count; i += 1) chess.undo();
    botTokenRef.current += 1;
    const next = makeSnapshot(chess);
    setSnap(next);
    setSelected(null);
    setLegalTargets([]);
    setHint(null);
    setHintBusy(false);
    setPromotion(null);
    setThinking(false);
    setEvalCp(quickEval(next.fen));
    setEngineInfo(null);
    setEndOverride(null);
    setPhase('playing');
    setGameOverOpen(false);
    sfxRef.current('click');
  };

  const handleHint = async () => {
    if (!canPlayerAct || hintBusy) return;
    setHintBusy(true);
    try {
      const result = await requestBotMove(snap.fen, {
        depth: 3,
        timeMs: 800,
        randomness: 0,
        blunderChance: 0,
        aggression: 0.2,
      });
      if (result && snapRef.current.fen === snap.fen) {
        setHint({ from: result.from, to: result.to });
        sfxRef.current('hint');
      }
    } finally {
      setHintBusy(false);
    }
  };

  const confirmResign = () => {
    const winner: PieceColor | null = config.mode === 'bot' ? (playerColor === 'w' ? 'b' : 'w') : null;
    finishWithOverride({
      winner,
      reason: config.mode === 'bot' ? 'Вы сдались' : 'Ничья по договорённости',
    });
    setResignOpen(false);
  };

  /* ------------------------------ Derived UI ---------------------------- */
  const captured = useMemo(() => capturedFromHistory(snap.history), [snap.history]);
  const whiteCaptured = captured.byWhite;
  const blackCaptured = captured.byBlack;
  const diff = captured.diff;

  const level = getBotLevel(config.levelId);
  const profile = getBotProfile(config.profileId);
  const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = config.mode === 'bot' ? playerColor : orientation;
  const topColor: PieceColor = bottomColor === 'w' ? 'b' : 'w';

  const moveRows = useMemo(() => {
    const rows: { n: number; white?: Move; black?: Move }[] = [];
    for (let i = 0; i < snap.history.length; i += 2) {
      rows.push({ n: i / 2 + 1, white: snap.history[i], black: snap.history[i + 1] });
    }
    return rows;
  }, [snap.history]);

  useEffect(() => {
    const el = moveListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [snap.history.length]);

  const statusText = (() => {
    if (outcome) return `${outcome.title} · ${outcome.subtitle}`;
    if (thinking) return 'Соперник думает…';
    if (config.mode === 'bot') {
      if (snap.turn === playerColor) return snap.status.check ? 'Шах! Ваш ход' : 'Ваш ход';
      return snap.status.check ? 'Шах! Ход соперника' : 'Ход соперника';
    }
    const side = snap.turn === 'w' ? 'белых' : 'чёрных';
    return snap.status.check ? `Шах! Ход ${side}` : `Ход ${side}`;
  })();

  const evalProb = evalToWhiteProbability(evalCp);
  const clockFor = (color: PieceColor) => (hasClock ? clocks[color] : null);
  const activeColor = snap.turn;

  const renderPlayerCard = (color: PieceColor, position: 'top' | 'bottom') => {
    const isBotCard = config.mode === 'bot' && color === botColor;
    const name = isBotCard ? profile.name : config.mode === 'bot' ? 'Вы' : color === 'w' ? 'Белые' : 'Чёрные';
    const subtitle = isBotCard
      ? thinking
        ? 'думает…'
        : `${profile.title} · ${level.name}`
      : config.mode === 'bot'
        ? 'Ваша партия'
        : position === 'bottom'
          ? 'Игрок снизу'
          : 'Игрок сверху';
    const capturedPieces: PieceSymbol[] = color === 'w' ? whiteCaptured : blackCaptured;
    const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';
    const advantage = color === 'w' ? diff : -diff;
    const clock = clockFor(color);
    const isActive = !over && activeColor === color && phase === 'playing';
    const isLow = clock !== null && clock < 20_000;
    const avatar = isBotCard ? (
      <span className="player-avatar player-avatar--bot" style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}>
        {profile.avatar}
      </span>
    ) : (
      <span className={`player-avatar player-avatar--human ${color === 'w' ? 'is-white' : 'is-black'}`}>
        {config.mode === 'bot' ? <Icon name="User" size={22} /> : color === 'w' ? '♔' : '♚'}
      </span>
    );

    return (
      <div className={`player-card ${isActive ? 'is-active' : ''} ${thinking && isBotCard ? 'is-thinking' : ''}`}>
        {avatar}
        <div className="player-card__info">
          <div className="player-card__name-row">
            <strong>{name}</strong>
            {isBotCard && <span className="player-card__badge">{level.elo}</span>}
            {advantage > 0 && <span className="player-card__adv">+{advantage}</span>}
          </div>
          <span className="player-card__sub">{subtitle}</span>
          {capturedPieces.length > 0 && (
            <div className="captured-row" aria-label="Захваченные фигуры">
              {capturedPieces.map((piece, index) => (
                <span key={`${piece}-${index}`} className="captured-row__piece">
                  <Piece type={piece} color={capturedColor} setId={settings.pieceSet} plain />
                </span>
              ))}
            </div>
          )}
        </div>
        <div className={`player-clock ${isActive ? 'is-active' : ''} ${isLow ? 'is-low' : ''} ${clock === null ? 'is-unlimited' : ''}`}>
          {clock === null ? '∞' : formatClock(clock)}
        </div>
      </div>
    );
  };

  return (
    <div className="play-page">
      <div className="play-layout">
        <section className={`play-board-col ${settings.showEval ? '' : 'no-eval'}`} aria-label="Шахматная партия">
          {renderPlayerCard(topColor, 'top')}

          <div className={`board-with-eval ${settings.showEval ? '' : 'board-with-eval--off'}`}>
            {settings.showEval && (
              <div
                className={`eval-bar ${orientation === 'b' ? 'is-flipped' : ''}`}
                title={`Оценка позиции: ${formatEval(evalCp)}`}
                aria-label={`Оценка позиции: ${formatEval(evalCp)}`}
              >
                <div className="eval-bar__black" style={{ height: `${(1 - evalProb) * 100}%` }} />
                <div className="eval-bar__white" style={{ height: `${evalProb * 100}%` }} />
                <span className="eval-bar__mid" />
              </div>
            )}
            <div className="play-board-wrap">
              <Board
                fen={snap.fen}
                orientation={orientation}
                lastMove={snap.lastMove}
                selected={selected}
                legalTargets={legalTargets}
                onSquareClick={handleSquareClick}
                onDrop={handleDrop}
                movableColor={canPlayerAct ? snap.turn : null}
                interactive={canPlayerAct}
                hint={hint}
                resetKey={`game-${gameId}`}
                size="fluid"
                shake={shake}
                ariaLabel="Доска текущей партии"
              />
            </div>
          </div>

          {renderPlayerCard(bottomColor, 'bottom')}

          <div className="board-action-bar">
            <Button
              variant="tonal"
              size="sm"
              icon="Lightbulb"
              onClick={handleHint}
              disabled={!canPlayerAct || hintBusy}
              title="Показать лучший ход"
            >
              {hintBusy ? 'Ищу…' : 'Подсказка'}
            </Button>
            <Button
              variant="tonal"
              size="sm"
              icon="Undo2"
              onClick={handleUndo}
              disabled={snap.history.length === 0 || thinking || promotion !== null}
              title="Отменить последний ход"
            >
              Отмена
            </Button>
            <Button
              variant="tonal"
              size="sm"
              icon="FlipVertical2"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              title="Перевернуть доску"
            >
              Поворот
            </Button>
            <Button
              variant="outlined"
              size="sm"
              icon="Flag"
              onClick={() => setResignOpen(true)}
              disabled={over}
              title={config.mode === 'bot' ? 'Сдаться' : 'Завершить партию ничьей'}
            >
              {config.mode === 'bot' ? 'Сдаться' : 'Завершить'}
            </Button>
          </div>
        </section>

        <aside className="play-side">
          <Card variant="filled" className="moves-card">
            <div className="moves-card__head">
              <div>
                <span className="section-kicker">Партия</span>
                <h2 className="section-title section-title--sm">
                  {config.mode === 'bot' ? `Против ${profile.name}` : 'На одном устройстве'}
                </h2>
              </div>
              <Button variant="tonal" size="sm" icon="Plus" onClick={() => setSetupOpen(true)}>
                Новая
              </Button>
            </div>

            <div className={`turn-banner ${over ? 'is-over' : ''} ${snap.status.check && !over ? 'is-check' : ''}`}>
              <span className={`turn-banner__dot turn-banner__dot--${over ? 'over' : snap.turn}`} />
              <span className="turn-banner__text">{statusText}</span>
              {outcome && <span className="turn-banner__result">{outcome.result}</span>}
            </div>

            <div className="move-list" ref={moveListRef}>
              {moveRows.length === 0 ? (
                <div className="move-list__empty">
                  <Icon name="List" size={20} />
                  <span>Ходы появятся здесь</span>
                </div>
              ) : (
                moveRows.map((row) => {
                  const lastIndex = snap.history.length - 1;
                  const whiteIndex = (row.n - 1) * 2;
                  const blackIndex = whiteIndex + 1;
                  return (
                    <div key={row.n} className="move-row">
                      <span className="move-row__num">{row.n}.</span>
                      <span className={`move-row__san ${whiteIndex === lastIndex ? 'is-last' : ''}`}>{row.white?.san}</span>
                      <span className={`move-row__san ${blackIndex === lastIndex ? 'is-last' : ''}`}>{row.black?.san ?? ''}</span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="eval-readout">
              <div>
                <span className="eval-readout__label">Оценка</span>
                <strong>{formatEval(evalCp)}</strong>
              </div>
              <div>
                <span className="eval-readout__label">Глубина</span>
                <strong>{engineInfo ? engineInfo.depth : '—'}</strong>
              </div>
              <div>
                <span className="eval-readout__label">Узлы</span>
                <strong>{engineInfo ? formatNumber(engineInfo.nodes) : '—'}</strong>
              </div>
            </div>
          </Card>

          <Card variant="filled" className="opponent-card">
            {config.mode === 'bot' ? (
              <>
                <div className="opponent-card__head">
                  <span className="player-avatar player-avatar--bot" style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}>
                    {profile.avatar}
                  </span>
                  <div>
                    <span className="section-kicker">Твой соперник</span>
                    <h3>{profile.name}</h3>
                    <p>{profile.title}</p>
                  </div>
                </div>
                <p className="opponent-card__quote">«{profile.description}»</p>
                <div className="opponent-card__chips">
                  <Chip icon="Bot">{level.name}</Chip>
                  <Chip icon="TrendingUp">{level.elo}</Chip>
                  <Chip icon="Clock">{TIME_CONTROLS.find((t) => t.id === config.timeId)?.label ?? 'Без часов'}</Chip>
                </div>
              </>
            ) : (
              <>
                <div className="opponent-card__head">
                  <span className="player-avatar player-avatar--human is-white">
                    <Icon name="Users" size={22} />
                  </span>
                  <div>
                    <span className="section-kicker">Режим</span>
                    <h3>На одном устройстве</h3>
                    <p>Играйте по очереди: белые и чёрные на одном экране.</p>
                  </div>
                </div>
                <p className="opponent-card__quote">
                  Отличный способ разобрать партию с другом или проверить новую идею без спешки.
                </p>
                <div className="opponent-card__chips">
                  <Chip icon="Users">2 игрока</Chip>
                  <Chip icon="Clock">{TIME_CONTROLS.find((t) => t.id === config.timeId)?.label ?? 'Без часов'}</Chip>
                </div>
              </>
            )}
          </Card>

          <Card variant="outlined" className="tips-card">
            <span className="tips-card__icon">
              <Icon name="Lightbulb" size={20} />
            </span>
            <div>
              <strong>Совет</strong>
              <p>
                {snap.history.length < 6
                  ? 'В дебюте развивайте лёгкие фигуры, боритесь за центр и не выводите ферзя слишком рано.'
                  : snap.status.check
                    ? 'В шахе сначала найдите все возможные ответы: уйти королём, закрыться или взять атакующую фигуру.'
                    : 'Перед каждым ходом спрашивайте: что хочет сделать соперник и какие у него угрозы?'}
              </p>
            </div>
          </Card>
        </aside>
      </div>

      {/* -------------------------- Promotion dialog ------------------------ */}
      <Dialog
        open={promotion !== null}
        onClose={() => setPromotion(null)}
        title="Превращение пешки"
        subtitle="Выберите фигуру, в которую превратится пешка"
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
                <Piece type={item.type} color={promotion?.color ?? 'w'} setId={settings.pieceSet} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </Dialog>

      {/* --------------------------- Game over dialog ----------------------- */}
      <Dialog
        open={gameOverOpen && outcome !== null}
        onClose={() => setGameOverOpen(false)}
        title={outcome?.title ?? 'Партия завершена'}
        subtitle={outcome?.subtitle}
        icon={outcome?.icon ?? 'Trophy'}
        size="md"
        footer={
          <>
            <Button variant="text" onClick={() => setGameOverOpen(false)}>
              Разобрать позицию
            </Button>
            <Button variant="tonal" icon="Settings" onClick={() => {
              setGameOverOpen(false);
              setSetupOpen(true);
            }}>
              Новая настройка
            </Button>
            <Button magnetic icon="RefreshCw" onClick={startGame}>
              Реванш
            </Button>
          </>
        }
      >
        <div className={`game-over game-over--${outcome?.tone ?? 'draw'}`}>
          <div className="game-over__score">{outcome?.result}</div>
          <div className="game-over__details">
            <div>
              <span>Ходов</span>
              <strong>{Math.ceil(snap.history.length / 2)}</strong>
            </div>
            <div>
              <span>Соперник</span>
              <strong>{config.mode === 'bot' ? profile.name : 'Локальная игра'}</strong>
            </div>
            <div>
              <span>Время</span>
              <strong>{TIME_CONTROLS.find((t) => t.id === config.timeId)?.label ?? 'Без часов'}</strong>
            </div>
          </div>
        </div>
      </Dialog>

      {/* ----------------------------- Setup dialog ------------------------- */}
      <Dialog
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Новая партия"
        subtitle="Выберите соперника, сторону и контроль времени"
        icon="Gamepad2"
        size="lg"
        footer={
          <>
            <Button variant="text" onClick={() => setSetupOpen(false)}>
              Отмена
            </Button>
            <Button magnetic icon="Play" onClick={startGame}>
              Начать партию
            </Button>
          </>
        }
      >
        <div className="setup-form">
          <div className="setup-group">
            <span className="setup-label">Режим</span>
            <Segmented
              ariaLabel="Режим игры"
              value={settings.playMode}
              onChange={(value) => updateSetting('playMode', value as GameMode)}
              options={[
                { value: 'bot', label: 'С ботом', icon: 'Bot' },
                { value: 'local', label: 'На одном устройстве', icon: 'Users' },
              ]}
            />
          </div>

          {settings.playMode === 'bot' && (
            <>
              <div className="setup-group">
                <span className="setup-label">Уровень соперника</span>
                <div className="setup-levels">
                  {BOT_LEVELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`setup-level ${settings.playLevel === item.id ? 'is-selected' : ''}`}
                      onClick={() => updateSetting('playLevel', item.id)}
                      aria-pressed={settings.playLevel === item.id}
                    >
                      <span className="setup-level__top">
                        <strong>{item.name}</strong>
                        <em>{item.elo}</em>
                      </span>
                      <span className="setup-level__desc">{item.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="setup-group">
                <span className="setup-label">Характер бота</span>
                <div className="setup-bots">
                  {BOT_PROFILES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`setup-bot ${settings.playProfile === item.id ? 'is-selected' : ''}`}
                      onClick={() => updateSetting('playProfile', item.id)}
                      aria-pressed={settings.playProfile === item.id}
                    >
                      <span className="setup-bot__avatar" style={{ background: `${item.color}26`, borderColor: `${item.color}66` }}>
                        {item.avatar}
                      </span>
                      <span className="setup-bot__text">
                        <strong>{item.name}</strong>
                        <em>{item.title}</em>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="setup-group">
                <span className="setup-label">Ваша сторона</span>
                <Segmented
                  ariaLabel="Ваша сторона"
                  value={settings.playSide}
                  onChange={(value) => updateSetting('playSide', value as 'w' | 'b' | 'random')}
                  options={[
                    { value: 'w', label: 'Белые' },
                    { value: 'random', label: 'Случайно', icon: 'Shuffle' },
                    { value: 'b', label: 'Чёрные' },
                  ]}
                />
              </div>
            </>
          )}

          <div className="setup-group">
            <span className="setup-label">Контроль времени</span>
            <div className="setup-time">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  className={`setup-time__item ${settings.playTime === tc.id ? 'is-selected' : ''}`}
                  onClick={() => updateSetting('playTime', tc.id)}
                  aria-pressed={settings.playTime === tc.id}
                >
                  <strong>{tc.label}</strong>
                  <span>{tc.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Dialog>

      {/* ----------------------------- Resign dialog ------------------------ */}
      <Dialog
        open={resignOpen}
        onClose={() => setResignOpen(false)}
        title={config.mode === 'bot' ? 'Сдаться?' : 'Завершить партию?'}
        subtitle={
          config.mode === 'bot'
            ? 'Партия будет засчитана как поражение.'
            : 'Партия завершится ничьей по договорённости.'
        }
        icon="Flag"
        size="sm"
        footer={
          <>
            <Button variant="text" onClick={() => setResignOpen(false)}>
              Продолжить игру
            </Button>
            <Button variant="danger" icon="Flag" onClick={confirmResign}>
              {config.mode === 'bot' ? 'Сдаться' : 'Завершить'}
            </Button>
          </>
        }
      >
        <p className="muted-text">
          {config.mode === 'bot'
            ? 'Если хотите попробовать другой план, просто отмените последние ходы.'
            : 'Партия не попадёт в статистику — это просто игра для удовольствия.'}
        </p>
      </Dialog>

      {/* Inline floating result chip when game-over dialog is dismissed */}
      {outcome && !gameOverOpen && (
        <div className="floating-result" role="status">
          <span className={`floating-result__icon is-${outcome.tone}`}>
            <Icon name={outcome.icon} size={20} />
          </span>
          <div>
            <strong>{outcome.title}</strong>
            <span>{outcome.subtitle} · {outcome.result}</span>
          </div>
          <Button size="sm" variant="tonal" icon="RefreshCw" onClick={startGame}>
            Реванш
          </Button>
        </div>
      )}
    </div>
  );
}
