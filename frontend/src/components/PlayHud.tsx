import { getBotLevel, getBotProfile } from '../data/bots';
import { formatClock } from '../lib/chess-utils';
import { useGame, useGameOutcome } from '../store/useGame';
import type { Color } from '../types';
import { Icon } from './Icon';

/** Compact match bar shown above the board: both players, clocks and turn state. */
export function PlayHud() {
  const snap = useGame((s) => s.snap);
  const config = useGame((s) => s.config);
  const orientation = useGame((s) => s.orientation);
  const playerColor = useGame((s) => s.playerColor);
  const thinking = useGame((s) => s.thinking);
  const clocks = useGame((s) => s.clocks);
  const phase = useGame((s) => s.phase);
  const endOverride = useGame((s) => s.endOverride);
  const outcome = useGameOutcome();

  const over = phase === 'over' || snap.status.over || endOverride !== null;
  const hasClock = clocks.w !== null && clocks.b !== null;
  const bottomColor: Color = orientation;
  const topColor: Color = bottomColor === 'w' ? 'b' : 'w';
  const botColor: Color = playerColor === 'w' ? 'b' : 'w';
  const profile = getBotProfile(config.profileId);
  const level = getBotLevel(config.levelId);

  const statusText = (() => {
    if (over) return outcome ? outcome.title : 'Партия завершена';
    if (thinking) return 'Соперник думает…';
    if (config.mode === 'bot') {
      if (snap.turn === playerColor) return snap.status.check ? 'Шах! Ваш ход' : 'Ваш ход';
      return snap.status.check ? 'Шах! Ход соперника' : 'Ход соперника';
    }
    const side = snap.turn === 'w' ? 'белых' : 'чёрных';
    return snap.status.check ? `Шах! Ход ${side}` : `Ход ${side}`;
  })();

  const renderSide = (color: Color, side: 'left' | 'right') => {
    const isBot = config.mode === 'bot' && color === botColor;
    const isPlayer = config.mode === 'bot' && color === playerColor;
    const name = isBot ? profile.name : isPlayer ? 'Вы' : color === 'w' ? 'Белые' : 'Чёрные';
    const subtitle = isBot
      ? config.custom
        ? `~${config.botElo} Elo · своя настройка`
        : `${level.name} · ${level.elo}`
      : isPlayer
        ? 'Ваша партия'
        : color === bottomColor
          ? 'Игрок снизу'
          : 'Игрок сверху';
    const clock = hasClock ? clocks[color] : null;
    const active = !over && snap.turn === color && phase === 'playing';
    const low = clock !== null && clock < 20_000;
    const botThinking = isBot && thinking;

    const avatar = isBot ? (
      <span
        className="play-hud__avatar play-hud__avatar--bot"
        style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}
      >
        {profile.avatar}
      </span>
    ) : (
      <span className={`play-hud__avatar ${color === 'w' ? 'is-white' : 'is-black'}`}>
        {config.mode === 'bot' ? <Icon name="User" size={16} /> : color === 'w' ? '♔' : '♚'}
      </span>
    );

    return (
      <div
        className={`play-hud__side play-hud__side--${side} ${active ? 'is-active' : ''} ${botThinking ? 'is-thinking' : ''}`}
      >
        {avatar}
        <div className="play-hud__meta">
          <strong>{name}</strong>
          <span>{botThinking ? 'думает…' : subtitle}</span>
        </div>
        <span
          className={`play-hud__clock ${active ? 'is-active' : ''} ${low ? 'is-low' : ''} ${clock === null ? 'is-unlimited' : ''}`}
        >
          {clock === null ? '∞' : formatClock(clock)}
        </span>
      </div>
    );
  };

  return (
    <div className="play-hud">
      {renderSide(topColor, 'left')}
      <div
        className={`play-hud__status ${snap.status.check && !over ? 'is-check' : ''} ${over ? 'is-over' : ''}`}
        role="status"
      >
        {statusText}
      </div>
      {renderSide(bottomColor, 'right')}
    </div>
  );
}
