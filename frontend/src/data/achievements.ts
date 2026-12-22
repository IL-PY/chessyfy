import type { ProgressData } from '../store/useProgress';
import type { PublicUser } from '../types';
import { OPENINGS } from './openings';
import { TACTICS } from './tactics';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementContext {
  gamesPlayed: number;
  wins: number;
  puzzlesSolved: number;
  bestStreak: number;
  rushBest: number;
  openingsDone: number;
  tacticsDone: number;
  onlineGames: number;
  onlineWins: number;
  brilliantMoves: number;
  analysesCount: number;
  puzzleRating: number;
  onlineRating: number;
}

type MetricKey = keyof AchievementContext;

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  tier: AchievementTier;
  metric: MetricKey;
  target: number;
}

export interface AchievementState extends AchievementDef {
  current: number;
  progress: number;
  unlocked: boolean;
}

export const ACHIEVEMENT_TIERS: Record<AchievementTier, { label: string; color: string; glow: string }> = {
  bronze: { label: 'Бронза', color: '#d18a5a', glow: 'rgba(209, 138, 90, 0.35)' },
  silver: { label: 'Серебро', color: '#cbd5e1', glow: 'rgba(203, 213, 225, 0.32)' },
  gold: { label: 'Золото', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.35)' },
  platinum: { label: 'Платина', color: '#67e8f9', glow: 'rgba(103, 232, 249, 0.38)' },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-game', title: 'Первая партия', desc: 'Сыграйте первую партию', icon: 'Gamepad2', tier: 'bronze', metric: 'gamesPlayed', target: 1 },
  { id: 'first-win', title: 'Первая победа', desc: 'Одержите первую победу', icon: 'Trophy', tier: 'bronze', metric: 'wins', target: 1 },
  { id: 'games-10', title: 'В ритме игры', desc: 'Сыграйте 10 партий', icon: 'Swords', tier: 'silver', metric: 'gamesPlayed', target: 10 },
  { id: 'wins-25', title: 'Гроза соперников', desc: 'Одержите 25 побед', icon: 'Crown', tier: 'gold', metric: 'wins', target: 25 },
  { id: 'online-first', title: 'Дуэлянт', desc: 'Выиграйте первую онлайн-партию с другом', icon: 'Users', tier: 'bronze', metric: 'onlineWins', target: 1 },
  { id: 'online-10', title: 'Онлайн-боец', desc: 'Выиграйте 10 онлайн-партий', icon: 'Globe', tier: 'gold', metric: 'onlineWins', target: 10 },
  { id: 'puzzle-10', title: 'Разминка', desc: 'Решите 10 задач', icon: 'Puzzle', tier: 'bronze', metric: 'puzzlesSolved', target: 10 },
  { id: 'puzzle-100', title: 'Марафонец', desc: 'Решите 100 задач', icon: 'Medal', tier: 'silver', metric: 'puzzlesSolved', target: 100 },
  { id: 'puzzle-500', title: 'Тактический гений', desc: 'Решите 500 задач', icon: 'Brain', tier: 'platinum', metric: 'puzzlesSolved', target: 500 },
  { id: 'streak-3', title: 'В ударе', desc: 'Занимайтесь 3 дня подряд', icon: 'Flame', tier: 'bronze', metric: 'bestStreak', target: 3 },
  { id: 'streak-7', title: 'Неделя силы', desc: 'Занимайтесь 7 дней подряд', icon: 'Zap', tier: 'silver', metric: 'bestStreak', target: 7 },
  { id: 'streak-30', title: 'Железная дисциплина', desc: 'Занимайтесь 30 дней подряд', icon: 'CalendarCheck', tier: 'platinum', metric: 'bestStreak', target: 30 },
  { id: 'rush-10', title: 'Скорострел', desc: 'Решите 10 задач в раше', icon: 'Timer', tier: 'bronze', metric: 'rushBest', target: 10 },
  { id: 'rush-25', title: 'Молниеносный', desc: 'Решите 25 задач в раше', icon: 'Wind', tier: 'gold', metric: 'rushBest', target: 25 },
  { id: 'openings-5', title: 'Дебютант', desc: 'Пройдите 5 дебютов', icon: 'BookOpen', tier: 'bronze', metric: 'openingsDone', target: 5 },
  { id: 'openings-all', title: 'Теоретик', desc: `Пройдите все ${OPENINGS.length} дебютов`, icon: 'GraduationCap', tier: 'platinum', metric: 'openingsDone', target: OPENINGS.length },
  { id: 'tactics-5', title: 'Тактик', desc: 'Пройдите 5 уроков тактики', icon: 'Target', tier: 'bronze', metric: 'tacticsDone', target: 5 },
  { id: 'tactics-15', title: 'Мастер приёмов', desc: 'Пройдите 15 уроков тактики', icon: 'Sparkles', tier: 'gold', metric: 'tacticsDone', target: 15 },
  { id: 'tactics-all', title: 'Энциклопедия тактики', desc: `Пройдите все ${TACTICS.length} уроков тактики`, icon: 'Layers', tier: 'platinum', metric: 'tacticsDone', target: TACTICS.length },
  { id: 'brilliant-1', title: 'Бриллиант', desc: 'Совершите жертву ферзя или ладьи с форсированным матом', icon: 'Diamond', tier: 'silver', metric: 'brilliantMoves', target: 1 },
  { id: 'brilliant-10', title: 'Ювелир', desc: 'Найдите 10 бриллиантовых ходов', icon: 'Gem', tier: 'platinum', metric: 'brilliantMoves', target: 10 },
  { id: 'analysis-1', title: 'Разбор полётов', desc: 'Разберите первую партию движком', icon: 'LineChart', tier: 'bronze', metric: 'analysesCount', target: 1 },
  { id: 'analysis-10', title: 'Сам себе тренер', desc: 'Разберите 10 партий', icon: 'BarChart3', tier: 'gold', metric: 'analysesCount', target: 10 },
];

export function contextFromUser(user: PublicUser | null): AchievementContext | null {
  if (!user) return null;
  const stats = user.stats;
  return {
    gamesPlayed: stats.gamesPlayed ?? 0,
    wins: stats.wins ?? 0,
    puzzlesSolved: stats.puzzlesSolved ?? 0,
    bestStreak: stats.bestStreak ?? 0,
    rushBest: stats.rushBest ?? 0,
    openingsDone: stats.openingsDone ?? 0,
    tacticsDone: stats.tacticsDone ?? 0,
    onlineGames: stats.onlineGames ?? 0,
    onlineWins: stats.onlineWins ?? 0,
    brilliantMoves: stats.brilliantMoves ?? 0,
    analysesCount: stats.analysesCount ?? 0,
    puzzleRating: stats.puzzleRating ?? 1200,
    onlineRating: stats.onlineRating ?? 1200,
  };
}

export function contextFromProgress(progress: ProgressData): AchievementContext {
  return {
    gamesPlayed: progress.gamesPlayed,
    wins: progress.wins,
    puzzlesSolved: progress.puzzlesSolved,
    bestStreak: progress.bestStreak,
    rushBest: progress.rushBest,
    openingsDone: Object.values(progress.openings).filter((item) => item.completed).length,
    tacticsDone: Object.values(progress.tactics).filter((item) => item.completed).length,
    onlineGames: 0,
    onlineWins: 0,
    brilliantMoves: 0,
    analysesCount: 0,
    puzzleRating: progress.puzzleRating,
    onlineRating: 1200,
  };
}

export function evaluateAchievements(context: AchievementContext): AchievementState[] {
  return ACHIEVEMENTS.map((achievement) => {
    const current = Math.max(0, context[achievement.metric] ?? 0);
    const progress = Math.max(0, Math.min(1, current / achievement.target));
    return { ...achievement, current, progress, unlocked: current >= achievement.target };
  });
}

export function levelFromXp(xp: number): { level: number; title: string; current: number; next: number; progress: number } {
  const titles = ['Новичок', 'Ученик', 'Любитель', 'Тактик', 'Клубный игрок', 'Стратег', 'Эксперт', 'Мастер', 'Гроссмейстер Chessyfy'];
  const step = 400;
  const level = Math.min(titles.length, Math.floor(xp / step) + 1);
  const current = xp % step;
  return {
    level,
    title: titles[Math.min(titles.length - 1, level - 1)],
    current,
    next: step,
    progress: current / step,
  };
}

export function xpFromContext(context: AchievementContext, unlockedCount: number): number {
  return (
    context.gamesPlayed * 10 +
    context.wins * 15 +
    context.puzzlesSolved * 4 +
    context.openingsDone * 25 +
    context.tacticsDone * 30 +
    context.onlineWins * 20 +
    context.brilliantMoves * 40 +
    context.analysesCount * 20 +
    unlockedCount * 35
  );
}
