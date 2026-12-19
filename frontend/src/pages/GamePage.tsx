import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Move } from 'chess.js';
import { Button } from '../components/Button';
import { GameOverDialog } from '../components/GameOverDialog';
import { Icon } from '../components/Icon';
import { PlayerCard } from '../components/PlayerCard';
import { PromotionDialog } from '../components/PromotionDialog';
import { SetupDialog } from '../components/SetupDialog';
import { TuningMeters } from '../components/TuningMeters';
import { Card, Chip, Dialog } from '../components/ui';
import { TIME_CONTROLS, getBotLevel, getBotProfile } from '../data/bots';
import { useGameRuntime } from '../hooks/useGameRuntime';
import { formatNumber } from '../lib/chess-utils';
import { formatEval } from '../lib/engine';
import { useGame, useGameOutcome } from '../store/useGame';
import type { Color } from '../types';

/**
 * Game hub ("Партия"): move list, clocks, actions, opponent details and the
 * detailed new-game setup. The board itself lives in the Play view.
 */
export function GamePage() {
  useGameRuntime();
  const navigate = useNavigate();
  const [setupOpen, setSetupOpen] = useState(false);
  const [resignOpen, setResignOpen] = useState(false);
  const moveListRef = useRef<HTMLDivElement>(null);

  const snap = useGame((s) => s.snap);
  const config = useGame((s) => s.config);
  const playerColor = useGame((s) => s.playerColor);
  const orientation = useGame((s) => s.orientation);
  const phase = useGame((s) => s.phase);
  const endOverride = useGame((s) => s.endOverride);
  const hintBusy = useGame((s) => s.hintBusy);
  const promotion = useGame((s) => s.promotion);
  const thinking = useGame((s) => s.thinking);
  const evalCp = useGame((s) => s.evalCp);
  const engineInfo = useGame((s) => s.engineInfo);
  const gameOverOpen = useGame((s) => s.gameOverOpen);
  const askHint = useGame((s) => s.askHint);
  const undo = useGame((s) => s.undo);
  const flip = useGame((s) => s.flip);
  const resign = useGame((s) => s.resign);
  const startGame = useGame((s) => s.startGame);
  const outcome = useGameOutcome();

  const over = phase === 'over' || snap.status.over || endOverride !== null;
  const canAct =
    phase === 'playing' &&
    !over &&
    !thinking &&
    promotion === null &&
    (config.mode === 'local' || snap.turn === playerColor);

  const level = getBotLevel(config.levelId);
  const profile = getBotProfile(config.profileId);
  const timeLabel = TIME_CONTROLS.find((t) => t.id === config.timeId)?.label ?? 'Без часов';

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

  const bottomColor: Color = orientation;
  const topColor: Color = bottomColor === 'w' ? 'b' : 'w';

  const confirmResign = () => {
    resign();
    setResignOpen(false);
  };

  return (
    <div className="game-page">
      <div className="page-header">
        <div>
          <span className="section-kicker">
            <Icon name="Swords" size={15} /> Партия
          </span>
          <h2 className="page-title">
            {config.mode === 'bot' ? `Против ${profile.name}` : 'На одном устройстве'}
          </h2>
          <p className="page-lead">
            Ходы, часы, подсказки и детальная настройка соперника. Сама доска открывается в разделе «Играть».
          </p>
        </div>
        <div className="page-header__chips">
          <Button variant="outlined" icon="Gamepad2" onClick={() => navigate('/play')}>
            К доске
          </Button>
          <Button magnetic icon="Plus" onClick={() => setSetupOpen(true)}>
            Новая партия
          </Button>
        </div>
      </div>

      <div className="game-layout">
        <div className="game-main">
          <Card variant="filled" className="moves-card">
            <div className="moves-card__head">
              <div>
                <span className="section-kicker">Ход партии</span>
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

          <div className="game-players">
            <PlayerCard color={bottomColor} position="bottom" />
            <PlayerCard color={topColor} position="top" />
          </div>

          <div className="board-action-bar">
            <Button
              variant="tonal"
              size="sm"
              icon="Lightbulb"
              onClick={() => void askHint()}
              disabled={!canAct || hintBusy}
              title="Показать лучший ход"
            >
              {hintBusy ? 'Ищу…' : 'Подсказка'}
            </Button>
            <Button
              variant="tonal"
              size="sm"
              icon="Undo2"
              onClick={undo}
              disabled={snap.history.length === 0 || thinking || promotion !== null}
              title="Отменить последний ход"
            >
              Отмена
            </Button>
            <Button variant="tonal" size="sm" icon="FlipVertical2" onClick={flip} title="Перевернуть доску">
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
        </div>

        <aside className="play-side">
          <Card variant="filled" className="opponent-card">
            {config.mode === 'bot' ? (
              <>
                <div className="opponent-card__head">
                  <span
                    className="player-avatar player-avatar--bot"
                    style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}
                  >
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
                  <Chip icon="Bot">{config.custom ? 'Своя настройка' : level.name}</Chip>
                  <Chip icon="TrendingUp">~{config.botElo} Elo</Chip>
                  <Chip icon="Clock">{timeLabel}</Chip>
                </div>
                <div className="opponent-card__tuning">
                  <span className="setup-label">Параметры движка</span>
                  <TuningMeters tuning={config.tuning} />
                </div>
                <Button
                  variant="tonal"
                  size="sm"
                  icon="SlidersHorizontal"
                  fullWidth
                  onClick={() => setSetupOpen(true)}
                >
                  Настроить соперника
                </Button>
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
                  <Chip icon="Clock">{timeLabel}</Chip>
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

      <PromotionDialog />
      <GameOverDialog onOpenSetup={() => setSetupOpen(true)} />
      <SetupDialog open={setupOpen} onClose={() => setSetupOpen(false)} />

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

      {outcome && !gameOverOpen && (
        <div className="floating-result" role="status">
          <span className={`floating-result__icon is-${outcome.tone}`}>
            <Icon name={outcome.icon} size={20} />
          </span>
          <div>
            <strong>{outcome.title}</strong>
            <span>
              {outcome.subtitle} · {outcome.result}
            </span>
          </div>
          <Button size="sm" variant="tonal" icon="RefreshCw" onClick={startGame}>
            Реванш
          </Button>
        </div>
      )}
    </div>
  );
}
