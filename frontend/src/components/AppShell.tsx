import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useProgress } from '../store/useProgress';
import { useSettings } from '../store/useSettings';
import { OPENINGS } from '../data/openings';
import { TACTICS } from '../data/tactics';
import { Button, IconButton } from './Button';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Card, Dialog, ProgressRing } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Главная', icon: 'Home', end: true },
  { to: '/play', label: 'Играть', icon: 'Gamepad2' },
  { to: '/game', label: 'Партия', icon: 'Swords' },
  { to: '/puzzles', label: 'Задачи', icon: 'Puzzle' },
  { to: '/learn', label: 'Обучение', icon: 'GraduationCap' },
  { to: '/customize', label: 'Стиль', icon: 'Palette' },
];

// Material 3 bottom navigation holds at most five destinations: on phones the
// home entry is reached through the logo in the top bar.
const BOTTOM_NAV_ITEMS = NAV_ITEMS.filter((item) => item.to !== '/');

function pageTitle(pathname: string): string {
  if (pathname === '/') return 'Главная';
  if (pathname.startsWith('/play')) return 'Играть';
  if (pathname.startsWith('/game')) return 'Партия';
  if (pathname.startsWith('/puzzles')) return 'Задачи';
  if (pathname.startsWith('/learn/openings/')) return 'Дебют';
  if (pathname.startsWith('/learn/tactics/')) return 'Тактика';
  if (pathname.startsWith('/learn')) return 'Обучение';
  if (pathname.startsWith('/customize')) return 'Стиль';
  return 'Chessyfy';
}

interface AppShellProps {
  effectiveMode: 'light' | 'dark';
}

export function AppShell({ effectiveMode }: AppShellProps) {
  const location = useLocation();
  const soundEnabled = useSettings((s) => s.soundEnabled);
  const updateSetting = useSettings((s) => s.update);
  const mode = useSettings((s) => s.mode);
  const streak = useProgress((s) => s.currentStreak);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const title = pageTitle(location.pathname);

  const toggleTheme = () => {
    const next = effectiveMode === 'dark' ? 'light' : 'dark';
    updateSetting('mode', next);
  };

  return (
    <div className="app-shell">
      <div className="app-bg" aria-hidden="true">
        <span className="app-bg__blob app-bg__blob--1" />
        <span className="app-bg__blob app-bg__blob--2" />
        <span className="app-bg__blob app-bg__blob--3" />
        <span className="app-bg__grid" />
      </div>

      <aside className="nav-rail" aria-label="Основная навигация">
        <Link to="/" className="nav-rail__brand" aria-label="Chessyfy — на главную">
          <Logo />
        </Link>
        <nav className="nav-rail__items">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-rail__item ${isActive ? 'is-active' : ''}`}
            >
              <span className="nav-rail__indicator">
                <Icon name={item.icon} size={24} filled={false} />
              </span>
              <span className="nav-rail__label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="nav-rail__footer">
          <span className="nav-rail__version">v1.0</span>
          <span className="nav-rail__note">Material 3</span>
        </div>
      </aside>

      <div className="app-main">
        <header className="top-bar">
          <div className="top-bar__left">
            <Link to="/" className="top-bar__mobile-logo" aria-label="Chessyfy — на главную">
              <Logo compact />
            </Link>
            <div className="top-bar__titles">
              <span className="top-bar__eyebrow">Chessyfy</span>
              <h1 className="top-bar__title">{title}</h1>
            </div>
          </div>
          <div className="top-bar__actions">
            <Link to="/puzzles" className="streak-chip" title="Серия решённых задач">
              <Icon name="Flame" size={17} />
              <span>{streak}</span>
            </Link>
            <IconButton
              icon={soundEnabled ? 'Volume2' : 'VolumeX'}
              label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
              variant="standard"
              onClick={() => updateSetting('soundEnabled', !soundEnabled)}
            />
            <IconButton
              icon={effectiveMode === 'dark' ? 'Sun' : 'Moon'}
              label={effectiveMode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
              variant="standard"
              onClick={toggleTheme}
            />
            <button
              type="button"
              className="avatar-btn"
              aria-label="Открыть профиль и достижения"
              onClick={() => setProfileOpen(true)}
            >
              <Icon name="User" size={19} />
            </button>
          </div>
        </header>

        <main className={`page ${location.pathname === '/play' ? 'page--play' : ''}`} key={location.pathname}>
          <Outlet />
        </main>

        {location.pathname !== '/play' && (
          <footer className="app-footer">
            <span>Chessyfy — играй, решай, расти.</span>
            <span className="app-footer__dot">•</span>
            <span>Задачи: Lichess (CC0)</span>
            <span className="app-footer__dot">•</span>
            <span>Дизайн: Google Material 3</span>
          </footer>
        )}
      </div>

      <nav className="bottom-nav" aria-label="Основная навигация">
        {BOTTOM_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}
          >
            <span className="bottom-nav__indicator">
              <Icon name={item.icon} size={22} />
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <ProfileDialog open={profileOpen} onClose={() => setProfileOpen(false)} />
      {mode === 'system' && <span className="sr-only">Тема следует системной настройке</span>}
    </div>
  );
}

function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const progress = useProgress();
  const resetProgress = useProgress((s) => s.resetProgress);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) setConfirming(false);
  }, [open]);

  const openingsDone = useMemo(() => Object.values(progress.openings).filter((p) => p.completed).length, [progress.openings]);
  const tacticsDone = useMemo(() => Object.values(progress.tactics).filter((p) => p.completed).length, [progress.tactics]);
  const openingPct = OPENINGS.length > 0 ? openingsDone / OPENINGS.length : 0;
  const tacticPct = TACTICS.length > 0 ? tacticsDone / TACTICS.length : 0;

  const achievements = [
    { id: 'first-game', icon: 'Gamepad2', title: 'Первая партия', desc: 'Сыграйте партию', done: progress.gamesPlayed >= 1 },
    { id: 'first-win', icon: 'Trophy', title: 'Первая победа', desc: 'Обыграйте бота или друга', done: progress.wins >= 1 },
    { id: 'puzzle-10', icon: 'Puzzle', title: 'Разминка', desc: 'Решите 10 задач', done: progress.puzzlesSolved >= 10 },
    { id: 'streak-3', icon: 'Flame', title: 'В ударе', desc: 'Серия из 3 дней', done: progress.bestStreak >= 3 },
    { id: 'puzzle-100', icon: 'Medal', title: 'Марафонец', desc: 'Решите 100 задач', done: progress.puzzlesSolved >= 100 },
    { id: 'openings-3', icon: 'BookOpen', title: 'Дебютант', desc: 'Пройдите 3 дебюта', done: openingsDone >= 3 },
    { id: 'tactics-3', icon: 'Brain', title: 'Тактик', desc: 'Пройдите 3 урока тактики', done: tacticsDone >= 3 },
    { id: 'rush-10', icon: 'Timer', title: 'Скорострел', desc: '10 задач в раше', done: progress.rushBest >= 10 },
  ];

  const unlocked = achievements.filter((a) => a.done).length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Твой профиль"
      subtitle="Прогресс хранится в этом браузере"
      icon="User"
      size="lg"
    >
      <div className="profile">
        <div className="profile__head">
          <div className="profile__avatar">
            <Icon name="User" size={34} />
          </div>
          <div>
            <h3 className="profile__name">Шахматист Chessyfy</h3>
            <p className="profile__meta">
              Рейтинг задач <strong>{progress.puzzleRating}</strong> · лучшая серия <strong>{progress.bestStreak}</strong>
            </p>
          </div>
        </div>

        <div className="profile__stats">
          <div className="stat-tile">
            <span className="stat-tile__value">{progress.gamesPlayed}</span>
            <span className="stat-tile__label">партий</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__value">{progress.wins}</span>
            <span className="stat-tile__label">побед</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__value">{progress.puzzlesSolved}</span>
            <span className="stat-tile__label">задач решено</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__value">{progress.rushBest}</span>
            <span className="stat-tile__label">рекорд раша</span>
          </div>
        </div>

        <div className="profile__courses">
          <Card variant="outlined" className="profile-course">
            <ProgressRing value={openingPct} size={54} label={`${Math.round(openingPct * 100)}%`} />
            <div>
              <strong>Дебюты</strong>
              <span>
                {openingsDone} из {OPENINGS.length} пройдено
              </span>
            </div>
          </Card>
          <Card variant="outlined" className="profile-course">
            <ProgressRing value={tacticPct} size={54} label={`${Math.round(tacticPct * 100)}%`} color="var(--md-sys-color-tertiary)" />
            <div>
              <strong>Тактика</strong>
              <span>
                {tacticsDone} из {TACTICS.length} пройдено
              </span>
            </div>
          </Card>
        </div>

        <div className="profile__section-head">
          <h3>Достижения</h3>
          <span>
            {unlocked} из {achievements.length}
          </span>
        </div>
        <div className="achievements">
          {achievements.map((item) => (
            <div key={item.id} className={`achievement ${item.done ? 'is-unlocked' : ''}`}>
              <span className="achievement__icon">
                <Icon name={item.icon} size={20} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <span>{item.desc}</span>
              </div>
              {item.done && <Icon name="BadgeCheck" size={18} className="achievement__check" />}
            </div>
          ))}
        </div>

        <div className="profile__danger">
          {confirming ? (
            <>
              <span>Сбросить весь прогресс, достижения и рейтинг?</span>
              <div className="profile__danger-actions">
                <Button variant="text" size="sm" onClick={() => setConfirming(false)}>
                  Отмена
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon="Trash2"
                  onClick={() => {
                    resetProgress();
                    setConfirming(false);
                  }}
                >
                  Да, сбросить
                </Button>
              </div>
            </>
          ) : (
            <Button variant="text" size="sm" icon="Trash2" onClick={() => setConfirming(true)}>
              Сбросить прогресс
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
