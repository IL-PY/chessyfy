import { useState } from 'react';
import { Board } from '../components/Board';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Piece } from '../components/Piece';
import { Card, Chip, Dialog, Segmented, Slider, Switch } from '../components/ui';
import { BOARD_THEMES } from '../data/boardThemes';
import { ACCENT_PALETTES, getPalette } from '../data/palettes';
import { PIECE_SETS } from '../data/pieceSets';
import { SOUND_PACKS } from '../data/soundPacks';
import { sound, type PackId, type SoundName } from '../lib/sound';
import { useSettings, type BackgroundId, type BoardFrameId, type ColorMode } from '../store/useSettings';

const PREVIEW_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 4';

const BACKGROUNDS: { id: BackgroundId; name: string; note: string }[] = [
  { id: 'aurora', name: 'Аврора', note: 'Плавные сияющие волны' },
  { id: 'ocean', name: 'Океан', note: 'Глубокие синие переливы' },
  { id: 'sunset', name: 'Закат', note: 'Тёплые розово-янтарные тона' },
  { id: 'stars', name: 'Звёзды', note: 'Тёмное небо с искрами' },
  { id: 'grid', name: 'Сетка', note: 'Технологичный минимализм' },
  { id: 'minimal', name: 'Минимал', note: 'Чистый фон без декора' },
];

const FRAMES: { id: BoardFrameId; name: string; note: string }[] = [
  { id: 'rounded', name: 'Скруглённая', note: 'Мягкие формы Material 3' },
  { id: 'classic', name: 'Классика', note: 'Деревянная рама турнирной доски' },
  { id: 'glass', name: 'Стекло', note: 'Полупрозрачный блик и блюр' },
  { id: 'minimal', name: 'Минимал', note: 'Тонкая рамка без лишнего' },
];

const SOUND_TESTS: { kind: SoundName; label: string; icon: string }[] = [
  { kind: 'move', label: 'Ход', icon: 'Circle' },
  { kind: 'capture', label: 'Взятие', icon: 'Swords' },
  { kind: 'check', label: 'Шах', icon: 'Zap' },
  { kind: 'success', label: 'Победа', icon: 'Trophy' },
];

export function CustomizePage() {
  const settings = useSettings();
  const update = useSettings((s) => s.update);
  const reset = useSettings((s) => s.reset);
  const [resetOpen, setResetOpen] = useState(false);

  const activeSeed = settings.customAccent ?? getPalette(settings.accentId).seed;

  const playTest = (kind: SoundName, packOverride?: string) => {
    sound.play(kind, (packOverride ?? settings.soundPack) as PackId, settings.volume, true);
  };

  return (
    <div className="customize-page">
      <div className="page-header">
        <div>
          <span className="section-kicker">Кастомизация</span>
          <h2 className="page-title">Собери Chessyfy под себя</h2>
          <p className="page-lead">
            Цвета Material 3, доски, фигуры, фоны, звуки и анимации — меняйте что угодно и смотрите результат сразу.
            Все настройки сохраняются в браузере.
          </p>
        </div>
        <div className="page-header__chips">
          <Chip icon="Palette">{PIECE_SETS.length} наборов фигур</Chip>
          <Chip icon="Grid2x2">{BOARD_THEMES.length + 1} тем доски</Chip>
          <Chip icon="Volume2">{SOUND_PACKS.length} звуковых пакетов</Chip>
        </div>
      </div>

      <div className="customize-layout">
        <aside className="customize-preview">
          <Card variant="elevated" className="preview-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">Живой предпросмотр</span>
                <h3 className="section-title section-title--sm">Так выглядит твоя игра</h3>
              </div>
              <span className="preview-card__badge">
                <Icon name="Eye" size={16} /> Live
              </span>
            </div>
            <Board
              fen={PREVIEW_FEN}
              orientation="w"
              lastMove={{ from: 'f1', to: 'c4' }}
              arrows={[{ from: 'c4', to: 'f7', color: '#ffd166' }]}
              circles={['f7']}
              interactive={false}
              resetKey="customize-preview"
              size="fluid"
              ariaLabel="Предпросмотр оформления доски"
            />
            <div className="preview-card__meta">
              <Chip icon="Shapes">{PIECE_SETS.find((s) => s.id === settings.pieceSet)?.name ?? 'Нео'}</Chip>
              <Chip icon="Grid2x2">
                {settings.boardTheme === 'custom' ? 'Своя тема' : BOARD_THEMES.find((t) => t.id === settings.boardTheme)?.name ?? 'Аметист'}
              </Chip>
              <Chip icon="Palette">{settings.customAccent ? 'Свой акцент' : getPalette(settings.accentId).name}</Chip>
            </div>
            <div className="preview-card__sound">
              <span className="preview-card__sound-label">
                <Icon name="Volume2" size={17} /> Проверить звук
              </span>
              <div className="sound-test-row">
                {SOUND_TESTS.map((test) => (
                  <Button
                    key={test.kind}
                    variant="tonal"
                    size="sm"
                    icon={test.icon}
                    onClick={() => playTest(test.kind)}
                    disabled={!settings.soundEnabled}
                  >
                    {test.label}
                  </Button>
                ))}
              </div>
            </div>
          </Card>
        </aside>

        <div className="customize-panels">
          {/* ------------------------------ Appearance ----------------------------- */}
          <Card variant="filled" className="settings-card">
            <div className="settings-card__head">
              <span className="settings-card__icon"><Icon name="Palette" size={24} /></span>
              <div>
                <h3>Оформление</h3>
                <p>Тема, акцентный цвет и фон приложения</p>
              </div>
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Режим темы</span>
              <Segmented<ColorMode>
                ariaLabel="Режим темы"
                value={settings.mode}
                onChange={(value) => update('mode', value)}
                options={[
                  { value: 'dark', label: 'Тёмная', icon: 'Moon' },
                  { value: 'light', label: 'Светлая', icon: 'Sun' },
                  { value: 'system', label: 'Системная', icon: 'Monitor' },
                ]}
              />
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Цветовая схема Material 3</span>
              <div className="palette-grid">
                {ACCENT_PALETTES.map((palette) => {
                  const selected = !settings.customAccent && settings.accentId === palette.id;
                  return (
                    <button
                      key={palette.id}
                      type="button"
                      className={`palette-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        update('accentId', palette.id);
                        update('customAccent', null);
                      }}
                      aria-pressed={selected}
                    >
                      <span className="palette-option__swatch">
                        <span style={{ background: palette.preview[0] }} />
                        <span style={{ background: palette.preview[1] }} />
                      </span>
                      <span className="palette-option__name">{palette.name}</span>
                      {selected && <Icon name="CheckCircle2" size={16} className="palette-option__check" />}
                    </button>
                  );
                })}
              </div>
              <div className="custom-color-row">
                <label className="custom-color">
                  <input
                    type="color"
                    value={activeSeed}
                    onChange={(event) => update('customAccent', event.target.value)}
                    aria-label="Свой акцентный цвет"
                  />
                  <span>
                    <strong>Свой цвет</strong>
                    <em>{settings.customAccent ? settings.customAccent.toUpperCase() : 'Создайте палитру из любого оттенка'}</em>
                  </span>
                </label>
                {settings.customAccent && (
                  <Button variant="text" size="sm" icon="X" onClick={() => update('customAccent', null)}>
                    Сбросить
                  </Button>
                )}
              </div>
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Фон приложения</span>
              <div className="bg-grid">
                {BACKGROUNDS.map((bg) => {
                  const selected = settings.background === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      className={`bg-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => update('background', bg.id)}
                      aria-pressed={selected}
                    >
                      <span className="bg-swatch" data-bg={bg.id} />
                      <span className="bg-option__text">
                        <strong>{bg.name}</strong>
                        <em>{bg.note}</em>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* --------------------------------- Board -------------------------------- */}
          <Card variant="filled" className="settings-card">
            <div className="settings-card__head">
              <span className="settings-card__icon"><Icon name="Grid2x2" size={24} /></span>
              <div>
                <h3>Шахматная доска</h3>
                <p>Тема клеток, рама и подсказки на доске</p>
              </div>
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Тема доски</span>
              <div className="board-theme-grid">
                {BOARD_THEMES.map((theme) => {
                  const selected = settings.boardTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={`board-theme-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => update('boardTheme', theme.id)}
                      aria-pressed={selected}
                    >
                      <span className="board-theme-option__swatch">
                        <span style={{ background: theme.light }} />
                        <span style={{ background: theme.dark }} />
                        <span style={{ background: theme.dark }} />
                        <span style={{ background: theme.light }} />
                      </span>
                      <span>{theme.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className={`custom-board-colors ${settings.boardTheme === 'custom' ? 'is-active' : ''}`}>
                <div className="custom-board-colors__head">
                  <strong>Свои цвета клеток</strong>
                  {settings.boardTheme === 'custom' && <Chip icon="Check" selected>Активна</Chip>}
                </div>
                <div className="custom-board-colors__inputs">
                  <label className="color-field">
                    <input
                      type="color"
                      value={settings.customBoardLight}
                      onChange={(event) => {
                        update('customBoardLight', event.target.value);
                        update('boardTheme', 'custom');
                      }}
                      aria-label="Цвет светлых клеток"
                    />
                    <span>
                      <em>Светлые клетки</em>
                      <strong>{settings.customBoardLight.toUpperCase()}</strong>
                    </span>
                  </label>
                  <label className="color-field">
                    <input
                      type="color"
                      value={settings.customBoardDark}
                      onChange={(event) => {
                        update('customBoardDark', event.target.value);
                        update('boardTheme', 'custom');
                      }}
                      aria-label="Цвет тёмных клеток"
                    />
                    <span>
                      <em>Тёмные клетки</em>
                      <strong>{settings.customBoardDark.toUpperCase()}</strong>
                    </span>
                  </label>
                  {settings.boardTheme === 'custom' && (
                    <Button variant="text" size="sm" icon="RotateCcw" onClick={() => update('boardTheme', 'amethyst')}>
                      Вернуть тему
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Рама доски</span>
              <div className="frame-grid">
                {FRAMES.map((frame) => {
                  const selected = settings.boardFrame === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      className={`frame-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => update('boardFrame', frame.id)}
                      aria-pressed={selected}
                    >
                      <span className={`frame-option__swatch frame-option__swatch--${frame.id}`}>
                        <span />
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="frame-option__text">
                        <strong>{frame.name}</strong>
                        <em>{frame.note}</em>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="setting-block setting-block--rows">
              <Switch
                checked={settings.showCoordinates}
                onChange={(value) => update('showCoordinates', value)}
                label="Координаты на доске"
                description="Буквы вертикалей и цифры горизонталей"
              />
              <Switch
                checked={settings.highlightLastMove}
                onChange={(value) => update('highlightLastMove', value)}
                label="Подсвечивать последний ход"
                description="Две клетки последнего хода мягко выделяются"
              />
              <Switch
                checked={settings.showLegalMoves}
                onChange={(value) => update('showLegalMoves', value)}
                label="Показывать допустимые ходы"
                description="Точки и кольца на полях, куда может пойти выбранная фигура"
              />
            </div>
          </Card>

          {/* --------------------------------- Pieces ------------------------------- */}
          <Card variant="filled" className="settings-card">
            <div className="settings-card__head">
              <span className="settings-card__icon"><Icon name="Shapes" size={24} /></span>
              <div>
                <h3>Шахматные фигуры</h3>
                <p>{PIECE_SETS.length} наборов форм — от нео в духе Chess.com до пикселя и кристалла</p>
              </div>
            </div>

            <div className="piece-set-grid">
              {PIECE_SETS.map((set) => {
                const selected = settings.pieceSet === set.id;
                return (
                  <button
                    key={set.id}
                    type="button"
                    className={`piece-set-option piece-set-option--${set.effect} ${selected ? 'is-selected' : ''}`}
                    onClick={() => update('pieceSet', set.id)}
                    aria-pressed={selected}
                    title={set.note}
                  >
                    <span className="piece-set-option__preview">
                      <Piece type="n" color="w" setId={set.id} />
                      <Piece type="k" color="b" setId={set.id} />
                    </span>
                    <span className="piece-set-option__name">
                      {set.name}
                      {selected && <Icon name="CheckCircle2" size={15} />}
                    </span>
                    <span className="piece-set-option__note">{set.note}</span>
                  </button>
                );
              })}
            </div>

            <div className="setting-block">
              <Slider
                label="Размер фигур"
                icon="Shapes"
                min={0.82}
                max={1.12}
                step={0.02}
                value={settings.pieceScale}
                onChange={(value) => update('pieceScale', value)}
                format={(value) => `${Math.round(value * 100)}%`}
              />
            </div>
          </Card>

          {/* --------------------------------- Sound -------------------------------- */}
          <Card variant="filled" className="settings-card">
            <div className="settings-card__head">
              <span className="settings-card__icon"><Icon name="Volume2" size={24} /></span>
              <div>
                <h3>Звук</h3>
                <p>Синтезированные эффекты без загрузки файлов</p>
              </div>
            </div>

            <div className="setting-block setting-block--rows">
              <Switch
                checked={settings.soundEnabled}
                onChange={(value) => update('soundEnabled', value)}
                label="Звуковые эффекты"
                description="Ходы, взятия, шахи, победы и подсказки"
              />
              <Slider
                label="Громкость"
                icon="Volume2"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(value) => update('volume', value)}
                format={(value) => `${Math.round(value * 100)}%`}
                disabled={!settings.soundEnabled}
              />
            </div>

            <div className="setting-block">
              <span className="setting-block__title">Звуковой пакет</span>
              <div className="sound-pack-grid">
                {SOUND_PACKS.map((pack) => {
                  const selected = settings.soundPack === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      className={`sound-pack-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        update('soundPack', pack.id);
                        if (settings.soundEnabled) playTest('move', pack.id);
                      }}
                      aria-pressed={selected}
                    >
                      <span className="sound-pack-option__radio">{selected && <span />}</span>
                      <span className="sound-pack-option__text">
                        <strong>{pack.name}</strong>
                        <em>{pack.description}</em>
                      </span>
                      <Icon name="Volume2" size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* ------------------------------- Motion / UI ----------------------------- */}
          <Card variant="filled" className="settings-card">
            <div className="settings-card__head">
              <span className="settings-card__icon"><Icon name="SlidersHorizontal" size={24} /></span>
              <div>
                <h3>Анимации и интерфейс</h3>
                <p>Скорость движения фигур, конфетти и тактильная отдача</p>
              </div>
            </div>

            <div className="setting-block">
              <Slider
                label="Скорость анимации ходов"
                icon="Zap"
                min={80}
                max={600}
                step={20}
                value={settings.animationMs}
                onChange={(value) => update('animationMs', value)}
                format={(value) => `${value} мс`}
                disabled={settings.reduceMotion}
              />
              <p className="field-hint">
                {settings.animationMs <= 140
                  ? 'Молниеносно — фигуры почти телепортируются.'
                  : settings.animationMs <= 280
                    ? 'Сбалансированно — приятное скольжение без задержек.'
                    : 'Плавно — фигуры красиво перетекают по доске.'}
              </p>
            </div>

            <div className="setting-block setting-block--rows">
              <Switch
                checked={settings.reduceMotion}
                onChange={(value) => update('reduceMotion', value)}
                label="Уменьшить движение"
                description="Отключает анимации, конфетти и эффекты перехода"
              />
              <Switch
                checked={settings.confetti}
                onChange={(value) => update('confetti', value)}
                label="Конфетти"
                description="Взрывается при победе в партии и решении задач"
                disabled={settings.reduceMotion}
              />
              <Switch
                checked={settings.haptics}
                onChange={(value) => update('haptics', value)}
                label="Виброотклик"
                description="Короткая вибрация на поддерживаемых телефонах"
              />
              <Switch
                checked={settings.showEval}
                onChange={(value) => update('showEval', value)}
                label="Шкала оценки в партии"
                description="Показывает перевес белых и чёрных рядом с доской"
              />
            </div>
          </Card>

          <Card variant="outlined" className="settings-reset-card">
            <div>
              <strong>Сбросить настройки оформления?</strong>
              <p>Вернутся тема «Аметист», тёмный режим, набор «Нео», фон «Аврора» и стандартные анимации. Прогресс и достижения сохранятся.</p>
            </div>
            <Button variant="outlined" icon="RotateCcw" onClick={() => setResetOpen(true)}>
              Сбросить настройки
            </Button>
          </Card>
        </div>
      </div>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Сбросить настройки?"
        subtitle="Оформление, звук и анимации вернутся к значениям по умолчанию"
        icon="RotateCcw"
        size="sm"
        footer={
          <>
            <Button variant="text" onClick={() => setResetOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              icon="RotateCcw"
              onClick={() => {
                reset();
                setResetOpen(false);
              }}
            >
              Сбросить
            </Button>
          </>
        }
      >
        <p className="muted-text">
          Настройки партии (уровень бота, контроль времени) и фильтры задач тоже вернутся к исходным. Твой прогресс,
          рейтинг и достижения останутся на месте.
        </p>
      </Dialog>
    </div>
  );
}
