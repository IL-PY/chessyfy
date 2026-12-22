import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/useAuth';
import { useProgress } from '../store/useProgress';
import { useSettings } from '../store/useSettings';
import { IconButton } from './Button';
import { Icon } from './Icon';
import { Logo } from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Главная', icon: 'Home', end: true },
  { to: '/dashboard', label: 'Дашборд', icon: 'LayoutDashboard' },
  { to: '/play', label: 'Играть', icon: 'Gamepad2' },
  { to: '/online', label: 'Онлайн', icon: 'Globe' },
  { to: '/puzzles', label: 'Задачи', icon: 'Puzzle' },
  { to: '/learn', label: 'Обучение', icon: 'GraduationCap' },
  { to: '/profile', label: 'Профиль', icon: 'User' },
  { to: '/customize', label: 'Стиль', icon: 'Palette' },
];

// Material 3 bottom navigation holds at most five destinations on phones.
const BOTTOM_NAV_ITEMS = NAV_ITEMS.filter((item) =>
  ['/play', '/puzzles', '/online', '/learn', '/profile'].includes(item.to),
);

function pageTitle(pathname: string): string {
  if (pathname === '/') return 'Главная';
  if (pathname.startsWith('/dashboard')) return 'Дашборд';
  if (pathname.startsWith('/play')) return 'Играть';
  if (pathname.startsWith('/game')) return 'Партия';
  if (pathname.startsWith('/online')) return 'Онлайн-игра';
  if (pathname.startsWith('/puzzles')) return 'Задачи';
  if (pathname.startsWith('/learn/openings/')) return 'Дебют';
  if (pathname.startsWith('/learn/tactics/')) return 'Тактика';
  if (pathname.startsWith('/learn')) return 'Обучение';
  if (pathname.startsWith('/analysis')) return 'Разбор партии';
  if (pathname.startsWith('/profile')) return 'Профиль';
  if (pathname.startsWith('/customize')) return 'Стиль';
  return 'Chessyfy';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface AppShellProps {
  effectiveMode: 'light' | 'dark';
}

export function AppShell({ effectiveMode }: AppShellProps) {
  const location = useLocation();
  const soundEnabled = useSettings((s) => s.soundEnabled);
  const updateSetting = useSettings((s) => s.update);
  const streak = useProgress((s) => s.currentStreak);
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const title = pageTitle(location.pathname);
  const isPlay = location.pathname === '/play' || location.pathname.startsWith('/game');
  const avatarText = user ? initials(user.displayName || user.username) || 'Ш' : '';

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
            <Link
              to="/profile"
              className={`account-chip ${token && user ? 'is-authed' : ''}`}
              aria-label={user ? `Профиль: ${user.displayName}` : 'Войти или зарегистрироваться'}
              title={user ? `Профиль: ${user.displayName}` : 'Войти или зарегистрироваться'}
            >
              <span className="account-chip__avatar">
                {user ? avatarText : <Icon name="User" size={18} />}
              </span>
              {user && <span className="account-chip__name">{user.displayName}</span>}
              {!user && <span className="account-chip__name">Войти</span>}
            </Link>
          </div>
        </header>

        <main className={`page ${isPlay ? 'page--play' : ''}`} key={location.pathname}>
          <Outlet />
        </main>

        {!isPlay && (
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
    </div>
  );
}
