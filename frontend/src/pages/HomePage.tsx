import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Card, Chip, ProgressRing } from '../components/ui';
import { BOT_LEVELS, BOT_PROFILES } from '../data/bots';
import { BOARD_THEMES } from '../data/boardThemes';
import { OPENINGS, getOpening } from '../data/openings';
import { PIECE_SETS } from '../data/pieceSets';
import { THEME_LABELS, themeLabel } from '../data/puzzleThemes';
import { TACTICS, getTactic } from '../data/tactics';
import { fetchDailyPuzzle } from '../lib/api';
import { formatDateRu, formatNumber, pluralRu } from '../lib/chess-utils';
import { useSfx } from '../store/useSettings';
import { localDateKey, useProgress } from '../store/useProgress';
import { useSettings } from '../store/useSettings';
import type { Puzzle } from '../types';
import { Piece } from '../components/Piece';

const HERO_FEN = '5r1k/6pp/7N/8/8/1Q6/5PPP/6K1 w - - 0 1';

export function HomePage() {
  const navigate = useNavigate();
  const sfx = useSfx();
  const progress = useProgress();
  const pieceSet = useSettings((s) => s.pieceSet);
  const [daily, setDaily] = useState<Puzzle | null>(null);
  const [dailyLoading, setDailyLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchDailyPuzzle()
      .then((data) => {
        if (alive) setDaily(data.puzzle);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setDailyLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const todayKey = localDateKey();
  const dailySolved = progress.dailySolved[todayKey] === true;

  const continueOpening = useMemo(() => {
    return getOpening(progress.lastOpeningId ?? undefined) ?? OPENINGS[0];
  }, [progress.lastOpeningId]);
  const openingProgress = progress.openings[continueOpening.id];
  const openingPct = openingProgress?.completed ? 1 : Math.min(1, (openingProgress?.step ?? 0) / Math.max(1, continueOpening.steps.length - 1));

  const continueTactic = useMemo(() => {
    return getTactic(progress.lastTacticId ?? undefined) ?? TACTICS.find((t) => !progress.tactics[t.id]?.completed) ?? TACTICS[0];
  }, [progress.lastTacticId, progress.tactics]);
  const tacticDone = progress.tactics[continueTactic.id]?.completed ?? false;

  const openingsDone = Object.values(progress.openings).filter((p) => p.completed).length;
  const tacticsDone = Object.values(progress.tactics).filter((p) => p.completed).length;
  const winRate = progress.gamesPlayed > 0 ? Math.round((progress.wins / progress.gamesPlayed) * 100) : 0;

  return (
    <div className="home">
      {/* ------------------------------- HERO ------------------------------- */}
      <section className="hero">
        <div className="hero__copy">
          <span className="eyebrow-pill">
            <Icon name="Sparkles" size={16} />
            Шахматы нового поколения
          </span>
          <h1 className="hero__title">
            Твой ход.
            <br />
            <span className="text-gradient">Твоя игра.</span>
          </h1>
          <p className="hero__lead">
            Chessyfy — красивая шахматная платформа, где живой бот, огромная база задач и интерактивные уроки
            собираются в одном месте. Играй с телефона или компьютера, настраивай всё до последней клетки.
          </p>
          <div className="hero__actions">
            <Button
              magnetic
              size="lg"
              icon="Play"
              onClick={() => {
                sfx('click');
                navigate('/play');
              }}
            >
              Начать партию
            </Button>
            <Button
              variant="tonal"
              size="lg"
              icon="Puzzle"
              onClick={() => {
                sfx('click');
                navigate('/puzzles');
              }}
            >
              Решать задачи
            </Button>
          </div>
          <div className="hero__facts">
            <div className="hero-fact">
              <strong>50 000+</strong>
              <span>задач в базе</span>
            </div>
            <div className="hero-fact">
              <strong>{OPENINGS.length}</strong>
              <span>интерактивных дебютов</span>
            </div>
            <div className="hero-fact">
              <strong>{TACTICS.length}</strong>
              <span>уроков тактики</span>
            </div>
            <div className="hero-fact">
              <strong>{PIECE_SETS.length}</strong>
              <span>наборов фигур</span>
            </div>
          </div>
        </div>

        <div className="hero__visual" aria-label="Пример красивой тактической позиции">
          <div className="hero__halo" aria-hidden="true" />
          <div className="hero__board">
            <Board
              fen={HERO_FEN}
              orientation="w"
              size="fluid"
              resetKey="hero-board"
              interactive={false}
              showCoordinates={false}
              pieceSetOverride={pieceSet}
              arrows={[{ from: 'b3', to: 'g8', color: '#ffd166' }]}
              circles={['g8']}
              ariaLabel="Позиция из классического спёртого мата"
            />
          </div>
          <div className="hero-float hero-float--streak">
            <span className="hero-float__icon hero-float__icon--flame">
              <Icon name="Flame" size={20} />
            </span>
            <div>
              <strong>
                {progress.currentStreak} {pluralRu(progress.currentStreak, 'день', 'дня', 'дней')} подряд
              </strong>
              <span>серия решённых задач</span>
            </div>
          </div>
          <div className="hero-float hero-float--rating">
            <span className="hero-float__icon">
              <Icon name="TrendingUp" size={20} />
            </span>
            <div>
              <strong>Рейтинг {progress.puzzleRating}</strong>
              <span>{progress.puzzlesSolved} задач решено</span>
            </div>
          </div>
          <div className="hero-float hero-float--move">
            <span className="hero-float__move">4.Qg8+!!</span>
            <span>жертва ферзя ведёт к мату</span>
          </div>
        </div>
      </section>

      {/* --------------------------- DAILY + CONTINUE ---------------------- */}
      <section className="home-dashboard">
        <Card variant="filled" className="daily-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">
                <Icon name="Sparkles" size={15} /> Задача дня
              </span>
              <h2 className="section-title section-title--sm">{formatDateRu(new Date())}</h2>
            </div>
            {dailySolved ? (
              <Chip icon="CheckCircle2" tone="success" selected>
                Решено сегодня
              </Chip>
            ) : (
              <Chip icon="Clock" tone="warn">
                Новинка
              </Chip>
            )}
          </div>
          <div className="daily-card__body">
            <div className="daily-board">
              {dailyLoading || !daily ? (
                <div className="board-skeleton" aria-hidden="true" />
              ) : (
                <Board
                  fen={daily.fen}
                  orientation="w"
                  size="fluid"
                  resetKey={`daily-${daily.id}`}
                  interactive={false}
                  showCoordinates={false}
                  frameOverride="rounded"
                  pieceSetOverride={pieceSet}
                />
              )}
            </div>
            <div className="daily-card__info">
              {daily ? (
                <>
                  <div className="daily-card__meta">
                    <Chip icon="TrendingUp">Рейтинг {daily.rating}</Chip>
                    {daily.themes.slice(0, 3).map((theme) => (
                      <Chip key={theme} icon={theme === 'mateIn1' || theme === 'mateIn2' ? 'Crown' : 'Target'}>
                        {THEME_LABELS[theme] ?? themeLabel(theme)}
                      </Chip>
                    ))}
                  </div>
                  <h3 className="daily-card__title">Одна позиция — один шанс блеснуть</h3>
                  <p className="muted-text">
                    Каждый день в базе выбирается новая задача. Найдите лучший ход за сторону, которая ходит, —
                    и сохраните серию. Сегодняшнюю задачу уже решили{' '}
                    <strong>{formatNumber(daily.plays ?? 0)}</strong> раз.
                  </p>
                  <div className="daily-card__actions">
                    <Button
                      magnetic
                      icon={dailySolved ? 'RotateCcw' : 'Play'}
                      onClick={() => navigate('/puzzles?mode=daily')}
                    >
                      {dailySolved ? 'Открыть ещё раз' : 'Решить задачу дня'}
                    </Button>
                    <Button variant="text" icon="ArrowRight" onClick={() => navigate('/puzzles')}>
                      Все задачи
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="daily-card__title">Загружаем задачу дня…</h3>
                  <p className="muted-text">Секунду — подбираем самую интересную позицию на сегодня.</p>
                </>
              )}
            </div>
          </div>
        </Card>

        <Card variant="filled" className="continue-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">
                <Icon name="GraduationCap" size={15} /> Твой путь
              </span>
              <h2 className="section-title section-title--sm">Продолжить обучение</h2>
            </div>
            <Link to="/learn" className="text-link">
              Все уроки <Icon name="ArrowRight" size={15} />
            </Link>
          </div>

          <div className="continue-course">
            <span className="continue-course__icon" style={{ background: `${continueOpening.accent}22`, color: continueOpening.accent }}>
              <Icon name={continueOpening.icon} size={24} />
            </span>
            <div className="continue-course__text">
              <span className="continue-course__kicker">Дебют · {continueOpening.eco}</span>
              <strong>{continueOpening.name}</strong>
              <span>{continueOpening.subtitle}</span>
            </div>
            <ProgressRing value={openingPct} size={48} label={`${Math.round(openingPct * 100)}%`} />
          </div>
          <Button
            variant="tonal"
            icon="BookOpen"
            fullWidth
            onClick={() => navigate(`/learn/openings/${continueOpening.id}`)}
          >
            {openingProgress?.completed ? 'Повторить дебют' : 'Продолжить дебют'}
          </Button>

          <div className="continue-divider" />

          <div className="continue-course">
            <span className="continue-course__icon" style={{ background: `${continueTactic.accent}22`, color: continueTactic.accent }}>
              <Icon name={continueTactic.icon} size={24} />
            </span>
            <div className="continue-course__text">
              <span className="continue-course__kicker">Тактика · {continueTactic.group}</span>
              <strong>{continueTactic.title}</strong>
              <span>{continueTactic.subtitle}</span>
            </div>
            <span className={`mini-status ${tacticDone ? 'is-done' : ''}`}>
              <Icon name={tacticDone ? 'CheckCircle2' : 'Play'} size={18} />
            </span>
          </div>
          <Button variant="outlined" icon="Target" fullWidth onClick={() => navigate(`/learn/tactics/${continueTactic.id}`)}>
            {tacticDone ? 'Повторить приём' : 'Перейти к практике'}
          </Button>
        </Card>
      </section>

      {/* ------------------------------- BENTO ------------------------------ */}
      <section className="section-block">
        <div className="section-head">
          <div>
            <span className="section-kicker">Всё в одном месте</span>
            <h2 className="section-title">Платформа, в которую хочется возвращаться</h2>
          </div>
        </div>
        <div className="bento">
          <Card variant="elevated" className="bento-card bento-card--bot">
            <div className="bento-card__content">
              <span className="bento-icon bento-icon--primary">
                <Icon name="Bot" size={26} />
              </span>
              <h3>Бот с характером</h3>
              <p>
                Четыре уровня — от новичка до мастера — и шесть персонажей. Кто-то любит жертвовать ферзя, а кто-то
                душит позиционно. Часы, подсказки, отмена ходов и разбор партии прилагаются.
              </p>
              <div className="bot-lineup">
                {BOT_PROFILES.slice(0, 5).map((bot) => (
                  <span key={bot.id} className="bot-avatar" style={{ background: `${bot.color}2a`, borderColor: `${bot.color}66` }} title={`${bot.name} — ${bot.title}`}>
                    {bot.avatar}
                  </span>
                ))}
                <span className="bot-lineup__more">+1</span>
              </div>
              <div className="bento-card__levels">
                {BOT_LEVELS.map((level) => (
                  <span key={level.id} className="level-pill">
                    {level.name} <em>{level.elo}</em>
                  </span>
                ))}
              </div>
              <Button magnetic icon="Gamepad2" onClick={() => navigate('/play')}>
                Сыграть с ботом
              </Button>
            </div>
            <div className="bento-card__art bento-card__art--bot" aria-hidden="true">
              <div className="mock-eval">
                <div className="mock-eval__bar">
                  <span style={{ height: '62%' }} />
                </div>
                <div className="mock-eval__labels">
                  <span>+1.4</span>
                  <span>глуб. 4</span>
                </div>
              </div>
              <div className="mock-board">
                {Array.from({ length: 16 }).map((_, i) => (
                  <span key={i} className={(Math.floor(i / 4) + i) % 2 === 0 ? 'is-light' : 'is-dark'} />
                ))}
                <span className="mock-board__piece">
                  <Piece type="q" color="w" setId="neo" />
                </span>
              </div>
            </div>
          </Card>

          <Card variant="filled" className="bento-card bento-card--puzzles">
            <span className="bento-icon bento-icon--tertiary">
              <Icon name="Puzzle" size={26} />
            </span>
            <h3>50 000+ реальных задач</h3>
            <p>Настоящие позиции из партий Lichess: маты, вилки, связки, тихие ходы и эндшпили. Фильтруй по мотиву и сложности.</p>
            <div className="big-number">
              50 000<span>+</span>
            </div>
            <div className="theme-cloud">
              {['Мат в 1', 'Вилка', 'Связка', 'Жертва', 'Тихий ход', 'Спертый мат', 'Эндшпиль'].map((t) => (
                <span key={t} className="theme-cloud__tag">{t}</span>
              ))}
            </div>
            <Button variant="tonal" icon="Puzzle" onClick={() => navigate('/puzzles')}>
              Открыть тренажёр
            </Button>
          </Card>

          <Card variant="filled" className="bento-card bento-card--learn">
            <span className="bento-icon bento-icon--secondary">
              <Icon name="GraduationCap" size={26} />
            </span>
            <h3>Обучение без зубрёжки</h3>
            <p>Каждый дебют — интерактивная партия с пояснениями к каждому ходу. А тактические приёмы закрепляются на практике.</p>
            <ul className="learn-list">
              {OPENINGS.slice(0, 3).map((opening) => (
                <li key={opening.id}>
                  <span style={{ background: `${opening.accent}25`, color: opening.accent }}>
                    <Icon name={opening.icon} size={16} />
                  </span>
                  <span>
                    <strong>{opening.name}</strong>
                    <em>{opening.eco} · {opening.subtitle}</em>
                  </span>
                </li>
              ))}
            </ul>
            <div className="learn-progress-row">
              <span><strong>{openingsDone}</strong> / {OPENINGS.length} дебютов</span>
              <span><strong>{tacticsDone}</strong> / {TACTICS.length} тактик</span>
            </div>
            <Button variant="tonal" icon="BookOpen" onClick={() => navigate('/learn')}>
              Начать обучение
            </Button>
          </Card>

          <Card variant="elevated" className="bento-card bento-card--style">
            <div className="bento-card__content">
              <span className="bento-icon bento-icon--rose">
                <Icon name="Palette" size={26} />
              </span>
              <h3>Стиль под себя</h3>
              <p>
                {PIECE_SETS.length} наборов фигур, {BOARD_THEMES.length} тем доски, 5 звуковых пакетов, живые цвета
                Material 3, анимации и фон — всё меняется мгновенно и сохраняется в браузере.
              </p>
              <div className="piece-strip" aria-hidden="true">
                {PIECE_SETS.slice(0, 6).map((set) => (
                  <span key={set.id} className="piece-strip__item" title={set.name}>
                    <Piece type="n" color={set.id === 'classic' || set.id === 'sakura' ? 'w' : 'w'} setId={set.id} />
                  </span>
                ))}
                <span className="piece-strip__item piece-strip__item--dark">
                  <Piece type="k" color="b" setId="crown" />
                </span>
              </div>
              <Button magnetic icon="Palette" onClick={() => navigate('/customize')}>
                Настроить внешний вид
              </Button>
            </div>
            <div className="bento-card__art bento-card__art--palette" aria-hidden="true">
              <div className="palette-dots">
                {BOARD_THEMES.slice(0, 9).map((theme) => (
                  <span key={theme.id} style={{ background: `linear-gradient(135deg, ${theme.light} 50%, ${theme.dark} 50%)` }} title={theme.name} />
                ))}
              </div>
              <div className="palette-swatch">
                <span style={{ background: 'var(--md-sys-color-primary)' }} />
                <span style={{ background: 'var(--md-sys-color-tertiary)' }} />
                <span style={{ background: 'var(--md-sys-color-secondary)' }} />
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* ------------------------------ PROGRESS ---------------------------- */}
      <section className="section-block">
        <div className="section-head">
          <div>
            <span className="section-kicker">Личная статистика</span>
            <h2 className="section-title">Твой прогресс</h2>
          </div>
          <Link to="/play" className="text-link">
            Сыграть ещё партию <Icon name="ArrowRight" size={15} />
          </Link>
        </div>
        <div className="stats-strip">
          <div className="stats-card">
            <span className="stats-card__icon"><Icon name="Gamepad2" size={22} /></span>
            <strong>{progress.gamesPlayed}</strong>
            <span>партий сыграно</span>
          </div>
          <div className="stats-card">
            <span className="stats-card__icon stats-card__icon--green"><Icon name="Trophy" size={22} /></span>
            <strong>{progress.wins}</strong>
            <span>побед · {winRate}%</span>
          </div>
          <div className="stats-card">
            <span className="stats-card__icon stats-card__icon--amber"><Icon name="Puzzle" size={22} /></span>
            <strong>{progress.puzzlesSolved}</strong>
            <span>задач решено</span>
          </div>
          <div className="stats-card">
            <span className="stats-card__icon stats-card__icon--violet"><Icon name="TrendingUp" size={22} /></span>
            <strong>{progress.puzzleRating}</strong>
            <span>рейтинг задач</span>
          </div>
          <div className="stats-card">
            <span className="stats-card__icon stats-card__icon--rose"><Icon name="Flame" size={22} /></span>
            <strong>{progress.bestStreak}</strong>
            <span>лучшая серия дней</span>
          </div>
        </div>
      </section>

      {/* ------------------------------- CTA -------------------------------- */}
      <section className="cta-banner">
        <div className="cta-banner__glow" aria-hidden="true" />
        <div className="cta-banner__text">
          <span className="section-kicker section-kicker--on-primary">Ход за тобой</span>
          <h2>Готов почувствовать вкус победы?</h2>
          <p>Начни с одной партии или одной задачи. Через неделю удивишься, как далеко продвинулся.</p>
        </div>
        <div className="cta-banner__actions">
          <Button magnetic variant="filled" size="lg" icon="Play" className="btn--on-primary" onClick={() => navigate('/play')}>
            Играть сейчас
          </Button>
          <Button variant="outlined" size="lg" icon="GraduationCap" className="btn--on-primary-outlined" onClick={() => navigate('/learn')}>
            Смотреть обучение
          </Button>
        </div>
      </section>
    </div>
  );
}
