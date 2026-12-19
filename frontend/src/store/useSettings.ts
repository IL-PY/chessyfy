import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BotLevel, Color, GameMode, PuzzleLevel, PuzzleMode, TimeControlId } from '../types';
import { sound, type PackId, type SoundName } from '../lib/sound';

export type BackgroundId = 'aurora' | 'ocean' | 'sunset' | 'grid' | 'minimal' | 'stars';
export type BoardFrameId = 'rounded' | 'classic' | 'glass' | 'minimal';
export type ColorMode = 'dark' | 'light' | 'system';

export interface SettingsData {
  mode: ColorMode;
  accentId: string;
  customAccent: string | null;
  background: BackgroundId;

  boardTheme: string;
  customBoardLight: string;
  customBoardDark: string;
  boardFrame: BoardFrameId;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  highlightLastMove: boolean;

  pieceSet: string;
  pieceScale: number;

  soundEnabled: boolean;
  volume: number;
  soundPack: string;

  animationMs: number;
  confetti: boolean;
  reduceMotion: boolean;
  haptics: boolean;
  showEval: boolean;

  playLevel: BotLevel;
  playProfile: string;
  playSide: Color | 'random';
  playTime: TimeControlId;
  playMode: GameMode;
  /** Detailed opponent tuning: when off, level + profile presets are used. */
  playCustomBot: boolean;
  botDepth: number;
  botThinkMs: number;
  botRandomness: number;
  botBlunder: number;
  botAggression: number;

  puzzleTheme: string;
  puzzleLevel: PuzzleLevel;
  puzzleMode: PuzzleMode;
}

export const DEFAULT_SETTINGS: SettingsData = {
  mode: 'dark',
  accentId: 'amethyst',
  customAccent: null,
  background: 'aurora',

  boardTheme: 'amethyst',
  customBoardLight: '#e9e2ff',
  customBoardDark: '#7a5fd3',
  boardFrame: 'rounded',
  showCoordinates: true,
  showLegalMoves: true,
  highlightLastMove: true,

  pieceSet: 'neo',
  pieceScale: 1,

  soundEnabled: true,
  volume: 0.7,
  soundPack: 'classic',

  animationMs: 240,
  confetti: true,
  reduceMotion: false,
  haptics: true,
  showEval: true,

  playLevel: 'amateur',
  playProfile: 'fox',
  playSide: 'w',
  playTime: 'unlimited',
  playMode: 'bot',
  playCustomBot: false,
  botDepth: 2,
  botThinkMs: 350,
  botRandomness: 0.4,
  botBlunder: 0.12,
  botAggression: 0.6,

  puzzleTheme: 'all',
  puzzleLevel: 'mix',
  puzzleMode: 'train',
};

interface SettingsStore extends SettingsData {
  update: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
  updateMany: (patch: Partial<SettingsData>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (key, value) => set({ [key]: value } as Pick<SettingsData, typeof key>),
      updateMany: (patch) => set(patch as Partial<SettingsStore>),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'chessyfy-settings-v1',
      version: 1,
      partialize: (state) => {
        const data: Record<string, unknown> = {};
        for (const key of Object.keys(DEFAULT_SETTINGS)) {
          data[key] = state[key as keyof SettingsData];
        }
        return data;
      },
      merge: (persisted, current) => {
        const incoming = (persisted ?? {}) as Partial<SettingsData>;
        const merged: SettingsData = { ...DEFAULT_SETTINGS, ...current };
        for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SettingsData)[]) {
          if (incoming[key] !== undefined) {
            (merged as unknown as Record<string, unknown>)[key] = incoming[key];
          }
        }
        return { ...current, ...merged };
      },
    },
  ),
);

export function useSfx() {
  const pack = useSettings((s) => s.soundPack);
  const volume = useSettings((s) => s.volume);
  const enabled = useSettings((s) => s.soundEnabled);
  return (name: SoundName) => sound.play(name, pack as PackId, volume, enabled);
}
