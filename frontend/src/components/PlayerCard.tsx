import { useMemo } from 'react';
import type { PieceSymbol } from 'chess.js';
import { getBotLevel, getBotProfile } from '../data/bots';
import { capturedFromHistory, formatClock } from '../lib/chess-utils';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import type { Color } from '../types';
import { Icon } from './Icon';
import { Piece } from './Piece';

interface PlayerCardProps {
  color: Color;
  position: 'top' | 'bottom';
}

/** Player strip with avatar, rating, captured pieces and clock. */
export function PlayerCard({ color, position }: PlayerCardProps) {
  const history = useGame((s) => s.snap.history);
  const config = useGame((s) => s.config);
  const playerColor = useGame((s) => s.playerColor);
  const thinking = useGame((s) => s.thinking);
  const clocks = useGame((s) => s.clocks);
  const phase = useGame((s) => s.phase);
  const turn = useGame((s) => s.snap.turn);
  const over = useGame((s) => s.phase === 'over' || s.snap.status.over || s.endOverride !== null);
  const pieceSet = useSettings((s) => s.pieceSet);

  const captured = useMemo(() => capturedFromHistory(history), [history]);

  const botColor: Color = playerColor === 'w' ? 'b' : 'w';
  const isBotCard = config.mode === 'bot' && color === botColor;
  const level = getBotLevel(config.levelId);
  const profile = getBotProfile(config.profileId);

  const name = isBotCard ? profile.name : config.mode === 'bot' ? 'Вы' : color === 'w' ? 'Белые' : 'Чёрные';
  const subtitle = isBotCard
    ? thinking
      ? 'думает…'
      : `${profile.title} · ${config.custom ? 'своя настройка' : level.name}`
    : config.mode === 'bot'
      ? 'Ваша партия'
      : position === 'bottom'
        ? 'Игрок снизу'
        : 'Игрок сверху';

  const capturedPieces: PieceSymbol[] = color === 'w' ? captured.byWhite : captured.byBlack;
  const capturedColor: Color = color === 'w' ? 'b' : 'w';
  const advantage = color === 'w' ? captured.diff : -captured.diff;
  const hasClock = clocks.w !== null && clocks.b !== null;
  const clock = hasClock ? clocks[color] : null;
  const isActive = !over && turn === color && phase === 'playing';
  const isLow = clock !== null && clock < 20_000;

  const avatar = isBotCard ? (
    <span
      className="player-avatar player-avatar--bot"
      style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}
    >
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
          {isBotCard && <span className="player-card__badge">{config.custom ? `~${config.botElo}` : level.elo}</span>}
          {advantage > 0 && <span className="player-card__adv">+{advantage}</span>}
        </div>
        <span className="player-card__sub">{subtitle}</span>
        {capturedPieces.length > 0 && (
          <div className="captured-row" aria-label="Захваченные фигуры">
            {capturedPieces.map((piece, index) => (
              <span key={`${piece}-${index}`} className="captured-row__piece">
                <Piece type={piece} color={capturedColor} setId={pieceSet} plain />
              </span>
            ))}
          </div>
        )}
      </div>
      <div
        className={`player-clock ${isActive ? 'is-active' : ''} ${isLow ? 'is-low' : ''} ${clock === null ? 'is-unlimited' : ''}`}
      >
        {clock === null ? '∞' : formatClock(clock)}
      </div>
    </div>
  );
}
