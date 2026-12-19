import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Board } from '../components/Board';
import { Button, IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Piece } from '../components/Piece';
import { Card, Chip, DifficultyDots, Dialog, Segmented } from '../components/ui';
import { TACTICS, getTactic, type TacticLesson } from '../data/tactics';
import { fireConfetti } from '../lib/confetti';
import type { SoundName } from '../lib/sound';
import { useProgress } from '../store/useProgress';
import { useSettings, useSfx } from '../store/useSettings';

type TacticTab = 'theory' | 'practice';
type FeedbackType = 'info' | 'success' | 'error' | 'warn';

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = { 1: 'Новичок', 2: 'Любитель', 3: 'Эксперт' };

const FEEDBACK_ICON: Record<FeedbackType, string> = {
  info: 'Info',
  success: 'CheckCircle2',
  error: 'XCircle',
  warn: 'Lightbulb',
};

function soundForMove(move: Move): SoundName {
  if (move.san.includes('#') || move.san.includes('+')) return 'check';
  if (move.promotion) return 'promote';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

function remainingSan(fen: string, sans: string[], fromIndex: number): string[] {
  const out: string[] = [];
  try {
    const chess = new Chess(fen);
    for (let i = fromIndex; i < sans.length; i += 1) {
      const move = chess.move(sans[i]);
      out.push(move.san);
    }
  } catch {
    // ignore broken line
  }
  return out;
}

export function TacticPage() {
  const { id } = useParams();
  const tactic = getTactic(id);
  if (!tactic) {
    return (
      <div className="empty-state">
        <Icon name="Target" size={36} />
        <strong>Урок не найден</strong>
        <p>Возможно, ссылка устарела. Выберите другой тактический приём в академии.</p>
        <Link to="/learn" className="btn btn--filled btn--md">
          <Icon name="ArrowLeft" size={18} />
          <span className="btn__label">К обучению</span>
        </Link>
      </div>
    );
  }
  return <TacticView key={tactic.id} tactic={tactic} />;
}

function TacticView({ tactic }: { tactic: TacticLesson }) {
  const navigate = useNavigate();
  const sfx = useSfx();
  const sfxRef = useRef(sfx);
  sfxRef.current = sfx;
  const settings = useSettings();
  const completed = useProgress((s) => s.tactics[tactic.id]?.completed ?? false);

  const moves = tactic.quiz.moves;
  const userColor: Color = useMemo(() => {
    try {
      return new Chess(tactic.quiz.fen).turn();
    } catch {
      return 'w';
    }
  }, [tactic.quiz.fen]);

  const [tab, setTab] = useState<TacticTab>('theory');
  const [orientation, setOrientation] = useState<Color>(userColor);

  // Practice state.
  const chessRef = useRef<Chess | null>(null);
  const [fen, setFen] = useState(tactic.quiz.fen);
  const [step, setStep] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [shake, setShake] = useState(false);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ type: FeedbackType; text: string }>({
    type: 'info',
    text: `Найдите лучший ход за ${userColor === 'w' ? 'белых' : 'чёрных'}.`,
  });
  const [solutionLine, setSolutionLine] = useState<string[]>([]);
  const shakeTimer = useRef<number | null>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const solvedRef = useRef(solved);
  solvedRef.current = solved;
  const revealedRef = useRef(revealed);
  revealedRef.current = revealed;

  const tabRef = useRef(tab);
  tabRef.current = tab;

  const canInteract = tab === 'practice' && !solved && !revealed && step < moves.length && step % 2 === 0;

  useEffect(() => {
    if (!chessRef.current) {
      try {
        chessRef.current = new Chess(tactic.quiz.fen);
      } catch {
        chessRef.current = new Chess();
      }
    }
    return () => {
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
    };
  }, [tactic.quiz.fen]);

  function resetPractice(): void {
    const chess = new Chess(tactic.quiz.fen);
    chessRef.current = chess;
    setFen(chess.fen());
    setStep(0);
    setLastMove(null);
    setSelected(null);
    setLegalTargets([]);
    setHint(null);
    setPendingPromotion(null);
    setShake(false);
    setSolved(false);
    setRevealed(false);
    setAttempts(0);
    setSolutionLine([]);
    setFeedback({
      type: 'info',
      text: `Найдите лучший ход за ${userColor === 'w' ? 'белых' : 'чёрных'}.`,
    });
  }

  function triggerShake(): void {
    setShake(true);
    if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(false), 460);
  }

  // Scripted opponent replies.
  useEffect(() => {
    if (tab !== 'practice' || solved || revealed) return;
    if (step >= moves.length || step % 2 === 0) return;
    const timer = window.setTimeout(() => {
      const chess = chessRef.current;
      if (!chess) return;
      try {
        const move = chess.move(moves[step]);
        setFen(chess.fen());
        setLastMove({ from: move.from, to: move.to });
        const next = step + 1;
        setStep(next);
        stepRef.current = next;
        sfxRef.current(soundForMove(move));
        setFeedback({ type: 'info', text: `Соперник ответил ${move.san}. Ваш ход!` });
      } catch {
        setFeedback({ type: 'error', text: 'Не удалось продолжить линию. Нажмите «Заново».' });
      }
    }, 640);
    return () => window.clearTimeout(timer);
  }, [tab, solved, revealed, step, moves]);

  function handleWrong(): void {
    sfxRef.current('error');
    triggerShake();
    setAttempts((n) => n + 1);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setFeedback({
      type: 'error',
      text: 'Неверный ход. Вспомните идею приёма и попробуйте снова — или возьмите подсказку.',
    });
  }

  function applyMove(from: Square, to: Square, promo?: 'q' | 'r' | 'b' | 'n'): void {
    const chess = chessRef.current;
    if (!chess || tabRef.current !== 'practice' || solvedRef.current || revealedRef.current) return;
    const index = stepRef.current;
    if (index >= moves.length || index % 2 !== 0) return;
    let expected: Move;
    try {
      expected = new Chess(chess.fen()).move(moves[index]);
    } catch {
      return;
    }
    if (expected.promotion && !promo && from === expected.from && to === expected.to) {
      setPendingPromotion({ from, to });
      setSelected(null);
      setLegalTargets([]);
      return;
    }
    const matches = from === expected.from && to === expected.to && (promo ?? '') === (expected.promotion ?? '');
    if (!matches) {
      handleWrong();
      return;
    }
    const move = chess.move({ from, to, promotion: expected.promotion });
    const next = index + 1;
    setFen(chess.fen());
    setLastMove({ from: move.from, to: move.to });
    setStep(next);
    stepRef.current = next;
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setHint(null);
    sfxRef.current(soundForMove(move));

    if (next >= moves.length) {
      setSolved(true);
      solvedRef.current = true;
      setFeedback({ type: 'success', text: `Приём разгадан! ${tactic.quiz.explanation}` });
      useProgress.getState().completeTactic(tactic.id);
      sfxRef.current('success');
      if (settings.confetti && !settings.reduceMotion) {
        window.setTimeout(() => fireConfetti({ originY: 0.4 }), 200);
      }
    } else {
      setFeedback({ type: 'info', text: 'Верно! Соперник отвечает…' });
    }
  }

  function handleSquareClick(square: Square): void {
    if (!canInteract) return;
    const chess = chessRef.current;
    if (!chess) return;
    const piece = chess.get(square);
    if (selected) {
      if (square === selected) {
        setSelected(null);
        setLegalTargets([]);
        return;
      }
      if (legalTargets.includes(square)) {
        applyMove(selected, square);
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
    applyMove(from, to);
  }

  function handleHint(): void {
    const chess = chessRef.current;
    if (!chess || !canInteract) return;
    const index = stepRef.current;
    try {
      const expected = new Chess(chess.fen()).move(moves[index]);
      setHint({ from: expected.from, to: expected.to });
      setFeedback({ type: 'warn', text: `Подсказка: ${tactic.quiz.hint}` });
      sfxRef.current('hint');
    } catch {
      // ignore
    }
  }

  function handleShowSolution(): void {
    const chess = chessRef.current;
    if (!chess || !canInteract) return;
    const index = stepRef.current;
    const line = remainingSan(chess.fen(), moves, index);
    let expected: Move | null = null;
    try {
      expected = new Chess(chess.fen()).move(moves[index]);
    } catch {
      expected = null;
    }
    setRevealed(true);
    revealedRef.current = true;
    setSolutionLine(line);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    if (expected) setHint({ from: expected.from, to: expected.to });
    setFeedback({ type: 'warn', text: line.length > 0 ? `Решение: ${line.join(' ')}` : 'Решение показано на доске.' });
    sfxRef.current('error');
  }

  function handlePromotionPick(type: 'q' | 'r' | 'b' | 'n'): void {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    applyMove(from, to, type);
  }

  function switchTab(next: TacticTab): void {
    setTab(next);
  }

  const tacticIndex = TACTICS.findIndex((t) => t.id === tactic.id);
  const nextTactic = TACTICS[(tacticIndex + 1) % TACTICS.length];
  const boardTopLabel =
    tab === 'theory' ? 'Пример' : solved ? 'Приём разгадан' : revealed ? 'Решение показано' : 'Практика';

  return (
    <div className="lesson-page tactic-page">
      <Link to="/learn" className="back-link">
        <Icon name="ArrowLeft" size={17} /> К обучению
      </Link>

      <div className="lesson-header">
        <span className="lesson-header__icon" style={{ background: `${tactic.accent}24`, color: tactic.accent }}>
          <Icon name={tactic.icon} size={32} />
        </span>
        <div className="lesson-header__text">
          <div className="lesson-header__chips">
            <Chip tone="accent">{tactic.group}</Chip>
            <DifficultyDots level={tactic.difficulty} label={DIFFICULTY_LABEL[tactic.difficulty]} />
            {completed && (
              <Chip icon="CheckCircle2" tone="success" selected>
                Пройдено
              </Chip>
            )}
          </div>
          <h2 className="lesson-header__title">{tactic.title}</h2>
          <p className="lesson-header__subtitle">{tactic.subtitle}</p>
        </div>
        <div className="lesson-header__progress">
          <Segmented<TacticTab>
            ariaLabel="Раздел урока"
            value={tab}
            onChange={switchTab}
            options={[
              { value: 'theory', label: 'Теория', icon: 'BookOpen' },
              { value: 'practice', label: 'Практика', icon: 'Target' },
            ]}
          />
        </div>
      </div>

      <div className="lesson-layout">
        <section className="lesson-board-col">
          <div className="lesson-board-top">
            <span className="lesson-board-top__label">{boardTopLabel}</span>
            <span className="lesson-board-top__count">
              {tab === 'theory' ? 'Разбор позиции' : `${Math.min(step, moves.length)} / ${moves.length} ходов`}
            </span>
          </div>

          {tab === 'theory' ? (
            <>
              <Board
                fen={tactic.example.fen}
                orientation={userColor}
                arrows={tactic.example.arrows}
                interactive={false}
                resetKey={`tactic-${tactic.id}-example`}
                size="fluid"
                ariaLabel={`Пример приёма ${tactic.title}`}
              />
              <Card variant="tonal" className="lesson-caption">
                <span className="lesson-caption__icon">
                  <Icon name="Lightbulb" size={20} />
                </span>
                <p>{tactic.example.caption}</p>
              </Card>
              <div className="lesson-controls">
                <Button magnetic icon="Target" onClick={() => switchTab('practice')}>
                  Перейти к практике
                </Button>
                <span className="lesson-controls__spacer" />
                <IconButton
                  icon="FlipVertical2"
                  label="Перевернуть доску"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                />
              </div>
            </>
          ) : (
            <>
              <div className={`puzzle-feedback puzzle-feedback--${feedback.type}`} role="status" aria-live="polite">
                <Icon name={FEEDBACK_ICON[feedback.type]} size={20} />
                <span>{feedback.text}</span>
              </div>
              <Board
                fen={fen}
                orientation={orientation}
                lastMove={lastMove}
                selected={selected}
                legalTargets={legalTargets}
                onSquareClick={handleSquareClick}
                onDrop={handleDrop}
                movableColor={canInteract ? userColor : null}
                interactive={canInteract}
                hint={hint}
                resetKey={`tactic-${tactic.id}-practice`}
                size="fluid"
                shake={shake}
                ariaLabel={`Практика: ${tactic.title}`}
              />
              <div className="lesson-controls">
                <Button variant="tonal" icon="Lightbulb" onClick={handleHint} disabled={!canInteract}>
                  Подсказка
                </Button>
                <Button variant="outlined" icon="Eye" onClick={handleShowSolution} disabled={!canInteract}>
                  Показать решение
                </Button>
                <Button variant="text" icon="RotateCcw" onClick={resetPractice}>
                  Заново
                </Button>
                <span className="lesson-controls__spacer" />
                <IconButton
                  icon="FlipVertical2"
                  label="Перевернуть доску"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                />
              </div>
            </>
          )}
        </section>

        <aside className="lesson-side">
          {tab === 'theory' ? (
            <>
              <Card variant="filled" className="tactic-theory-card">
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Теория</span>
                    <h3 className="section-title section-title--sm">Идея приёма</h3>
                  </div>
                  <Icon name={tactic.icon} size={22} />
                </div>
                {tactic.theory.map((paragraph) => (
                  <p key={paragraph} className="theory-paragraph">
                    {paragraph}
                  </p>
                ))}
              </Card>
              <Card variant="outlined" className="lesson-ideas-card">
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Алгоритм поиска</span>
                    <h3 className="section-title section-title--sm">Как искать</h3>
                  </div>
                  <Icon name="List" size={20} />
                </div>
                <ul className="ideas-list">
                  {tactic.checklist.map((item) => (
                    <li key={item}>
                      <span className="ideas-list__check">
                        <Icon name="Check" size={14} strokeWidth={3} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card variant="tonal" className="tactic-cta-card">
                <span className="tactic-cta-card__icon">
                  <Icon name="Target" size={24} />
                </span>
                <div>
                  <strong>Проверьте себя</strong>
                  <p>Найдите комбинацию на доске. Подсказки и решение доступны, но попробуйте сначала сами.</p>
                </div>
                <Button magnetic icon="Play" onClick={() => switchTab('practice')}>
                  Начать практику
                </Button>
              </Card>
            </>
          ) : (
            <>
              <Card variant="filled" className={`tactic-practice-card ${solved ? 'is-solved' : ''}`}>
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Практика</span>
                    <h3 className="section-title section-title--sm">
                      {solved ? 'Приём разгадан!' : revealed ? 'Разбор решения' : 'Ваш ход'}
                    </h3>
                  </div>
                  <span className={`practice-status ${solved ? 'is-solved' : revealed ? 'is-revealed' : ''}`}>
                    <Icon name={solved ? 'CheckCircle2' : revealed ? 'Eye' : 'Target'} size={18} />
                  </span>
                </div>

                {solved || revealed ? (
                  <>
                    <div className={`practice-result ${solved ? 'is-solved' : 'is-revealed'}`}>
                      <strong>{solved ? 'Отлично!' : 'Решение'}</strong>
                      <p>{tactic.quiz.explanation}</p>
                      {solutionLine.length > 0 && (
                        <div className="solution-line">
                          <span>Линия решения</span>
                          <strong>{solutionLine.join(' ')}</strong>
                        </div>
                      )}
                    </div>
                    <div className="practice-actions">
                      <Button variant="tonal" icon="RotateCcw" onClick={resetPractice}>
                        Пройти ещё раз
                      </Button>
                      <Button
                        variant="filled"
                        icon="ArrowRight"
                        onClick={() => {
                          resetPractice();
                          navigate(`/learn/tactics/${nextTactic.id}`);
                        }}
                      >
                        Следующий приём
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="muted-text">
                      Ход {userColor === 'w' ? 'белых' : 'чёрных'}. Найдите сильнейшее продолжение — соперник ответит
                      автоматически. {attempts > 0 ? `Неудачных попыток: ${attempts}.` : 'Удачи!'}
                    </p>
                    <div className="practice-actions">
                      <Button variant="tonal" icon="Lightbulb" onClick={handleHint} disabled={!canInteract}>
                        Подсказка
                      </Button>
                      <Button variant="outlined" icon="Eye" onClick={handleShowSolution} disabled={!canInteract}>
                        Показать решение
                      </Button>
                    </div>
                  </>
                )}
              </Card>

              <Card variant="outlined" className="lesson-ideas-card">
                <div className="card-heading">
                  <div>
                    <span className="section-kicker">Алгоритм поиска</span>
                    <h3 className="section-title section-title--sm">Как искать</h3>
                  </div>
                  <Icon name="List" size={20} />
                </div>
                <ul className="ideas-list">
                  {tactic.checklist.map((item) => (
                    <li key={item}>
                      <span className="ideas-list__check">
                        <Icon name="Check" size={14} strokeWidth={3} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card variant="filled" className="tactic-theory-short">
                <span className="section-kicker">Коротко об идее</span>
                <p>{tactic.theory[0]}</p>
                <Button variant="text" icon="BookOpen" onClick={() => switchTab('theory')}>
                  Читать теорию целиком
                </Button>
              </Card>
            </>
          )}
        </aside>
      </div>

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
    </div>
  );
}
