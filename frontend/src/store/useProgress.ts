import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GameResult, PuzzleMode, RatingPoint } from '../types';

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
}

export interface LessonProgress {
  step: number;
  completed: boolean;
}

export interface ProgressData {
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  puzzlesSolved: number;
  puzzlesFailed: number;
  puzzleRating: number;
  currentStreak: number;
  bestStreak: number;
  solvedTodayDate: string;
  solvedTodayCount: number;
  rushBest: number;
  rushGames: number;
  dailySolved: Record<string, boolean>;
  openings: Record<string, LessonProgress>;
  tactics: Record<string, LessonProgress>;
  lastOpeningId: string | null;
  lastTacticId: string | null;
  activity: Record<string, number>;
  ratingHistory: RatingPoint[];
}

export const DEFAULT_PROGRESS: ProgressData = {
  gamesPlayed: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  puzzlesSolved: 0,
  puzzlesFailed: 0,
  puzzleRating: 1200,
  currentStreak: 0,
  bestStreak: 0,
  solvedTodayDate: '',
  solvedTodayCount: 0,
  rushBest: 0,
  rushGames: 0,
  dailySolved: {},
  openings: {},
  tactics: {},
  lastOpeningId: null,
  lastTacticId: null,
  activity: {},
  ratingHistory: [],
};

interface ProgressStore extends ProgressData {
  recordGame: (result: GameResult) => void;
  recordPuzzle: (puzzleRating: number, success: boolean, firstTry: boolean, mode: PuzzleMode, puzzleId?: string) => { ratingBefore: number; ratingAfter: number };
  recordRush: (score: number) => void;
  setOpeningStep: (id: string, step: number) => void;
  completeOpening: (id: string) => void;
  setTacticStep: (id: string, step: number) => void;
  completeTactic: (id: string) => void;
  resetProgress: () => void;
}

export const useProgress = create<ProgressStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_PROGRESS,

      recordGame: (result) =>
        set((state) => {
          const today = localDateKey();
          return {
            gamesPlayed: state.gamesPlayed + 1,
            wins: state.wins + (result === 'win' ? 1 : 0),
            draws: state.draws + (result === 'draw' ? 1 : 0),
            losses: state.losses + (result === 'loss' ? 1 : 0),
            activity: { ...state.activity, [today]: (state.activity[today] ?? 0) + 1 },
          };
        }),

      recordPuzzle: (puzzleRating, success, firstTry, mode, puzzleId) => {
        const state = get();
        const before = state.puzzleRating;
        const expected = 1 / (1 + 10 ** ((puzzleRating - before) / 400));
        const score = success ? (firstTry ? 1 : 0.65) : 0;
        const k = success ? 24 : 18;
        const after = Math.max(600, Math.min(2800, Math.round(before + k * (score - expected))));

        const today = localDateKey();
        let currentStreak = state.currentStreak;
        let bestStreak = state.bestStreak;
        let solvedTodayDate = state.solvedTodayDate;
        let solvedTodayCount = state.solvedTodayCount;

        if (success) {
          if (solvedTodayDate === today) {
            solvedTodayCount += 1;
          } else {
            solvedTodayCount = 1;
            solvedTodayDate = today;
            currentStreak = state.solvedTodayDate === yesterdayKey() ? state.currentStreak + 1 : 1;
            bestStreak = Math.max(bestStreak, currentStreak);
          }
        }

        const dailySolved = { ...state.dailySolved };
        if (success && mode === 'daily' && puzzleId) {
          dailySolved[today] = true;
        }

        const history = new Map((state.ratingHistory ?? []).map((entry) => [entry.date, { ...entry }]));
        const point = history.get(today) ?? { date: today };
        point.puzzle = after;
        history.set(today, point);
        const ratingHistory = [...history.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-400);

        set({
          puzzleRating: after,
          puzzlesSolved: state.puzzlesSolved + (success ? 1 : 0),
          puzzlesFailed: state.puzzlesFailed + (success ? 0 : 1),
          currentStreak,
          bestStreak,
          solvedTodayDate,
          solvedTodayCount,
          dailySolved,
          activity: { ...(state.activity ?? {}), [today]: ((state.activity ?? {})[today] ?? 0) + 1 },
          ratingHistory,
        });
        return { ratingBefore: before, ratingAfter: after };
      },

      recordRush: (score) =>
        set((state) => ({
          rushBest: Math.max(state.rushBest, score),
          rushGames: state.rushGames + 1,
        })),

      setOpeningStep: (id, step) =>
        set((state) => {
          const prev = state.openings[id] ?? { step: 0, completed: false };
          return {
            openings: { ...state.openings, [id]: { ...prev, step: Math.max(prev.step, step) } },
            lastOpeningId: id,
          };
        }),

      completeOpening: (id) =>
        set((state) => {
          const prev = state.openings[id] ?? { step: 0, completed: false };
          return {
            openings: { ...state.openings, [id]: { ...prev, completed: true } },
            lastOpeningId: id,
          };
        }),

      setTacticStep: (id, step) =>
        set((state) => {
          const prev = state.tactics[id] ?? { step: 0, completed: false };
          return {
            tactics: { ...state.tactics, [id]: { ...prev, step: Math.max(prev.step, step) } },
            lastTacticId: id,
          };
        }),

      completeTactic: (id) =>
        set((state) => {
          const prev = state.tactics[id] ?? { step: 0, completed: false };
          return {
            tactics: { ...state.tactics, [id]: { ...prev, completed: true } },
            lastTacticId: id,
          };
        }),

      resetProgress: () => set({ ...DEFAULT_PROGRESS }),
    }),
    {
      name: 'chessyfy-progress-v1',
      version: 1,
      partialize: (state) => {
        const data: Record<string, unknown> = {};
        for (const key of Object.keys(DEFAULT_PROGRESS)) {
          data[key] = state[key as keyof ProgressData];
        }
        return data;
      },
      merge: (persisted, current) => {
        const incoming = (persisted ?? {}) as Partial<ProgressData>;
        const merged: ProgressData = { ...DEFAULT_PROGRESS, ...current };
        for (const key of Object.keys(DEFAULT_PROGRESS) as (keyof ProgressData)[]) {
          if (incoming[key] !== undefined) {
            (merged as unknown as Record<string, unknown>)[key] = incoming[key];
          }
        }
        return { ...current, ...merged };
      },
    },
  ),
);
