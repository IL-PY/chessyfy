import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { Button, IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Card, Chip, DifficultyDots, ProgressRing, Segmented } from '../components/ui';
import { OPENINGS, getOpening, type Opening } from '../data/openings';
import { lineFens } from '../lib/chess-utils';
import { fireConfetti } from '../lib/confetti';
import type { SoundName } from '../lib/sound';
import { useProgress } from '../store/useProgress';
import { useSettings, useSfx } from '../store/useSettings';
import type { OpeningCategory } from '../types';

type LessonMode = 'learn' | 'train';
type FeedbackType = 'info' | 'success' | 'error' | 'warn';

const CATEGORY_LABEL: Record<OpeningCategory, string> = {
  open: 'Открытое начало',
  semi: 'Полузакрытое начало',
  closed: 'Закрытое начало',
  flank: 'Фланговое начало',
};

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = { 1: 'Новичок', 2: 'Любитель', 3: 'Эксперт' };

function soundForMove(move: Move): SoundName {
  if (move.san.includes('#') || move.san.includes('+')) return 'check';
  if (move.promotion) return 'promote';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

function movePrefix(stepIndex: number): string {
  const number = Math.floor(stepIndex / 2) + 1;
  return stepIndex % 2 === 0 ? `${number}.` : `${number}...`;
}

export function OpeningPage() {
  const { id } = useParams();
  const opening = getOpening(id);
  if (!opening) {
    return (
      <div className="empty-state">
        <Icon name="BookOpen" size={36} />
        <strong>Дебют не найден</strong>
        <p>Возможно, ссылка устарела. Выберите другой дебют в академии.</p>
        <Link to="/learn" className="btn btn--filled btn--md">
          <Icon name="ArrowLeft" size={18} />
          <span className="btn__label">К обучению</span>
        </Link>
      </div>
    );
  }
  return <OpeningLesson key={opening.id} opening={opening} />;
}

function OpeningLesson({ opening }: { opening: Opening }) {
  const navigate = useNavigate();
  const sfx = useSfx();
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const settings = useSettings();
  const completed = useProgress((s) => s.openings[opening.id]?.completed ?? false);
  const progressStep = useProgress((s) => s.openings[opening.id]?.step ?? 0);

  const steps = opening.steps;
  const line = useMemo(() => lineFens(undefined, steps.map((s) => s.san)), [steps]);
  const fens = line?.fens ?? ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'];
  const moves = line?.moves ?? [];

  // Training repeats only the moves of the side the course is for.
  const trainingSteps = useMemo(() => {
    let lastUser = -1;
    steps.forEach((_, index) => {
      const turn: Color = index % 2 === 0 ? 'w' : 'b';
      if (turn === opening.color) lastUser = index;
    });
    return steps.slice(0, Math.max(0, lastUser + 1));
  }, [steps, opening.color]);

  const [mode, setMode] = useState<LessonMode>('learn');
  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [orientation, setOrientation] = useState<Color>(opening.color);

  // Training state.
  const trainChessRef = useRef<Chess | null>(null);
  const [trainStep, setTrainStep] = useState(0);
  const [trainFen, setTrainFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const [trainLastMove, setTrainLastMove] = useState<{ from: string; to: string } | null>(null);
  const [trainDone, setTrainDone] = useState(false);
  const [trainSelected, setTrainSelected] = useState<Square | null>(null);
  const [trainLegalTargets, setTrainLegalTargets] = useState<Square[]>([]);
  const [trainHint, setTrainHint] = useState<{ from: string; to: string } | null>(null);
  const [trainShake, setTrainShake] = useState(false);
  const [trainFeedback, setTrainFeedback] = useState<{ type: FeedbackType; text: string }>({
    type: 'info',
    text: 'Сыграйте ход белых — как в изученном дебюте.',
  });
  const trainShakeTimer = useRef<number | null>(null);

  /* --------------------------- Learn-mode effects ------------------------- */
  useEffect(() => {
    if (mode !== 'learn' || !autoPlay) return;
    const timer = window.setInterval(() => {
      setStep((prev) => Math.min(steps.length, prev + 1));
    }, 1700);
    return () => window.clearInterval(timer);
  }, [mode, autoPlay, steps.length]);

  useEffect(() => {
    if (autoPlay && step >= steps.length) setAutoPlay(false);
  }, [autoPlay, step, steps.length]);

  useEffect(() => {
    if (mode !== 'learn' || step === 0) return;
    const move = moves[step - 1];
    if (move) sfxRef.current(soundForMove(move));
  }, [step, mode, moves]);

  useEffect(() => {
    if (mode === 'learn' && step > 0) {
      useProgress.getState().setOpeningStep(opening.id, step);
    }
  }, [step, mode, opening.id]);

  useEffect(() => {
    return () => {
      if (trainShakeTimer.current) window.clearTimeout(trainShakeTimer.current);
    };
  }, []);

  /* --------------------------- Training effects --------------------------- */
  function resetTraining(): void {
    const chess = new Chess();
    trainChessRef.current = chess;
    setTrainStep(0);
    setTrainFen(chess.fen());
    setTrainLastMove(null);
    setTrainDone(false);
    setTrainSelected(null);
    setTrainLegalTargets([]);
    setTrainHint(null);
    setTrainShake(false);
    setTrainFeedback({
      type: 'info',
      text:
        opening.color === 'w'
          ? 'Сыграйте ход белых — как в изученном дебюте.'
          : 'Соперник начинает за белых. Приготовьтесь повторить ходы чёрных.',
    });
  }

  // Auto-play opponent moves during training.
  useEffect(() => {
    if (mode !== 'train' || trainDone) return;
    if (trainStep >= trainingSteps.length) return;
    const turn: Color = trainStep % 2 === 0 ? 'w' : 'b';
    if (turn === opening.color) return;
    const timer = window.setTimeout(() => {
      const chess = trainChessRef.current;
      if (!chess) return;
      try {
        const move = chess.move(trainingSteps[trainStep].san);
        setTrainFen(chess.fen());
        setTrainLastMove({ from: move.from, to: move.to });
        const next = trainStep + 1;
        setTrainStep(next);
        sfxRef.current(soundForMove(move));
        setTrainFeedback({ type: 'info', text: `Соперник сыграл ${move.san}. Ваш ход!` });
      } catch {
        // The content is validated, so this should never happen.
      }
    }, 640);
    return () => window.clearTimeout(timer);
  }, [mode, trainDone, trainStep, trainingSteps, opening.color]);

  const trainTurn: Color | null = trainStep < trainingSteps.length ? (trainStep % 2 === 0 ? 'w' : 'b') : null;
  const trainUserTurn = mode === 'train' && !trainDone && trainTurn === opening.color;

  function triggerTrainWrong(): void {
    sfxRef.current('error');
    setTrainShake(true);
    if (trainShakeTimer.current) window.clearTimeout(trainShakeTimer.current);
    trainShakeTimer.current = window.setTimeout(() => setTrainShake(false), 460);
    setTrainSelected(null);
    setTrainLegalTargets([]);
    const stepData = trainingSteps[trainStep];
    setTrainFeedback({
      type: 'error',
      text: stepData ? `Не тот ход. ${stepData.comment}` : 'Не тот ход. Попробуйте ещё раз.',
    });
  }

  function finishTraining(): void {
    setTrainDone(true);
    setTrainSelected(null);
    setTrainLegalTargets([]);
    setTrainHint(null);
    setTrainFeedback({ type: 'success', text: 'Дебют пройден! Вы повторили линию за свою сторону.' });
    useProgress.getState().completeOpening(opening.id);
    sfxRef.current('success');
    if (settings.confetti && !settings.reduceMotion) {
      window.setTimeout(() => fireConfetti({ originY: 0.4 }), 200);
    }
  }

  function applyTrainMove(from: Square, to: Square, promo?: 'q' | 'r' | 'b' | 'n'): void {
    const chess = trainChessRef.current;
    if (!chess || !trainUserTurn) return;
    const stepData = trainingSteps[trainStep];
    if (!stepData) return;
    let expected: Move;
    try {
      expected = new Chess(chess.fen()).move(stepData.san);
    } catch {
      return;
    }
    if (expected.promotion && !promo && from === expected.from && to === expected.to) {
      promo = expected.promotion as 'q' | 'r' | 'b' | 'n';
    }
    const matches = from === expected.from && to === expected.to && (promo ?? '') === (expected.promotion ?? '');
    if (!matches) {
      triggerTrainWrong();
      return;
    }
    const move = chess.move({ from, to, promotion: expected.promotion });
    const next = trainStep + 1;
    setTrainFen(chess.fen());
    setTrainLastMove({ from: move.from, to: move.to });
    setTrainStep(next);
    setTrainSelected(null);
    setTrainLegalTargets([]);
    setTrainHint(null);
    sfxRef.current(soundForMove(move));
    if (next >= trainingSteps.length) {
      finishTraining();
    } else {
      setTrainFeedback({ type: 'info', text: 'Верно! Соперник отвечает…' });
    }
  }

  function handleTrainSquareClick(square: Square): void {
    if (!trainUserTurn) return;
    const chess = trainChessRef.current;
    if (!chess) return;
    const piece = chess.get(square);
    if (trainSelected) {
      if (square === trainSelected) {
        setTrainSelected(null);
        setTrainLegalTargets([]);
        return;
      }
      if (trainLegalTargets.includes(square)) {
        applyTrainMove(trainSelected, square);
        return;
      }
    }
    if (piece && piece.color === opening.color) {
      setTrainSelected(square);
      setTrainLegalTargets(Array.from(new Set(chess.moves({ square, verbose: true }).map((m) => m.to))));
      setTrainHint(null);
      sfxRef.current('select');
    } else if (trainSelected) {
      setTrainSelected(null);
      setTrainLegalTargets([]);
    }
  }

  function handleTrainDrop(from: Square, to: Square): void {
    if (!trainUserTurn) return;
    applyTrainMove(from, to);
  }

  function handleTrainHint(): void {
    const chess = trainChessRef.current;
    if (!chess || !trainUserTurn) return;
    const stepData = trainingSteps[trainStep];
    if (!stepData) return;
    try {
      const expected = new Chess(chess.fen()).move(stepData.san);
      setTrainHint({ from: expected.from, to: expected.to });
      setTrainFeedback({ type: 'warn', text: `Подсказка: ${expected.san}. ${stepData.comment}` });
      sfxRef.current('hint');
    } catch {
      // ignore
    }
  }

  function handleModeChange(next: LessonMode): void {
    setAutoPlay(false);
    setMode(next);
    if (next === 'train') resetTraining();
  }

  function goToStep(next: number): void {
    setAutoPlay(false);
    setStep(Math.max(0, Math.min(steps.length, next)));
  }

  /* --------------------------------- Derived ------------------------------ */
  const currentStep = step > 0 ? steps[step - 1] : null;
  const currentMove = step > 0 ? moves[step - 1] : null;
  const learnLastMove = currentMove ? { from: currentMove.from, to: currentMove.to } : null;
  const learnArrows = learnLastMove ? [{ from: learnLastMove.from, to: learnLastMove.to, color: opening.accent }] : [];
  const progressPct = completed ? 1 : Math.min(1, progressStep / Math.max(1, steps.length - 1));
  const openingIndex = OPENINGS.findIndex((o) => o.id === opening.id);
  const nextOpening = OPENINGS[(openingIndex + 1) % OPENINGS.length];
  const trainPct = trainingSteps.length > 0 ? Math.min(1, trainStep / trainingSteps.length) : 0;
  const trainTurnLabel = trainDone
    ? 'Тренировка завершена'
    : trainTurn === opening.color
      ? 'Ваш ход'
      : 'Соперник отвечает…';

  const moveRows = useMemo(() => {
    const rows: { n: number; white?: { stepIndex: number; step: Opening['steps'][number] }; black?: { stepIndex: number; step: Opening['steps'][number] } }[] = [];
    for (let i = 0; i < steps.length; i += 2) {
      rows.push({
        n: i / 2 + 1,
        white: { stepIndex: i, step: steps[i] },
        black: i + 1 < steps.length ? { stepIndex: i + 1, step: steps[i + 1] } : undefined,
      });
    }
    return rows;
  }, [steps]);

  return (
    <div className="lesson-page">
      <Link to="/learn" className="back-link">
        <Icon name="ArrowLeft" size={17} /> К обучению
      </Link>

      <div className="lesson-header">
        <span className="lesson-header__icon" style={{ background: `${opening.accent}24`, color: opening.accent }}>
          <Icon name={opening.icon} size={32} />
        </span>
        <div className="lesson-header__text">
          <div className="lesson-header__chips">
            <Chip tone="accent">{opening.eco}</Chip>
            <Chip>{CATEGORY_LABEL[opening.category]}</Chip>
            <Chip>{opening.color === 'w' ? 'За белых' : 'За чёрных'}</Chip>
            <DifficultyDots level={opening.difficulty} label={DIFFICULTY_LABEL[opening.difficulty]} />
            {completed && (
              <Chip icon="CheckCircle2" tone="success" selected>
                Пройдено
              </Chip>
            )}
          </div>
          <h2 className="lesson-header__title">{opening.name}</h2>
          <p className="lesson-header__subtitle">{opening.subtitle}</p>
        </div>
        <div className="lesson-header__progress">
          <ProgressRing value={progressPct} size={60} label={`${Math.round(progressPct * 100)}%`} color={opening.accent} />
        </div>
      </div>
      <p className="lesson-desc">{opening.description}</p>

      <div className="lesson-layout">
        <section className="lesson-board-col">
          <div className="lesson-board-top">
            {mode === 'learn' ? (
              <>
                <span className="lesson-board-top__label">
                  {step === 0 ? 'Начальная позиция' : `${movePrefix(step - 1)} ${currentStep?.san}`}
                </span>
                <span className="lesson-board-top__count">
                  Ход {step} из {steps.length}
                </span>
              </>
            ) : (
              <>
                <span className="lesson-board-top__label">{trainTurnLabel}</span>
                <span className="lesson-board-top__count">
                  {Math.min(trainStep, trainingSteps.length)} / {trainingSteps.length} ходов
                </span>
              </>
            )}
          </div>

          {mode === 'learn' ? (
            <>
              <Board
                fen={fens[step] ?? fens[0]}
                orientation={orientation}
                lastMove={learnLastMove}
                arrows={learnArrows}
                interactive={false}
                resetKey={`opening-${opening.id}-learn`}
                size="fluid"
                ariaLabel={`Дебют ${opening.name}: ход ${step}`}
              />
              <div className="lesson-controls">
                <IconButton
                  icon="ChevronLeft"
                  label="Предыдущий ход"
                  variant="tonal"
                  onClick={() => goToStep(step - 1)}
                  disabled={step === 0}
                />
                <Button
                  variant="filled"
                  icon={autoPlay ? 'Pause' : 'Play'}
                  onClick={() => {
                    if (autoPlay) {
                      setAutoPlay(false);
                    } else {
                      if (step >= steps.length) setStep(0);
                      setAutoPlay(true);
                    }
                  }}
                >
                  {autoPlay ? 'Пауза' : 'Автопоказ'}
                </Button>
                <IconButton
                  icon="ChevronRight"
                  label="Следующий ход"
                  variant="tonal"
                  onClick={() => goToStep(step + 1)}
                  disabled={step >= steps.length}
                />
                <span className="lesson-controls__spacer" />
                <IconButton icon="RotateCcw" label="В начало" onClick={() => goToStep(0)} disabled={step === 0} />
                <IconButton
                  icon="FlipVertical2"
                  label="Перевернуть доску"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                />
              </div>
              <div className="lesson-progress-bar">
                <div className="progress-bar">
                  <span style={{ width: `${(step / steps.length) * 100}%`, background: opening.accent }} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className={`puzzle-feedback puzzle-feedback--${trainFeedback.type}`} role="status" aria-live="polite">
                <Icon
                  name={
                    trainFeedback.type === 'success'
                      ? 'CheckCircle2'
                      : trainFeedback.type === 'error'
                        ? 'XCircle'
                        : trainFeedback.type === 'warn'
                          ? 'Lightbulb'
                          : 'Info'
                  }
                  size={20}
                />
                <span>{trainFeedback.text}</span>
              </div>
              <Board
                fen={trainFen}
                orientation={orientation}
                lastMove={trainLastMove}
                selected={trainSelected}
                legalTargets={trainLegalTargets}
                onSquareClick={handleTrainSquareClick}
                onDrop={handleTrainDrop}
                movableColor={trainUserTurn ? opening.color : null}
                interactive={trainUserTurn}
                hint={trainHint}
                resetKey={`opening-${opening.id}-train`}
                size="fluid"
                shake={trainShake}
                ariaLabel={`Тренировка дебюта ${opening.name}`}
              />
              <div className="lesson-controls">
                <Button variant="tonal" icon="Lightbulb" onClick={handleTrainHint} disabled={!trainUserTurn}>
                  Подсказка
                </Button>
                <Button variant="outlined" icon="RotateCcw" onClick={resetTraining}>
                  Заново
                </Button>
                <span className="lesson-controls__spacer" />
                <IconButton
                  icon="FlipVertical2"
                  label="Перевернуть доску"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                />
              </div>
              <div className="lesson-progress-bar">
                <div className="progress-bar">
                  <span style={{ width: `${trainPct * 100}%`, background: opening.accent }} />
                </div>
              </div>
            </>
          )}
        </section>

        <aside className="lesson-side">
          <Card variant="filled" className="lesson-mode-card">
            <Segmented<LessonMode>
              ariaLabel="Режим урока"
              value={mode}
              onChange={handleModeChange}
              options={[
                { value: 'learn', label: 'Изучение', icon: 'BookOpen' },
                { value: 'train', label: 'Тренировка', icon: 'Brain' },
              ]}
            />

            {mode === 'learn' ? (
              <div className="lesson-comment">
                <span className="lesson-comment__move">
                  {step === 0 ? (
                    <>
                      <Icon name="Flag" size={17} /> Стартовая позиция
                    </>
                  ) : (
                    <>
                      {movePrefix(step - 1)} <strong>{currentStep?.san}</strong>
                    </>
                  )}
                </span>
                <p>
                  {step === 0
                    ? 'Нажмите «Автопоказ» или листайте ходы стрелками — доска покажет каждый ход, а здесь появится объяснение.'
                    : currentStep?.comment}
                </p>
              </div>
            ) : (
              <div className="train-panel">
                {trainDone ? (
                  <div className="train-done">
                    <span className="train-done__icon">
                      <Icon name="Trophy" size={28} />
                    </span>
                    <h3>Дебют пройден!</h3>
                    <p>Вы повторили линию за {opening.color === 'w' ? 'белых' : 'чёрных'}. Закрепите идею в игре с ботом.</p>
                    <div className="train-done__actions">
                      <Button variant="tonal" icon="RotateCcw" onClick={resetTraining}>
                        Пройти ещё раз
                      </Button>
                      <Button
                        variant="filled"
                        icon="ArrowRight"
                        onClick={() => navigate(`/learn/openings/${nextOpening.id}`)}
                      >
                        Следующий дебют
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="train-progress">
                      <ProgressRing value={trainPct} size={54} label={`${Math.round(trainPct * 100)}%`} color={opening.accent} />
                      <div>
                        <strong>{trainTurnLabel}</strong>
                        <span>
                          {opening.color === 'w' ? 'Ходы белых' : 'Ходы чёрных'}: {Math.min(trainStep, trainingSteps.length)} из{' '}
                          {trainingSteps.length}
                        </span>
                      </div>
                    </div>
                    <p className="muted-text">
                      Разыграйте дебют по памяти за {opening.color === 'w' ? 'белых' : 'чёрных'}. Соперник отвечает
                      автоматически. Ошибка не завершает тренировку — можно попробовать снова или взять подсказку.
                    </p>
                  </>
                )}
              </div>
            )}
          </Card>

          {mode === 'learn' && (
            <Card variant="filled" className="lesson-moves-card">
              <div className="card-heading">
                <div>
                  <span className="section-kicker">Ход за ходом</span>
                  <h3 className="section-title section-title--sm">Партия дебюта</h3>
                </div>
                <Icon name="List" size={20} />
              </div>
              <div className="lesson-moves">
                {moveRows.map((row) => (
                  <div key={row.n} className="lesson-moves__row">
                    <span className="lesson-moves__num">{row.n}.</span>
                    {row.white && (
                      <button
                        type="button"
                        className={`lesson-moves__san ${step === row.white.stepIndex + 1 ? 'is-current' : ''}`}
                        onClick={() => goToStep(row.white!.stepIndex + 1)}
                      >
                        {row.white.step.san}
                      </button>
                    )}
                    {row.black ? (
                      <button
                        type="button"
                        className={`lesson-moves__san ${step === row.black.stepIndex + 1 ? 'is-current' : ''}`}
                        onClick={() => goToStep(row.black!.stepIndex + 1)}
                      >
                        {row.black.step.san}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card variant="outlined" className="lesson-ideas-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Запомни главное</span>
                <h3 className="section-title section-title--sm">Ключевые идеи</h3>
              </div>
              <Icon name="Lightbulb" size={20} />
            </div>
            <ul className="ideas-list">
              {opening.ideas.map((idea) => (
                <li key={idea}>
                  <span className="ideas-list__check">
                    <Icon name="Check" size={14} strokeWidth={3} />
                  </span>
                  <span>{idea}</span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
