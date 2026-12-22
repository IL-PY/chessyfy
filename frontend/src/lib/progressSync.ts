import type { ProgressData } from '../store/useProgress';
import type { UserStats } from '../types';

/** Maps local browser progress to the account stats payload. */
export function progressToStats(progress: ProgressData): Partial<UserStats> {
  return {
    gamesPlayed: progress.gamesPlayed,
    wins: progress.wins,
    draws: progress.draws,
    losses: progress.losses,
    puzzlesSolved: progress.puzzlesSolved,
    puzzlesFailed: progress.puzzlesFailed,
    puzzleRating: progress.puzzleRating,
    currentStreak: progress.currentStreak,
    bestStreak: progress.bestStreak,
    rushBest: progress.rushBest,
    rushGames: progress.rushGames,
    openingsDone: Object.values(progress.openings).filter((item) => item.completed).length,
    tacticsDone: Object.values(progress.tactics).filter((item) => item.completed).length,
    activity: progress.activity ?? {},
    ratingHistory: progress.ratingHistory ?? [],
  };
}
