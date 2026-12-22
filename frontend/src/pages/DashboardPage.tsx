import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActivityBars, ProgressBar, RatingChart, ResultsDonut } from '../components/charts';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Card, Chip } from '../components/ui';
import {
  ACHIEVEMENT_TIERS,
  contextFromProgress,
  contextFromUser,
  evaluateAchievements,
  levelFromXp,
  xpFromContext,
} from '../data/achievements';
import { OPENINGS } from '../data/openings';
import { TACTICS } from '../data/tactics';
import { formatNumber, pluralRu } from '../lib/chess-utils';
import { localDateKey } from '../store/useProgress';
import { useAuth } from '../store/useAuth';
import { useGames } from '../store/useGames';
import { useProgress } from '../store/useProgress';

function lastDays(count: number): { date: string; label: string; full: string }[] {
  const days: { date: string; label: string; full: string }[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    days.push({
      date: localDateKey(date),
      label: date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''),
      full: date.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }),
    });
  }
  return days;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function shortDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  } catch {
    return value;
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);
  const progress = useProgress();
  const games = useGames((s) => s.games);

  const context = useMemo(() => (user ? contextFromUser(user) : contextFromProgress(progress)), [user, progress]);
  if (!context) return null;

  const achievements = useMemo(() => evaluateAchievements(context), [context]);
  const unlocked = achievements.filter((item) => item.unlocked).length;
  const xp = xpFromContext(context, unlocked);
  const level = levelFromXp(xp);
  const stats = user?.stats;
  const wins = stats?.wins ?? progress.wins;
  const draws = stats?.draws ?? progress.draws;
  const losses = stats?.losses ?? progress.losses;
  const totalGames = stats?.gamesPlayed ?? progress.gamesPlayed;
  const puzzlesSolved = stats?.puzzlesSolved ?? progress.puzzlesSolved;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
  const history = stats?.ratingHistory ?? progress.ratingHistory ?? [];
  const activityMap = stats?.activity ?? progress.activity ?? {};
  const activity = lastDays(14).map((day) => ({ label: day.label, full: day.full, value: activityMap[day.date] ?? 0 }));
  const openingsDone = Object.values(progress.openings).filter((item) => item.completed).length;
  const tacticsDone = Object.values(progress.tactics).filter((item) => item.completed).length;
  const nextAchievements = achievements
    .filter((item) => !item.unlocked)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 4);
  const recentGames = games.slice(0, 4);
  const latestGame = games[0];
  const todayKey = localDateKey();
  const todayActivity = activityMap[todayKey] ?? 0;

  const quickActions = [
    { icon: 'Gamepad2', title: 'Играть с ботом', desc: 'Настрой силу соперника', to: '/play', tone: 'primary' },
    { icon: 'Globe', title: 'Онлайн с другом', desc: 'Создай комнату или войди по коду', to: '/online', tone: 'cyan' },
    { icon: 'Puzzle', title: 'Задачи', desc: `${formatNumber(stats?.puzzlesSolved ?? 1500)} офлайн + 50 000 онлайн`, to: '/puzzles', tone: 'gold' },
    { icon: 'LineChart', title: 'Разбор партии', desc: latestGame ? 'Оценка ходов движком' : 'Сыграй партию для разбора', to: latestGame ? `/analysis/${latestGame.id}` : '/play', tone: 'violet' },
    { icon: 'GraduationCap', title: 'Обучение', desc: `${OPENINGS.length} дебютов и ${TACTICS.length} тактик`, to: '/learn', tone: 'green' },
    { icon: 'Palette', title: 'Стиль', desc: 'Фигуры, доски и звуки', to: '/customize', tone: 'orange' },
  ];

  return (
    <div className="dashboard-page">
      <Card variant="elevated" className="dash-hero">
        <div className="dash-hero__bg" aria-hidden="true" />
        <div className="dash-hero__main">
          <div>
            <span className="section-kicker">{greeting()}, {user?.displayName ?? 'шахматист'}</span>
            <h2 className="dash-hero__title">
              {todayActivity > 0 ? 'Отличный темп! Продолжай в том же духе.' : 'Готов к новой партии или разминке?'}
            </h2>
            <p className="dash-hero__lead">
              {user
                ? `Уровень ${level.level} · ${level.title} · ${xp} XP · сегодня активностей: ${todayActivity}`
                : 'Ты в гостевом режиме. Войди или зарегистрируйся, чтобы играть онлайн, сохранять партии и синхронизировать прогресс.'}
            </p>
          </div>
          <div className="dash-hero__actions">
            {user ? (
              <>
                <Button magnetic icon="Globe" onClick={() => navigate('/online')}>Играть онлайн</Button>
                <Button variant="tonal" icon="Gamepad2" onClick={() => navigate('/play')}>С ботом</Button>
                <Button variant="outlined" icon="User" onClick={() => navigate('/profile')}>Профиль</Button>
              </>
            ) : (
              <>
                <Button magnetic icon="UserPlus" onClick={() => navigate('/profile')}>Войти или зарегистрироваться</Button>
                <Button variant="tonal" icon="Gamepad2" onClick={() => navigate('/play')}>Играть с ботом</Button>
              </>
            )}
          </div>
        </div>
        <div className="dash-hero__level">
          <div className="dash-hero__level-head">
            <span><Icon name="Crown" size={17} /> Уровень {level.level} · {level.title}</span>
            <span>{level.current}/{level.next} XP</span>
          </div>
          <ProgressBar value={level.progress} />
        </div>
      </Card>

      <div className="quick-actions">
        {quickActions.map((action) => (
          <button key={action.title} type="button" className={`quick-action quick-action--${action.tone}`} onClick={() => navigate(action.to)}>
            <span className="quick-action__icon"><Icon name={action.icon} size={22} /></span>
            <span className="quick-action__text">
              <strong>{action.title}</strong>
              <em>{action.desc}</em>
            </span>
            <Icon name="ArrowRight" size={18} />
          </button>
        ))}
      </div>

      <div className="dash-stats-grid">
        <Card variant="filled" className="dash-stat dash-stat--primary">
          <span className="dash-stat__icon"><Icon name="Globe" size={22} /></span>
          <span className="dash-stat__value">{stats?.onlineRating ?? 1200}</span>
          <span className="dash-stat__label">Онлайн-рейтинг</span>
        </Card>
        <Card variant="filled" className="dash-stat dash-stat--tertiary">
          <span className="dash-stat__icon"><Icon name="Puzzle" size={22} /></span>
          <span className="dash-stat__value">{stats?.puzzleRating ?? progress.puzzleRating}</span>
          <span className="dash-stat__label">Рейтинг задач</span>
        </Card>
        <Card variant="filled" className="dash-stat dash-stat--gold">
          <span className="dash-stat__icon"><Icon name="Trophy" size={22} /></span>
          <span className="dash-stat__value">{formatNumber(wins)}</span>
          <span className="dash-stat__label">Побед · {winRate}%</span>
        </Card>
        <Card variant="filled" className="dash-stat dash-stat--green">
          <span className="dash-stat__icon"><Icon name="Brain" size={22} /></span>
          <span className="dash-stat__value">{formatNumber(puzzlesSolved)}</span>
          <span className="dash-stat__label">Задач решено</span>
        </Card>
        <Card variant="filled" className="dash-stat dash-stat--orange">
          <span className="dash-stat__icon"><Icon name="Flame" size={22} /></span>
          <span className="dash-stat__value">{stats?.bestStreak ?? progress.bestStreak}</span>
          <span className="dash-stat__label">Лучшая серия дней</span>
        </Card>
        <Card variant="filled" className="dash-stat dash-stat--cyan">
          <span className="dash-stat__icon"><Icon name="Diamond" size={22} /></span>
          <span className="dash-stat__value">{stats?.brilliantMoves ?? 0}</span>
          <span className="dash-stat__label">Бриллиантовых ходов</span>
        </Card>
      </div>

      <div className="dash-charts">
        <Card variant="filled" className="chart-card chart-card--wide">
          <div className="card-heading">
            <div>
              <span className="section-kicker">Прогресс</span>
              <h3 className="section-title section-title--sm">Рейтинг во времени</h3>
            </div>
            <Chip icon="LineChart">задачи и онлайн</Chip>
          </div>
          <RatingChart points={history} />
        </Card>
        <Card variant="filled" className="chart-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">Активность</span>
              <h3 className="section-title section-title--sm">Последние 14 дней</h3>
            </div>
          </div>
          <ActivityBars data={activity} />
        </Card>
      </div>

      <div className="dash-columns">
        <div className="dash-col">
          <Card variant="filled" className="dash-panel">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Результаты</span>
                <h3 className="section-title section-title--sm">Победы, ничьи, поражения</h3>
              </div>
              <Chip icon="Swords">{totalGames} {pluralRu(totalGames, 'партия', 'партии', 'партий')}</Chip>
            </div>
            <ResultsDonut
              segments={[
                { label: 'Победы', value: wins, color: '#34d399' },
                { label: 'Ничьи', value: draws, color: '#94a3b8' },
                { label: 'Поражения', value: losses, color: '#f87171' },
              ]}
            />
          </Card>

          <Card variant="filled" className="dash-panel">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Обучение</span>
                <h3 className="section-title section-title--sm">Пройдено материала</h3>
              </div>
            </div>
            <div className="dash-progress-list">
              <div>
                <div className="dash-progress-head"><span><Icon name="BookOpen" size={16} /> Дебюты</span><strong>{openingsDone}/{OPENINGS.length}</strong></div>
                <ProgressBar value={openingsDone / OPENINGS.length} />
              </div>
              <div>
                <div className="dash-progress-head"><span><Icon name="Target" size={16} /> Тактика</span><strong>{tacticsDone}/{TACTICS.length}</strong></div>
                <ProgressBar value={tacticsDone / TACTICS.length} color="var(--md-sys-color-tertiary)" />
              </div>
              <div>
                <div className="dash-progress-head"><span><Icon name="Medal" size={16} /> Достижения</span><strong>{unlocked}/{achievements.length}</strong></div>
                <ProgressBar value={unlocked / achievements.length} color="#fbbf24" />
              </div>
            </div>
            <Button variant="tonal" icon="GraduationCap" fullWidth onClick={() => navigate('/learn')}>Продолжить обучение</Button>
          </Card>
        </div>

        <div className="dash-col">
          <Card variant="filled" className="dash-panel">
            <div className="card-heading">
              <div>
                <span className="section-kicker">История</span>
                <h3 className="section-title section-title--sm">Последние партии</h3>
              </div>
              <Chip icon="Swords">{games.length}</Chip>
            </div>
            {recentGames.length === 0 ? (
              <div className="empty-inline">
                <Icon name="Swords" size={24} />
                <div>
                  <strong>Партий пока нет</strong>
                  <p>Сыграй с ботом или позови друга онлайн.</p>
                </div>
              </div>
            ) : (
              <div className="games-list games-list--compact">
                {recentGames.map((game) => (
                  <div key={game.id} className={`game-row game-row--${game.result}`}>
                    <span className="game-row__badge">
                      {game.result === 'win' ? 'Победа' : game.result === 'loss' ? 'Поражение' : 'Ничья'}
                    </span>
                    <div className="game-row__main">
                      <strong>{game.opponent}</strong>
                      <span>{game.mode === 'online' ? 'Онлайн' : game.mode === 'bot' ? 'Бот' : 'Локально'} · {shortDate(game.createdAt)}</span>
                    </div>
                    <Button variant="text" size="sm" icon="LineChart" onClick={() => navigate(`/analysis/${game.id}`)}>
                      Разбор
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card variant="filled" className="dash-panel">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Достижения</span>
                <h3 className="section-title section-title--sm">Следующие цели</h3>
              </div>
              <Chip icon="Medal">{unlocked}/{achievements.length}</Chip>
            </div>
            <div className="next-achievements">
              {nextAchievements.map((item) => {
                const tier = ACHIEVEMENT_TIERS[item.tier];
                return (
                  <div key={item.id} className="next-achievement">
                    <span className="next-achievement__icon" style={{ color: tier.color, background: tier.glow }}>
                      <Icon name={item.icon} size={20} />
                    </span>
                    <div className="next-achievement__main">
                      <div><strong>{item.title}</strong><span>{Math.min(item.current, item.target)}/{item.target}</span></div>
                      <ProgressBar value={item.progress} color={tier.color} />
                    </div>
                  </div>
                );
              })}
            </div>
            <Button variant="text" icon="User" fullWidth onClick={() => navigate('/profile')}>Все достижения в профиле</Button>
          </Card>

          <Card variant="tonal" className="dash-daily-card">
            <span className="dash-daily-card__icon"><Icon name="Sparkles" size={26} /></span>
            <div>
              <strong>Задача дня</strong>
              <p>Одна позиция в день — поддержи серию и забери рейтинг.</p>
            </div>
            <Button icon="Puzzle" onClick={() => navigate('/puzzles?mode=daily')}>Решить</Button>
          </Card>
        </div>
      </div>

      {!token && (
        <Card variant="outlined" className="dash-guest-note">
          <Icon name="Info" size={20} />
          <p>Сейчас показан локальный прогресс этого браузера. Зарегистрируйся, чтобы играть онлайн, разбирать партии и видеть статистику на любом устройстве.</p>
          <Button variant="tonal" icon="UserPlus" onClick={() => navigate('/profile')}>Создать аккаунт</Button>
        </Card>
      )}
    </div>
  );
}
