import type { CSSProperties } from 'react';
import type { ProfileLook } from '../types';

export interface AvatarColorDef {
  id: string;
  name: string;
  gradient: string;
  glow: string;
  solid: string;
}

export interface AvatarFrameDef {
  id: string;
  name: string;
}

export interface AvatarGlyphDef {
  value: string;
  label: string;
}

export interface BannerDef {
  id: string;
  name: string;
  background: string;
}

export interface AccentDef {
  id: string;
  name: string;
  color: string;
}

export interface TitleContext {
  level: number;
  unlockedAchievements: string[];
  unlockedCount: number;
}

export interface ProfileTitleDef {
  id: string;
  label: string;
  icon: string;
  hint: string;
  unlock: (context: TitleContext) => boolean;
}

export const DEFAULT_LOOK: ProfileLook = {
  avatarGlyph: '',
  avatarColor: 'violet',
  avatarFrame: 'ring',
  banner: 'amethyst',
  accent: 'violet',
  title: 'default',
};

export const AVATAR_GLYPHS: AvatarGlyphDef[] = [
  { value: '', label: 'Инициалы' },
  { value: '♞', label: 'Конь' },
  { value: '♛', label: 'Ферзь' },
  { value: '♜', label: 'Ладья' },
  { value: '♝', label: 'Слон' },
  { value: '♚', label: 'Король' },
  { value: '♟', label: 'Пешка' },
  { value: '👑', label: 'Корона' },
  { value: '🔥', label: 'Огонь' },
  { value: '💎', label: 'Алмаз' },
  { value: '⚡', label: 'Молния' },
  { value: '🐎', label: 'Скакун' },
  { value: '🦊', label: 'Хитрость' },
  { value: '🐺', label: 'Волк' },
  { value: '🦁', label: 'Лев' },
  { value: '🎯', label: 'Точность' },
  { value: '🧠', label: 'Разум' },
];

export const AVATAR_COLORS: AvatarColorDef[] = [
  { id: 'violet', name: 'Аметист', gradient: 'linear-gradient(140deg, #8b5cf6, #d946ef)', glow: 'rgba(168, 85, 247, 0.55)', solid: '#a855f7' },
  { id: 'ocean', name: 'Океан', gradient: 'linear-gradient(140deg, #0ea5e9, #2563eb)', glow: 'rgba(56, 189, 248, 0.55)', solid: '#38bdf8' },
  { id: 'sunset', name: 'Закат', gradient: 'linear-gradient(140deg, #f97316, #e11d48)', glow: 'rgba(251, 146, 60, 0.55)', solid: '#fb923c' },
  { id: 'emerald', name: 'Изумруд', gradient: 'linear-gradient(140deg, #10b981, #047857)', glow: 'rgba(52, 211, 153, 0.5)', solid: '#34d399' },
  { id: 'gold', name: 'Золото', gradient: 'linear-gradient(140deg, #fbbf24, #d97706)', glow: 'rgba(251, 191, 36, 0.55)', solid: '#fbbf24' },
  { id: 'rose', name: 'Роза', gradient: 'linear-gradient(140deg, #ec4899, #be185d)', glow: 'rgba(244, 114, 182, 0.55)', solid: '#f472b6' },
  { id: 'cyan', name: 'Неон', gradient: 'linear-gradient(140deg, #22d3ee, #6366f1)', glow: 'rgba(34, 211, 238, 0.55)', solid: '#22d3ee' },
  { id: 'mono', name: 'Графит', gradient: 'linear-gradient(140deg, #64748b, #1e293b)', glow: 'rgba(148, 163, 184, 0.45)', solid: '#94a3b8' },
];

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  { id: 'none', name: 'Без рамки' },
  { id: 'ring', name: 'Кольцо' },
  { id: 'glow', name: 'Свечение' },
  { id: 'gold', name: 'Золото' },
  { id: 'neon', name: 'Неон' },
];

export const PROFILE_BANNERS: BannerDef[] = [
  {
    id: 'amethyst',
    name: 'Аметист',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(139, 92, 246, 0.5), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(236, 72, 153, 0.32), transparent 60%)',
  },
  {
    id: 'ocean',
    name: 'Океан',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(14, 165, 233, 0.5), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(20, 184, 166, 0.34), transparent 60%)',
  },
  {
    id: 'sunset',
    name: 'Закат',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(249, 115, 22, 0.52), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(225, 29, 72, 0.38), transparent 60%)',
  },
  {
    id: 'forest',
    name: 'Лес',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(16, 185, 129, 0.46), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(132, 204, 22, 0.3), transparent 60%)',
  },
  {
    id: 'gold',
    name: 'Золото',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(251, 191, 36, 0.48), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(217, 119, 6, 0.34), transparent 60%)',
  },
  {
    id: 'midnight',
    name: 'Полночь',
    background:
      'radial-gradient(70% 130% at 0% 0%, rgba(99, 102, 241, 0.44), transparent 60%), radial-gradient(60% 120% at 100% 10%, rgba(148, 163, 184, 0.22), transparent 60%)',
  },
  {
    id: 'aurora',
    name: 'Сияние',
    background:
      'radial-gradient(60% 130% at 0% 0%, rgba(45, 212, 191, 0.46), transparent 60%), radial-gradient(55% 120% at 55% 0%, rgba(168, 85, 247, 0.42), transparent 60%), radial-gradient(60% 120% at 100% 20%, rgba(244, 114, 182, 0.36), transparent 60%)',
  },
];

export const PROFILE_ACCENTS: AccentDef[] = [
  { id: 'violet', name: 'Аметист', color: '#a78bfa' },
  { id: 'cyan', name: 'Циан', color: '#22d3ee' },
  { id: 'gold', name: 'Золото', color: '#fbbf24' },
  { id: 'emerald', name: 'Изумруд', color: '#34d399' },
  { id: 'rose', name: 'Роза', color: '#f472b6' },
  { id: 'orange', name: 'Апельсин', color: '#fb923c' },
];

const hasAchievement = (context: TitleContext, id: string) => context.unlockedAchievements.includes(id);

export const PROFILE_TITLES: ProfileTitleDef[] = [
  { id: 'default', label: 'Шахматист', icon: 'User', hint: 'Доступно всем', unlock: () => true },
  { id: 'debutant', label: 'Дебютант', icon: 'Footprints', hint: 'Достигните 2 уровня', unlock: (ctx) => ctx.level >= 2 },
  { id: 'tactician', label: 'Тактик', icon: 'Target', hint: 'Достигните 3 уровня', unlock: (ctx) => ctx.level >= 3 },
  { id: 'strategist', label: 'Стратег', icon: 'Compass', hint: 'Достигните 4 уровня', unlock: (ctx) => ctx.level >= 4 },
  { id: 'master', label: 'Мастер', icon: 'Award', hint: 'Достигните 6 уровня', unlock: (ctx) => ctx.level >= 6 },
  { id: 'grandmaster', label: 'Гроссмейстер', icon: 'Crown', hint: 'Достигните 8 уровня', unlock: (ctx) => ctx.level >= 8 },
  { id: 'legend', label: 'Легенда Chessyfy', icon: 'Star', hint: 'Достигните 9 уровня', unlock: (ctx) => ctx.level >= 9 },
  { id: 'brilliant', label: 'Бриллиант', icon: 'Diamond', hint: 'Ачивка «Бриллиант»', unlock: (ctx) => hasAchievement(ctx, 'brilliant-1') },
  { id: 'marathon', label: 'Марафонец', icon: 'Medal', hint: 'Ачивка «Марафонец» (100 задач)', unlock: (ctx) => hasAchievement(ctx, 'puzzle-100') },
  { id: 'online-fighter', label: 'Онлайн-боец', icon: 'Globe', hint: 'Ачивка «Онлайн-боец» (10 онлайн-побед)', unlock: (ctx) => hasAchievement(ctx, 'online-10') },
  { id: 'coach', label: 'Тренер', icon: 'LineChart', hint: 'Ачивка «Сам себе тренер» (10 разборов)', unlock: (ctx) => hasAchievement(ctx, 'analysis-10') },
  { id: 'collector', label: 'Коллекционер', icon: 'Trophy', hint: 'Откройте 15 достижений', unlock: (ctx) => ctx.unlockedCount >= 15 },
];

const GLYPH_VALUES = new Set(AVATAR_GLYPHS.map((item) => item.value));
const COLOR_IDS = new Set(AVATAR_COLORS.map((item) => item.id));
const FRAME_IDS = new Set(AVATAR_FRAMES.map((item) => item.id));
const BANNER_IDS = new Set(PROFILE_BANNERS.map((item) => item.id));
const ACCENT_IDS = new Set(PROFILE_ACCENTS.map((item) => item.id));
const TITLE_IDS = new Set(PROFILE_TITLES.map((item) => item.id));

function pickString(value: unknown, allowed: Set<string>, fallback: string): string {
  return typeof value === 'string' && allowed.has(value) ? value : fallback;
}

/** Validates any untrusted look object (server or localStorage) against known presets. */
export function sanitizeLook(input: unknown, base: ProfileLook = DEFAULT_LOOK): ProfileLook {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const fallback = base && typeof base === 'object' ? base : DEFAULT_LOOK;
  return {
    avatarGlyph: pickString(source.avatarGlyph, GLYPH_VALUES, fallback.avatarGlyph),
    avatarColor: pickString(source.avatarColor, COLOR_IDS, fallback.avatarColor),
    avatarFrame: pickString(source.avatarFrame, FRAME_IDS, fallback.avatarFrame),
    banner: pickString(source.banner, BANNER_IDS, fallback.banner),
    accent: pickString(source.accent, ACCENT_IDS, fallback.accent),
    title: pickString(source.title, TITLE_IDS, fallback.title),
  };
}

export function isDefaultLook(look: ProfileLook): boolean {
  return (
    look.avatarGlyph === DEFAULT_LOOK.avatarGlyph &&
    look.avatarColor === DEFAULT_LOOK.avatarColor &&
    look.avatarFrame === DEFAULT_LOOK.avatarFrame &&
    look.banner === DEFAULT_LOOK.banner &&
    look.accent === DEFAULT_LOOK.accent &&
    look.title === DEFAULT_LOOK.title
  );
}

export function avatarColorDef(id: string): AvatarColorDef {
  return AVATAR_COLORS.find((item) => item.id === id) ?? AVATAR_COLORS[0];
}

export function bannerDef(id: string): BannerDef {
  return PROFILE_BANNERS.find((item) => item.id === id) ?? PROFILE_BANNERS[0];
}

export function accentDef(id: string): AccentDef {
  return PROFILE_ACCENTS.find((item) => item.id === id) ?? PROFILE_ACCENTS[0];
}

export function titleDef(id: string, context: TitleContext): ProfileTitleDef {
  const found = PROFILE_TITLES.find((item) => item.id === id);
  if (found && found.unlock(context)) return found;
  return PROFILE_TITLES[0];
}

/** CSS custom properties consumed by profile / avatar styles. */
export function lookStyle(look: ProfileLook): CSSProperties {
  const color = avatarColorDef(look.avatarColor);
  const accent = accentDef(look.accent);
  const banner = bannerDef(look.banner);
  return {
    '--look-accent': accent.color,
    '--look-banner': banner.background,
    '--look-avatar': color.gradient,
    '--look-avatar-glow': color.glow,
    '--look-avatar-solid': color.solid,
  } as CSSProperties;
}

export function avatarStyle(look: ProfileLook): CSSProperties {
  const color = avatarColorDef(look.avatarColor);
  return {
    '--look-avatar': color.gradient,
    '--look-avatar-glow': color.glow,
    '--look-avatar-solid': color.solid,
    '--look-accent': accentDef(look.accent).color,
  } as CSSProperties;
}
