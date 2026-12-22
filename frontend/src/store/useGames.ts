import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GameAnalysis, UserGame } from '../types';

const MAX_GAMES = 60;

interface GamesState {
  games: UserGame[];
  addGame: (game: UserGame) => void;
  updateAnalysis: (id: string, analysis: GameAnalysis) => void;
  mergeGames: (games: UserGame[]) => void;
  removeGame: (id: string) => void;
  clear: () => void;
}

export function createGameId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `g-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useGames = create<GamesState>()(
  persist(
    (set) => ({
      games: [],
      addGame: (game) =>
        set((state) => {
          const exists = state.games.some((item) => item.id === game.id);
          const games = exists
            ? state.games.map((item) => (item.id === game.id ? { ...item, ...game, analysis: item.analysis ?? game.analysis } : item))
            : [game, ...state.games];
          return { games: games.slice(0, MAX_GAMES) };
        }),
      updateAnalysis: (id, analysis) =>
        set((state) => ({
          games: state.games.map((game) => (game.id === id ? { ...game, analysis, hasAnalysis: true } : game)),
        })),
      mergeGames: (incoming) =>
        set((state) => {
          const byId = new Map(state.games.map((game) => [game.id, game]));
          for (const game of incoming) {
            const existing = byId.get(game.id);
            byId.set(game.id, existing ? { ...game, ...existing, analysis: existing.analysis ?? game.analysis } : game);
          }
          const games = [...byId.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, MAX_GAMES);
          return { games };
        }),
      removeGame: (id) => set((state) => ({ games: state.games.filter((game) => game.id !== id) })),
      clear: () => set({ games: [] }),
    }),
    {
      name: 'chessyfy-games-v1',
      version: 1,
      partialize: (state) => ({ games: state.games }),
    },
  ),
);
