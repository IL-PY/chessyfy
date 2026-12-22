import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOOK,
  PROFILE_TITLES,
  isDefaultLook,
  lookStyle,
  sanitizeLook,
  titleDef,
  type TitleContext,
} from './data/profileLooks';

const emptyContext: TitleContext = { level: 1, unlockedAchievements: [], unlockedCount: 0 };

describe('profile looks', () => {
  it('sanitizes untrusted look values against known presets', () => {
    const cleaned = sanitizeLook({
      avatarGlyph: '♞',
      avatarColor: 'ocean',
      avatarFrame: 'gold',
      banner: 'sunset',
      accent: 'rose',
      title: 'tactician',
    });
    expect(cleaned).toEqual({
      avatarGlyph: '♞',
      avatarColor: 'ocean',
      avatarFrame: 'gold',
      banner: 'sunset',
      accent: 'rose',
      title: 'tactician',
    });
    expect(isDefaultLook(cleaned)).toBe(false);

    const bad = sanitizeLook({ avatarGlyph: '<script>', avatarColor: 'hacker', banner: 42, title: 'admin' });
    expect(bad).toEqual(DEFAULT_LOOK);
    expect(isDefaultLook(sanitizeLook(null))).toBe(true);
  });

  it('keeps previous values when a partial look update has invalid fields', () => {
    const base = sanitizeLook({ avatarColor: 'emerald', banner: 'forest', title: 'strategist' });
    const merged = sanitizeLook({ avatarColor: 'nope', avatarFrame: 'neon' }, base);
    expect(merged.avatarColor).toBe('emerald');
    expect(merged.banner).toBe('forest');
    expect(merged.title).toBe('strategist');
    expect(merged.avatarFrame).toBe('neon');
  });

  it('unlocks titles by level and achievements', () => {
    expect(PROFILE_TITLES[0].unlock(emptyContext)).toBe(true);
    expect(titleDef('tactician', emptyContext).id).toBe('default');
    expect(titleDef('tactician', { ...emptyContext, level: 3 }).id).toBe('tactician');
    expect(titleDef('grandmaster', { ...emptyContext, level: 7 }).id).toBe('default');
    expect(titleDef('grandmaster', { ...emptyContext, level: 8 }).id).toBe('grandmaster');
    expect(titleDef('brilliant', emptyContext).id).toBe('default');
    expect(titleDef('brilliant', { ...emptyContext, unlockedAchievements: ['brilliant-1'] }).id).toBe('brilliant');
    expect(titleDef('collector', { ...emptyContext, unlockedCount: 14 }).id).toBe('default');
    expect(titleDef('collector', { ...emptyContext, unlockedCount: 15 }).id).toBe('collector');
  });

  it('builds CSS custom properties for the selected look', () => {
    const style = lookStyle({ ...DEFAULT_LOOK, accent: 'gold', banner: 'ocean', avatarColor: 'emerald' }) as Record<string, string>;
    expect(style['--look-accent']).toBe('#fbbf24');
    expect(style['--look-banner']).toContain('rgba(14, 165, 233');
    expect(style['--look-avatar']).toContain('#10b981');
  });
});
