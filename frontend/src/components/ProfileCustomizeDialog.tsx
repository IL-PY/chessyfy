import { useEffect, useMemo, useState } from 'react';
import {
  AVATAR_COLORS,
  AVATAR_FRAMES,
  AVATAR_GLYPHS,
  PROFILE_ACCENTS,
  PROFILE_BANNERS,
  PROFILE_TITLES,
  lookStyle,
  sanitizeLook,
  type TitleContext,
} from '../data/profileLooks';
import { useAuth } from '../store/useAuth';
import { useProfileLook } from '../store/useProfileLook';
import type { ProfileLook } from '../types';
import { Button } from './Button';
import { Icon } from './Icon';
import { ProfileAvatar } from './ProfileAvatar';
import { Chip, Dialog } from './ui';

interface ProfileCustomizeDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  level: number;
  unlockedAchievements: string[];
  unlockedCount: number;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'C'
  );
}

/** Live preview + pickers for avatar, banner, accent color and title. */
export function ProfileCustomizeDialog({
  open,
  onClose,
  onSaved,
  level,
  unlockedAchievements,
  unlockedCount,
}: ProfileCustomizeDialogProps) {
  const user = useAuth((s) => s.user);
  const updateLook = useAuth((s) => s.updateLook);
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const clearError = useAuth((s) => s.clearError);
  const [draft, setDraft] = useState<ProfileLook>(sanitizeLook(useProfileLook.getState().look));

  useEffect(() => {
    if (!open) return;
    setDraft(sanitizeLook(useProfileLook.getState().look));
    clearError();
  }, [open, clearError]);

  const titleContext: TitleContext = useMemo(
    () => ({ level, unlockedAchievements, unlockedCount }),
    [level, unlockedAchievements, unlockedCount],
  );
  const activeTitle = PROFILE_TITLES.find((item) => item.id === draft.title && item.unlock(titleContext)) ?? PROFILE_TITLES[0];
  const displayName = user?.displayName ?? 'Шахматист';
  const username = user?.username ?? 'guest';
  const nameInitials = initials(displayName);

  const update = (patch: Partial<ProfileLook>) => {
    setDraft((prev) => sanitizeLook({ ...prev, ...patch }, prev));
  };

  const save = async () => {
    const ok = await updateLook(draft);
    if (ok) {
      onSaved();
      onClose();
    }
  };

  const close = () => {
    clearError();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Оформление профиля"
      subtitle="Аватар, баннер, акцентный цвет и титул — всё видно друзьям в онлайн-партиях"
      icon="Palette"
      size="lg"
      footer={
        <>
          <Button variant="text" onClick={close}>
            Отмена
          </Button>
          <Button icon="Check" disabled={busy} onClick={() => void save()}>
            {busy ? 'Сохраняем…' : 'Сохранить оформление'}
          </Button>
        </>
      }
    >
      <div className="look-dialog">
        <div className="look-preview" style={lookStyle(draft)}>
          <div className="look-preview__banner" aria-hidden="true" />
          <div className="look-preview__main">
            <ProfileAvatar name={displayName} look={draft} size="lg" showStatus />
            <div className="look-preview__info">
              <div className="look-preview__chips">
                <Chip icon={activeTitle.icon} tone="accent">
                  {activeTitle.label}
                </Chip>
                <Chip icon="Crown">Уровень {level}</Chip>
              </div>
              <strong className="look-preview__name">{displayName}</strong>
              <span className="look-preview__handle">@{username}</span>
            </div>
          </div>
          <div className="look-preview__bar">
            <span>Предпросмотр</span>
            <span className="look-preview__swatch" aria-hidden="true" />
          </div>
        </div>

        <section className="look-section">
          <div className="look-section__head">
            <h4>Аватар</h4>
            <span>Символ, цвет и рамка</span>
          </div>
          <div className="look-glyph-grid" role="group" aria-label="Символ аватара">
            {AVATAR_GLYPHS.map((glyph) => {
              const selected = draft.avatarGlyph === glyph.value;
              return (
                <button
                  key={glyph.value || 'initials'}
                  type="button"
                  className={`look-glyph ${selected ? 'is-selected' : ''}`}
                  onClick={() => update({ avatarGlyph: glyph.value })}
                  title={glyph.label}
                  aria-label={glyph.label}
                  aria-pressed={selected}
                >
                  <span className={glyph.value ? 'is-symbol' : ''}>{glyph.value || nameInitials}</span>
                </button>
              );
            })}
          </div>

          <div className="look-row">
            <span className="look-row__label">Цвет</span>
            <div className="look-colors" role="group" aria-label="Цвет аватара">
              {AVATAR_COLORS.map((color) => {
                const selected = draft.avatarColor === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    className={`look-color ${selected ? 'is-selected' : ''}`}
                    style={{ background: color.gradient }}
                    onClick={() => update({ avatarColor: color.id })}
                    title={color.name}
                    aria-label={color.name}
                    aria-pressed={selected}
                  >
                    {selected && <Icon name="Check" size={15} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="look-row">
            <span className="look-row__label">Рамка</span>
            <div className="look-frames" role="group" aria-label="Рамка аватара">
              {AVATAR_FRAMES.map((frame) => {
                const selected = draft.avatarFrame === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    className={`look-frame ${selected ? 'is-selected' : ''}`}
                    onClick={() => update({ avatarFrame: frame.id })}
                    aria-pressed={selected}
                  >
                    <ProfileAvatar name={displayName} look={{ ...draft, avatarFrame: frame.id }} size="md" />
                    <span>{frame.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="look-section">
          <div className="look-section__head">
            <h4>Оформление</h4>
            <span>Баннер шапки и акцентный цвет</span>
          </div>
          <div className="look-banners" role="group" aria-label="Баннер профиля">
            {PROFILE_BANNERS.map((banner) => {
              const selected = draft.banner === banner.id;
              return (
                <button
                  key={banner.id}
                  type="button"
                  className={`look-banner ${selected ? 'is-selected' : ''}`}
                  onClick={() => update({ banner: banner.id })}
                  aria-pressed={selected}
                  title={banner.name}
                >
                  <span className="look-banner__swatch" style={{ background: banner.background }} aria-hidden="true" />
                  <span className="look-banner__name">{banner.name}</span>
                  {selected && <Icon name="Check" size={14} className="look-banner__check" />}
                </button>
              );
            })}
          </div>

          <div className="look-row">
            <span className="look-row__label">Акцент</span>
            <div className="look-colors" role="group" aria-label="Акцентный цвет профиля">
              {PROFILE_ACCENTS.map((accent) => {
                const selected = draft.accent === accent.id;
                return (
                  <button
                    key={accent.id}
                    type="button"
                    className={`look-color look-color--solid ${selected ? 'is-selected' : ''}`}
                    style={{ background: accent.color }}
                    onClick={() => update({ accent: accent.id })}
                    title={accent.name}
                    aria-label={accent.name}
                    aria-pressed={selected}
                  >
                    {selected && <Icon name="Check" size={15} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="look-section">
          <div className="look-section__head">
            <h4>Титул</h4>
            <span>Открывается за уровень и достижения</span>
          </div>
          <div className="look-titles" role="group" aria-label="Титул профиля">
            {PROFILE_TITLES.map((title) => {
              const unlocked = title.unlock(titleContext);
              const selected = draft.title === title.id;
              return (
                <button
                  key={title.id}
                  type="button"
                  className={`look-title ${selected ? 'is-selected' : ''} ${unlocked ? '' : 'is-locked'}`}
                  onClick={() => unlocked && update({ title: title.id })}
                  disabled={!unlocked}
                  aria-pressed={selected}
                  title={unlocked ? title.label : `Закрыто: ${title.hint}`}
                >
                  <span className="look-title__icon">
                    <Icon name={unlocked ? title.icon : 'Lock'} size={18} />
                  </span>
                  <span className="look-title__text">
                    <strong>{title.label}</strong>
                    <em>{unlocked ? title.hint : `Закрыто · ${title.hint}`}</em>
                  </span>
                  {selected && <Icon name="Check" size={17} className="look-title__check" />}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="auth-error" role="alert">
            <Icon name="TriangleAlert" size={18} /> {error}
          </div>
        )}
      </div>
    </Dialog>
  );
}
