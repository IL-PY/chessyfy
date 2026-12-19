import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BOT_LEVELS,
  BOT_PROFILES,
  BOT_TUNING_LIMITS,
  TIME_CONTROLS,
  estimateBotElo,
  getBotProfile,
  presetTuning,
  resolveBotTuning,
} from '../data/bots';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import type { BotTuning, GameMode } from '../types';
import { Button } from './Button';
import { TuningMeters } from './TuningMeters';
import { Dialog, Segmented, Slider } from './ui';

interface SetupDialogProps {
  open: boolean;
  onClose: () => void;
}

function tuningFields(tuning: BotTuning) {
  return {
    botDepth: tuning.depth,
    botThinkMs: tuning.timeMs,
    botRandomness: tuning.randomness,
    botBlunder: tuning.blunderChance,
    botAggression: tuning.aggression,
  };
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const thinkTime = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(2)} с` : `${value} мс`);

/** New-game dialog with presets and a detailed, slider-driven bot tuning. */
export function SetupDialog({ open, onClose }: SetupDialogProps) {
  const settings = useSettings();
  const update = useSettings((s) => s.update);
  const updateMany = useSettings((s) => s.updateMany);
  const startGame = useGame((s) => s.startGame);
  const navigate = useNavigate();
  const location = useLocation();

  const tuning = useMemo(() => resolveBotTuning(settings), [settings]);
  const elo = useMemo(() => estimateBotElo(tuning), [tuning]);
  const profile = getBotProfile(settings.playProfile);

  const handleStart = () => {
    startGame();
    onClose();
    // Starting from the "Партия" hub jumps straight to the board.
    if (!location.pathname.startsWith('/play')) navigate('/play');
  };

  const switchCustom = (value: 'preset' | 'custom') => {
    if (value === 'custom') {
      const preset = presetTuning(settings.playLevel, settings.playProfile);
      updateMany({ playCustomBot: true, ...tuningFields(preset) });
    } else {
      updateMany({ playCustomBot: false });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Новая партия"
      subtitle="Соперник, его характер, сторона и контроль времени"
      icon="Gamepad2"
      size="lg"
      footer={
        <>
          <Button variant="text" onClick={onClose}>
            Отмена
          </Button>
          <Button magnetic icon="Play" onClick={handleStart}>
            Начать партию
          </Button>
        </>
      }
    >
      <div className="setup-form">
        <div className="setup-group">
          <span className="setup-label">Режим</span>
          <Segmented
            ariaLabel="Режим игры"
            value={settings.playMode}
            onChange={(value) => update('playMode', value as GameMode)}
            options={[
              { value: 'bot', label: 'С ботом', icon: 'Bot' },
              { value: 'local', label: 'На одном устройстве', icon: 'Users' },
            ]}
          />
        </div>

        {settings.playMode === 'bot' && (
          <>
            <div className="setup-group">
              <span className="setup-label">Настройка силы</span>
              <Segmented
                ariaLabel="Настройка соперника"
                value={settings.playCustomBot ? 'custom' : 'preset'}
                onChange={(value) => switchCustom(value as 'preset' | 'custom')}
                options={[
                  { value: 'preset', label: 'Пресеты', icon: 'Bot' },
                  { value: 'custom', label: 'Своя настройка', icon: 'SlidersHorizontal' },
                ]}
              />
            </div>

            {!settings.playCustomBot ? (
              <div className="setup-group">
                <span className="setup-label">Уровень соперника</span>
                <div className="setup-levels">
                  {BOT_LEVELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`setup-level ${settings.playLevel === item.id ? 'is-selected' : ''}`}
                      onClick={() => update('playLevel', item.id)}
                      aria-pressed={settings.playLevel === item.id}
                    >
                      <span className="setup-level__top">
                        <strong>{item.name}</strong>
                        <em>{item.elo}</em>
                      </span>
                      <span className="setup-level__desc">{item.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="setup-group">
                <span className="setup-label">Тонкая настройка движка</span>
                <div className="setup-sliders">
                  <Slider
                    label="Глубина расчёта"
                    icon="Brain"
                    value={settings.botDepth}
                    {...BOT_TUNING_LIMITS.depth}
                    format={(v) => `${v} / 5`}
                    onChange={(v) => update('botDepth', v)}
                  />
                  <Slider
                    label="Время на ход"
                    icon="Timer"
                    value={settings.botThinkMs}
                    {...BOT_TUNING_LIMITS.timeMs}
                    format={thinkTime}
                    onChange={(v) => update('botThinkMs', v)}
                  />
                  <Slider
                    label="Случайность выбора"
                    icon="Dices"
                    value={settings.botRandomness}
                    {...BOT_TUNING_LIMITS.randomness}
                    format={percent}
                    onChange={(v) => update('botRandomness', v)}
                  />
                  <Slider
                    label="Зевки и грубые ошибки"
                    icon="Skull"
                    value={settings.botBlunder}
                    {...BOT_TUNING_LIMITS.blunderChance}
                    format={percent}
                    onChange={(v) => update('botBlunder', v)}
                  />
                  <Slider
                    label="Агрессия"
                    icon="Flame"
                    value={settings.botAggression}
                    {...BOT_TUNING_LIMITS.aggression}
                    format={percent}
                    onChange={(v) => update('botAggression', v)}
                  />
                </div>
              </div>
            )}

            <div className="setup-group">
              <span className="setup-label">Характер бота</span>
              <div className="setup-bots">
                {BOT_PROFILES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`setup-bot ${settings.playProfile === item.id ? 'is-selected' : ''}`}
                    onClick={() => update('playProfile', item.id)}
                    aria-pressed={settings.playProfile === item.id}
                  >
                    <span
                      className="setup-bot__avatar"
                      style={{ background: `${item.color}26`, borderColor: `${item.color}66` }}
                    >
                      {item.avatar}
                    </span>
                    <span className="setup-bot__text">
                      <strong>{item.name}</strong>
                      <em>{item.title}</em>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="opponent-preview" aria-live="polite">
              <div className="opponent-preview__head">
                <span
                  className="player-avatar player-avatar--bot"
                  style={{ background: `${profile.color}26`, borderColor: `${profile.color}66` }}
                >
                  {profile.avatar}
                </span>
                <div className="opponent-preview__text">
                  <span className="section-kicker">Будет играть</span>
                  <strong>{profile.name}</strong>
                  <span>
                    {profile.title} · {settings.playCustomBot ? 'своя настройка' : 'пресет'}
                  </span>
                </div>
                <span className="opponent-preview__elo" title="Примерная сила игры">
                  <em>~{elo}</em>
                  <span>Elo</span>
                </span>
              </div>
              <TuningMeters tuning={tuning} />
            </div>

            <div className="setup-group">
              <span className="setup-label">Ваша сторона</span>
              <Segmented
                ariaLabel="Ваша сторона"
                value={settings.playSide}
                onChange={(value) => update('playSide', value as 'w' | 'b' | 'random')}
                options={[
                  { value: 'w', label: 'Белые' },
                  { value: 'random', label: 'Случайно', icon: 'Shuffle' },
                  { value: 'b', label: 'Чёрные' },
                ]}
              />
            </div>
          </>
        )}

        <div className="setup-group">
          <span className="setup-label">Контроль времени</span>
          <div className="setup-time">
            {TIME_CONTROLS.map((tc) => (
              <button
                key={tc.id}
                type="button"
                className={`setup-time__item ${settings.playTime === tc.id ? 'is-selected' : ''}`}
                onClick={() => update('playTime', tc.id)}
                aria-pressed={settings.playTime === tc.id}
              >
                <strong>{tc.label}</strong>
                <span>{tc.description}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
