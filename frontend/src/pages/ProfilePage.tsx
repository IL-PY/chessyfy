import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ActivityBars, ProgressBar, RatingChart, ResultsDonut } from '../components/charts';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { ProfileCustomizeDialog } from '../components/ProfileCustomizeDialog';
import { Card, Chip, Dialog, Segmented } from '../components/ui';
import {
  ACHIEVEMENT_TIERS,
  contextFromProgress,
  contextFromUser,
  evaluateAchievements,
  levelFromXp,
  xpFromContext,
} from '../data/achievements';
import { lookStyle, sanitizeLook, titleDef, type TitleContext } from '../data/profileLooks';
import { formatNumber } from '../lib/chess-utils';
import { localDateKey } from '../store/useProgress';
import { useAuth } from '../store/useAuth';
import { useGames } from '../store/useGames';
import { useProfileLook } from '../store/useProfileLook';
import { useProgress } from '../store/useProgress';

type AuthTab = 'login' | 'register';
type AchievementFilter = 'all' | 'unlocked' | 'locked';

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return value;
  }
}

function shortDate(value: string): string {
  try {
    return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  } catch {
    return value;
  }
}

function lastDays(count: number): { date: string; label: string; full: string }[] {
  const days: { date: string; label: string; full: string }[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = localDateKey(date);
    days.push({
      date: key,
      label: date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''),
      full: date.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }),
    });
  }
  return days;
}

function AuthScreen() {
  const login = useAuth((s) => s.login);
  const register = useAuth((s) => s.register);
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const clearError = useAuth((s) => s.clearError);
  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (tab === 'login') await login(username.trim(), password);
    else await register(username.trim(), password, displayName.trim() || undefined);
  };

  const switchTab = (next: AuthTab) => {
    setTab(next);
    clearError();
  };

  return (
    <div className="auth-layout">
      <Card variant="elevated" className="auth-hero">
        <span className="section-kicker">Аккаунт Chessyfy</span>
        <h2 className="auth-hero__title">Твой прогресс. Твои партии. Твои победы.</h2>
        <p className="auth-hero__lead">
          Зарегистрируйся, чтобы играть онлайн с друзьями, сохранять историю партий, разбирать их движком и
          собирать достижения в личном профиле.
        </p>
        <ul className="auth-benefits">
          <li><span><Icon name="Globe" size={20} /></span><div><strong>Онлайн с друзьями</strong><em>Создай комнату и отправь ссылку или код</em></div></li>
          <li><span><Icon name="LineChart" size={20} /></span><div><strong>Разбор партий движком</strong><em>Оценка каждого хода: от зевка до бриллиантового</em></div></li>
          <li><span><Icon name="Trophy" size={20} /></span><div><strong>Профиль и ачивки</strong><em>Рейтинг, графики, статистика и 20+ достижений</em></div></li>
          <li><span><Icon name="Puzzle" size={20} /></span><div><strong>Синхронизация прогресса</strong><em>Задачи, дебюты и тактика сохраняются в аккаунте</em></div></li>
        </ul>
        <div className="auth-hero__art" aria-hidden="true">
          <span className="auth-hero__piece">♞</span>
          <span className="auth-hero__piece auth-hero__piece--two">♛</span>
          <span className="auth-hero__piece auth-hero__piece--three">♚</span>
        </div>
      </Card>

      <Card variant="filled" className="auth-card">
        <div className="auth-card__head">
          <span className="settings-card__icon"><Icon name={tab === 'login' ? 'LogIn' : 'UserPlus'} size={24} /></span>
          <div>
            <h3>{tab === 'login' ? 'Вход в аккаунт' : 'Создание аккаунта'}</h3>
            <p>{tab === 'login' ? 'Рад видеть тебя снова' : 'Пара секунд — и можно играть'}</p>
          </div>
        </div>

        <Segmented<AuthTab>
          ariaLabel="Вход или регистрация"
          value={tab}
          onChange={switchTab}
          options={[
            { value: 'login', label: 'Войти', icon: 'LogIn' },
            { value: 'register', label: 'Регистрация', icon: 'UserPlus' },
          ]}
        />

        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field">
            <span>Имя пользователя</span>
            <div className="auth-input">
              <Icon name="User" size={18} />
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                placeholder="например, magnus"
                minLength={3}
                maxLength={20}
                required
              />
            </div>
          </label>

          {tab === 'register' && (
            <label className="auth-field">
              <span>Отображаемое имя <em>необязательно</em></span>
              <div className="auth-input">
                <Icon name="BadgeCheck" size={18} />
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  autoComplete="nickname"
                  placeholder="Как тебя показывать в профиле"
                  maxLength={30}
                />
              </div>
            </label>
          )}

          <label className="auth-field">
            <span>Пароль</span>
            <div className="auth-input">
              <Icon name="Lock" size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                placeholder="Минимум 6 символов"
                minLength={6}
                maxLength={72}
                required
              />
              <button type="button" className="auth-input__toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>
                <Icon name={showPassword ? 'EyeOff' : 'Eye'} size={18} />
              </button>
            </div>
          </label>

          {error && (
            <div className="auth-error" role="alert">
              <Icon name="TriangleAlert" size={18} /> {error}
            </div>
          )}

          <Button type="submit" magnetic fullWidth size="lg" icon={tab === 'login' ? 'LogIn' : 'UserPlus'} disabled={busy}>
            {busy ? 'Подождите…' : tab === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </Button>
        </form>

        <p className="auth-card__hint">
          {tab === 'login' ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}{' '}
          <button type="button" onClick={() => switchTab(tab === 'login' ? 'register' : 'login')}>
            {tab === 'login' ? 'Создать бесплатно' : 'Войти'}
          </button>
        </p>
      </Card>
    </div>
  );
}

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);
  const logout = useAuth((s) => s.logout);
  const updateProfile = useAuth((s) => s.updateProfile);
  const changePassword = useAuth((s) => s.changePassword);
  const busy = useAuth((s) => s.busy);
  const authError = useAuth((s) => s.error);
  const clearError = useAuth((s) => s.clearError);
  const progress = useProgress();
  const resetProgress = useProgress((s) => s.resetProgress);
  const games = useGames((s) => s.games);
  const [editOpen, setEditOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwRepeat, setPwRepeat] = useState('');
  const [pwShow, setPwShow] = useState(false);
  const [pwLocalError, setPwLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<AchievementFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const look = useProfileLook((s) => s.look);
  const cleanLook = sanitizeLook(look);

  useEffect(() => {
    if (editOpen && user) setNameDraft(user.displayName);
  }, [editOpen, user]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const openPasswordDialog = () => {
    setPwCurrent('');
    setPwNext('');
    setPwRepeat('');
    setPwShow(false);
    setPwLocalError(null);
    clearError();
    setPwOpen(true);
  };

  const closePasswordDialog = () => {
    setPwOpen(false);
    setPwLocalError(null);
    clearError();
  };

  const submitPassword = async () => {
    setPwLocalError(null);
    if (!pwCurrent) {
      setPwLocalError('Введите текущий пароль');
      return;
    }
    if (pwNext.length < 6 || pwNext.length > 72) {
      setPwLocalError('Новый пароль должен быть от 6 до 72 символов');
      return;
    }
    if (pwNext === pwCurrent) {
      setPwLocalError('Новый пароль должен отличаться от текущего');
      return;
    }
    if (pwNext !== pwRepeat) {
      setPwLocalError('Пароли не совпадают');
      return;
    }
    const ok = await changePassword(pwCurrent, pwNext);
    if (ok) {
      setPwOpen(false);
      setPwCurrent('');
      setPwNext('');
      setPwRepeat('');
      setNotice('Пароль успешно изменён. Остальные устройства вышли из аккаунта.');
    }
  };

  const context = useMemo(() => (user ? contextFromUser(user) : contextFromProgress(progress)), [user, progress]);
  if (!context) return null;

  const achievements = useMemo(() => evaluateAchievements(context), [context]);
  const unlocked = achievements.filter((item) => item.unlocked).length;
  const xp = xpFromContext(context, unlocked);
  const level = levelFromXp(xp);
  const titleContext: TitleContext = {
    level: level.level,
    unlockedAchievements: achievements.filter((item) => item.unlocked).map((item) => item.id),
    unlockedCount: unlocked,
  };
  const activeTitle = titleDef(cleanLook.title, titleContext);
  const stats = user?.stats;
  const history = stats?.ratingHistory ?? progress.ratingHistory ?? [];
  const activityMap = stats?.activity ?? progress.activity ?? {};
  const days = lastDays(14);
  const activity = days.map((day) => ({ label: day.label, full: day.full, value: activityMap[day.date] ?? 0 }));
  const wins = stats?.wins ?? progress.wins;
  const draws = stats?.draws ?? progress.draws;
  const losses = stats?.losses ?? progress.losses;
  const totalGames = stats?.gamesPlayed ?? progress.gamesPlayed;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
  const filteredAchievements = achievements.filter((item) => (filter === 'all' ? true : filter === 'unlocked' ? item.unlocked : !item.unlocked));
  const recentGames = games.slice(0, 5);
  const gameCount = games.length > 0 ? games.length : user?.games.length ?? 0;

  if (!token || !user) {
    return (
      <div className="profile-page">
        <AuthScreen />
      </div>
    );
  }

  const statCards = [
    { icon: 'Globe', label: 'Онлайн-рейтинг', value: stats?.onlineRating ?? 1200, tone: 'primary' },
    { icon: 'Puzzle', label: 'Рейтинг задач', value: stats?.puzzleRating ?? 1200, tone: 'tertiary' },
    { icon: 'Swords', label: 'Партий сыграно', value: totalGames, tone: 'blue' },
    { icon: 'Trophy', label: 'Побед', value: wins, tone: 'gold' },
    { icon: 'Target', label: 'Процент побед', value: `${winRate}%`, tone: 'green' },
    { icon: 'Brain', label: 'Задач решено', value: stats?.puzzlesSolved ?? progress.puzzlesSolved, tone: 'violet' },
    { icon: 'Flame', label: 'Лучшая серия', value: `${stats?.bestStreak ?? progress.bestStreak} дн.`, tone: 'orange' },
    { icon: 'Diamond', label: 'Бриллиантов', value: stats?.brilliantMoves ?? 0, tone: 'cyan' },
  ];

  return (
    <div className="profile-page" style={lookStyle(cleanLook)}>
      {notice && (
        <div className="profile-notice" role="status">
          <Icon name="BadgeCheck" size={19} />
          <span>{notice}</span>
        </div>
      )}
      <Card variant="elevated" className="profile-hero">
        <div className="profile-hero__bg" aria-hidden="true" />
        <div className="profile-hero__main">
          <ProfileAvatar name={user.displayName} look={cleanLook} size="lg" showStatus />
          <div className="profile-hero__info">
            <div className="profile-hero__chips">
              <Chip icon={activeTitle.icon} tone="accent">{activeTitle.label}</Chip>
              <Chip icon="Crown">Уровень {level.level} · {level.title}</Chip>
              <Chip icon="Clock">С нами с {formatDate(user.createdAt)}</Chip>
            </div>
            <h2 className="profile-hero__name">{user.displayName}</h2>
            <p className="profile-hero__username">@{user.username}</p>
            <div className="profile-level">
              <div className="profile-level__head">
                <span>Опыт: {xp} XP</span>
                <span>{level.current} / {level.next} до уровня {Math.min(9, level.level + 1)}</span>
              </div>
              <ProgressBar value={level.progress} color="var(--look-accent)" />
            </div>
          </div>
          <div className="profile-hero__actions">
            <Button icon="LayoutDashboard" onClick={() => navigate('/dashboard')}>Дашборд</Button>
            <Button variant="tonal" icon="Globe" onClick={() => navigate('/online')}>Играть онлайн</Button>
            <Button variant="outlined" icon="Palette" onClick={() => setCustomizeOpen(true)}>Оформление</Button>
            <Button variant="outlined" icon="Settings" onClick={() => setEditOpen(true)}>Изменить имя</Button>
            <Button variant="outlined" icon="Lock" onClick={openPasswordDialog}>Сменить пароль</Button>
            <Button variant="text" icon="LogOut" onClick={() => void logout()}>Выйти</Button>
          </div>
        </div>
        <div className="profile-hero__stats">
          <div><span>Партий</span><strong>{totalGames}</strong></div>
          <div><span>Побед</span><strong>{wins}</strong></div>
          <div><span>Задач</span><strong>{stats?.puzzlesSolved ?? progress.puzzlesSolved}</strong></div>
          <div><span>Ачивок</span><strong>{unlocked}/{achievements.length}</strong></div>
          <div><span>Разборов</span><strong>{stats?.analysesCount ?? 0}</strong></div>
        </div>
      </Card>

      <div className="profile-stats-grid">
        {statCards.map((item) => (
          <Card key={item.label} variant="filled" className={`dash-stat dash-stat--${item.tone}`}>
            <span className="dash-stat__icon"><Icon name={item.icon} size={22} /></span>
            <span className="dash-stat__value">{typeof item.value === 'number' ? formatNumber(item.value) : item.value}</span>
            <span className="dash-stat__label">{item.label}</span>
          </Card>
        ))}
      </div>

      <div className="profile-charts">
        <Card variant="filled" className="chart-card chart-card--wide">
          <div className="card-heading">
            <div>
              <span className="section-kicker">Динамика</span>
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
            <Chip icon="BarChart3">дел: {activity.reduce((sum, item) => sum + item.value, 0)}</Chip>
          </div>
          <ActivityBars data={activity} />
        </Card>
        <Card variant="filled" className="chart-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">Результаты</span>
              <h3 className="section-title section-title--sm">Победы, ничьи, поражения</h3>
            </div>
          </div>
          <ResultsDonut
            segments={[
              { label: 'Победы', value: wins, color: '#34d399' },
              { label: 'Ничьи', value: draws, color: '#94a3b8' },
              { label: 'Поражения', value: losses, color: '#f87171' },
            ]}
          />
        </Card>
      </div>

      <Card variant="filled" className="profile-achievements-card">
        <div className="card-heading">
          <div>
            <span className="section-kicker">Достижения</span>
            <h3 className="section-title section-title--sm">Коллекция ачивок</h3>
          </div>
          <div className="profile-achievements-head">
            <span className="profile-achievements-count"><Icon name="Medal" size={17} /> {unlocked} из {achievements.length}</span>
            <Segmented<AchievementFilter>
              ariaLabel="Фильтр достижений"
              size="sm"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'unlocked', label: 'Открытые' },
                { value: 'locked', label: 'В процессе' },
              ]}
            />
          </div>
        </div>
        <div className="achievements-grid">
          {filteredAchievements.map((item) => {
            const tier = ACHIEVEMENT_TIERS[item.tier];
            return (
              <article
                key={item.id}
                className={`achievement-card ${item.unlocked ? 'is-unlocked' : 'is-locked'}`}
                style={{ '--tier-color': tier.color, '--tier-glow': tier.glow } as CSSProperties}
              >
                <div className="achievement-card__top">
                  <span className="achievement-card__icon"><Icon name={item.icon} size={24} /></span>
                  <span className="achievement-card__tier">{tier.label}</span>
                  {item.unlocked ? <Icon name="BadgeCheck" size={20} className="achievement-card__check" /> : <Icon name="Lock" size={16} className="achievement-card__lock" />}
                </div>
                <strong>{item.title}</strong>
                <p>{item.desc}</p>
                <div className="achievement-card__progress">
                  <ProgressBar value={item.progress} color={tier.color} />
                  <span>{Math.min(item.current, item.target)} / {item.target}</span>
                </div>
              </article>
            );
          })}
        </div>
      </Card>

      <Card variant="filled" className="profile-games-card">
        <div className="card-heading">
          <div>
            <span className="section-kicker">История</span>
            <h3 className="section-title section-title--sm">Последние партии</h3>
          </div>
          <Chip icon="Swords">{gameCount} в истории</Chip>
        </div>
        {recentGames.length === 0 ? (
          <div className="empty-inline">
            <Icon name="Swords" size={26} />
            <div>
              <strong>Партий пока нет</strong>
              <p>Сыграйте с ботом или другом онлайн — партия появится здесь и её можно будет разобрать движком.</p>
            </div>
            <Button variant="tonal" icon="Gamepad2" onClick={() => navigate('/play')}>Играть</Button>
          </div>
        ) : (
          <div className="games-list">
            {recentGames.map((game) => (
              <div key={game.id} className={`game-row game-row--${game.result}`}>
                <span className="game-row__badge">
                  {game.result === 'win' ? 'Победа' : game.result === 'loss' ? 'Поражение' : 'Ничья'}
                </span>
                <div className="game-row__main">
                  <strong>{game.opponent}</strong>
                  <span>
                    {game.mode === 'online' ? 'Онлайн' : game.mode === 'bot' ? 'Против бота' : 'Локально'} · {shortDate(game.createdAt)} · {Math.ceil(game.moves.length / 2)} ходов
                  </span>
                </div>
                <span className="game-row__result">{game.result === 'win' ? '1–0' : game.result === 'loss' ? '0–1' : '½–½'}</span>
                <Button variant="outlined" size="sm" icon="LineChart" onClick={() => navigate(`/analysis/${game.id}`)}>
                  {game.analysis || game.hasAnalysis ? 'Открыть разбор' : 'Разобрать'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card variant="outlined" className="profile-danger-card">
        <div>
          <strong>Локальный прогресс</strong>
          <p>Сбросить прогресс задач, обучений и достижений в этом браузере. Партии и аккаунт останутся.</p>
        </div>
        {confirmReset ? (
          <div className="profile-danger-card__actions">
            <Button variant="text" size="sm" onClick={() => setConfirmReset(false)}>Отмена</Button>
            <Button
              variant="danger"
              size="sm"
              icon="Trash2"
              onClick={() => {
                resetProgress();
                setConfirmReset(false);
              }}
            >
              Да, сбросить
            </Button>
          </div>
        ) : (
          <Button variant="text" size="sm" icon="Trash2" onClick={() => setConfirmReset(true)}>Сбросить прогресс</Button>
        )}
      </Card>

      <ProfileCustomizeDialog
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        onSaved={() => setNotice('Оформление профиля сохранено.')}
        level={level.level}
        unlockedAchievements={titleContext.unlockedAchievements}
        unlockedCount={unlocked}
      />

      <Dialog
        open={pwOpen}
        onClose={closePasswordDialog}
        title="Смена пароля"
        subtitle="После смены остальные устройства выйдут из аккаунта"
        icon="Lock"
        size="sm"
        footer={
          <>
            <Button variant="text" onClick={closePasswordDialog}>Отмена</Button>
            <Button icon="Check" disabled={busy} onClick={() => void submitPassword()}>
              {busy ? 'Сохраняем…' : 'Сохранить пароль'}
            </Button>
          </>
        }
      >
        <div className="password-form">
          <label className="auth-field">
            <span>Текущий пароль</span>
            <div className="auth-input">
              <Icon name="Lock" size={18} />
              <input
                type={pwShow ? 'text' : 'password'}
                value={pwCurrent}
                onChange={(event) => setPwCurrent(event.target.value)}
                autoComplete="current-password"
                maxLength={72}
                autoFocus
              />
            </div>
          </label>
          <label className="auth-field">
            <span>Новый пароль</span>
            <div className="auth-input">
              <Icon name="KeyRound" size={18} />
              <input
                type={pwShow ? 'text' : 'password'}
                value={pwNext}
                onChange={(event) => setPwNext(event.target.value)}
                autoComplete="new-password"
                placeholder="Минимум 6 символов"
                maxLength={72}
              />
            </div>
          </label>
          <label className="auth-field">
            <span>Повторите новый пароль</span>
            <div className="auth-input">
              <Icon name="KeyRound" size={18} />
              <input
                type={pwShow ? 'text' : 'password'}
                value={pwRepeat}
                onChange={(event) => setPwRepeat(event.target.value)}
                autoComplete="new-password"
                maxLength={72}
              />
              <button
                type="button"
                className="auth-input__toggle"
                onClick={() => setPwShow((v) => !v)}
                aria-label={pwShow ? 'Скрыть пароли' : 'Показать пароли'}
              >
                <Icon name={pwShow ? 'EyeOff' : 'Eye'} size={18} />
              </button>
            </div>
          </label>
          <p className="password-form__hint">
            Используйте уникальный пароль, который не применяли на других сайтах. Пароль хранится только в виде хеша.
          </p>
          {(pwLocalError || authError) && (
            <div className="auth-error" role="alert">
              <Icon name="TriangleAlert" size={18} /> {pwLocalError ?? authError}
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          clearError();
        }}
        title="Изменить отображаемое имя"
        subtitle="Оно будет видно друзьям в онлайн-партиях и рейтингах"
        icon="User"
        size="sm"
        footer={
          <>
            <Button variant="text" onClick={() => setEditOpen(false)}>Отмена</Button>
            <Button
              icon="Check"
              disabled={busy || nameDraft.trim().length < 2}
              onClick={async () => {
                const ok = await updateProfile(nameDraft.trim());
                if (ok) setEditOpen(false);
              }}
            >
              Сохранить
            </Button>
          </>
        }
      >
        <label className="auth-field">
          <span>Имя в профиле</span>
          <div className="auth-input">
            <Icon name="User" size={18} />
            <input value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} maxLength={30} autoFocus />
          </div>
        </label>
        {authError && <div className="auth-error" role="alert"><Icon name="TriangleAlert" size={18} /> {authError}</div>}
      </Dialog>
    </div>
  );
}
