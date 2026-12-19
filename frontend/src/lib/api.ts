import type { LeaderboardEntry, Puzzle, PuzzleLevel } from '../types';
import { PUZZLE_LEVELS, PUZZLE_THEME_GROUPS, getThemeGroup } from '../data/puzzleThemes';
import { localDateKey } from '../store/useProgress';

const API_URL = (window.__CHESSYFY_CONFIG__?.apiUrl ?? '').replace(/\/+$/, '');
const BASE = import.meta.env.BASE_URL || '/';

export const hasRemoteApi = API_URL.length > 0;

export interface MetaResponse {
  total: number;
  levels: Record<string, number>;
  themes: Record<string, number>;
  updatedAt?: string;
  source: 'api' | 'local';
}

export interface LeaderboardResponse {
  mode: 'rush' | 'rating';
  entries: LeaderboardEntry[];
  source: 'api' | 'local';
}

export interface NextPuzzleOptions {
  theme: string;
  level: PuzzleLevel;
  exclude?: string[];
}

export const LOCAL_LEADERBOARD: Record<'rush' | 'rating', LeaderboardEntry[]> = {
  rush: [
    { id: 'seed-1', name: 'Гроссмейстер Ноктюрн', score: 37, solved: 37, mode: 'rush', createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 'seed-2', name: 'Тактика_96', score: 31, solved: 31, mode: 'rush', createdAt: '2026-12-02T10:00:00.000Z' },
    { id: 'seed-3', name: 'Белый Слон', score: 27, solved: 27, mode: 'rush', createdAt: '2026-12-03T10:00:00.000Z' },
    { id: 'seed-4', name: 'Рокировка', score: 23, solved: 23, mode: 'rush', createdAt: '2026-12-04T10:00:00.000Z' },
    { id: 'seed-5', name: 'Пешечный Шторм', score: 19, solved: 19, mode: 'rush', createdAt: '2026-12-05T10:00:00.000Z' },
  ],
  rating: [
    { id: 'seed-6', name: 'Гроссмейстер Ноктюрн', score: 2412, solved: 1840, mode: 'rating', createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 'seed-7', name: 'Тактика_96', score: 2268, solved: 1204, mode: 'rating', createdAt: '2026-12-02T10:00:00.000Z' },
    { id: 'seed-8', name: 'Белый Слон', score: 2105, solved: 880, mode: 'rating', createdAt: '2026-12-03T10:00:00.000Z' },
    { id: 'seed-9', name: 'Рокировка', score: 1974, solved: 640, mode: 'rating', createdAt: '2026-12-04T10:00:00.000Z' },
    { id: 'seed-10', name: 'Пешечный Шторм', score: 1830, solved: 412, mode: 'rating', createdAt: '2026-12-05T10:00:00.000Z' },
  ],
};

async function fetchWithTimeout(input: string, init?: RequestInit, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function apiGet<T>(path: string, timeoutMs = 7000): Promise<T> {
  if (!API_URL) throw new Error('API is not configured');
  const response = await fetchWithTimeout(`${API_URL}${path}`, { headers: { Accept: 'application/json' } }, timeoutMs);
  if (!response.ok) throw new Error(`API ${response.status}`);
  return (await response.json()) as T;
}

let litePromise: Promise<Puzzle[]> | null = null;

export async function loadLitePuzzles(): Promise<Puzzle[]> {
  if (!litePromise) {
    litePromise = fetchWithTimeout(`${BASE}data/puzzles-lite.json`, undefined, 12000)
      .then((res) => {
        if (!res.ok) throw new Error(`Lite DB ${res.status}`);
        return res.json() as Promise<Puzzle[]>;
      })
      .catch((error) => {
        litePromise = null;
        throw error;
      });
  }
  return litePromise;
}

function levelRange(level: PuzzleLevel): [number, number] {
  const found = PUZZLE_LEVELS.find((l) => l.id === level) ?? PUZZLE_LEVELS[0];
  return [found.min, found.max];
}

export function puzzleMatches(puzzle: Puzzle, theme: string, level: PuzzleLevel): boolean {
  const [min, max] = levelRange(level);
  if (puzzle.rating < min || puzzle.rating > max) return false;
  const group = getThemeGroup(theme);
  if (group.themes.length === 0) return true;
  return puzzle.themes.some((t) => group.themes.includes(t));
}

function pickLocal(pool: Puzzle[], exclude: Set<string>): Puzzle {
  const candidates = pool.filter((p) => !exclude.has(p.id));
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}

export async function fetchNextPuzzle(options: NextPuzzleOptions): Promise<{ puzzle: Puzzle; source: 'api' | 'local'; total?: number }> {
  const { theme, level, exclude = [] } = options;
  if (API_URL) {
    try {
      const params = new URLSearchParams({ theme, level });
      if (exclude.length > 0) params.set('exclude', exclude.slice(-30).join(','));
      const data = await apiGet<{ puzzle: Puzzle; total: number }>(`/api/puzzles/next?${params.toString()}`);
      if (data?.puzzle) return { puzzle: data.puzzle, source: 'api', total: data.total };
    } catch {
      // fall through to the bundled offline database
    }
  }
  const lite = await loadLitePuzzles();
  const pool = lite.filter((p) => puzzleMatches(p, theme, level));
  if (pool.length === 0) {
    return { puzzle: pickLocal(lite, new Set(exclude)), source: 'local', total: lite.length };
  }
  return { puzzle: pickLocal(pool, new Set(exclude)), source: 'local', total: pool.length };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export async function fetchDailyPuzzle(): Promise<{ puzzle: Puzzle; date: string; source: 'api' | 'local' }> {
  const date = localDateKey();
  if (API_URL) {
    try {
      const data = await apiGet<{ puzzle: Puzzle; date: string }>('/api/puzzles/daily');
      if (data?.puzzle) return { puzzle: data.puzzle, date: data.date ?? date, source: 'api' };
    } catch {
      // offline fallback below
    }
  }
  const lite = await loadLitePuzzles();
  const index = hashString(`chessyfy-${date}`) % lite.length;
  return { puzzle: lite[index], date, source: 'local' };
}

export async function fetchMeta(): Promise<MetaResponse> {
  if (API_URL) {
    try {
      const data = await apiGet<Omit<MetaResponse, 'source'>>('/api/meta');
      return { ...data, source: 'api' };
    } catch {
      // fall through
    }
  }
  const lite = await loadLitePuzzles();
  const levels: Record<string, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  const themes: Record<string, number> = {};
  for (const group of PUZZLE_THEME_GROUPS) themes[group.id] = 0;
  for (const puzzle of lite) {
    if (puzzle.rating < 1200) levels.easy += 1;
    else if (puzzle.rating < 1600) levels.medium += 1;
    else if (puzzle.rating < 2000) levels.hard += 1;
    else levels.expert += 1;
    for (const group of PUZZLE_THEME_GROUPS) {
      if (group.themes.length === 0 || puzzle.themes.some((t) => group.themes.includes(t))) themes[group.id] += 1;
    }
  }
  return { total: lite.length, levels, themes, source: 'local' };
}

export async function fetchLeaderboard(mode: 'rush' | 'rating'): Promise<LeaderboardResponse> {
  if (API_URL) {
    try {
      const data = await apiGet<{ mode: 'rush' | 'rating'; entries: LeaderboardEntry[] }>(`/api/leaderboard?mode=${mode}`);
      return { ...data, source: 'api' };
    } catch {
      // offline fallback
    }
  }
  return { mode, entries: LOCAL_LEADERBOARD[mode], source: 'local' };
}

export async function submitScore(payload: {
  name: string;
  score: number;
  solved: number;
  mode: 'rush' | 'rating';
}): Promise<{ entry: LeaderboardEntry; entries: LeaderboardEntry[]; source: 'api' | 'local' }> {
  if (API_URL) {
    try {
      const response = await fetchWithTimeout(`${API_URL}/api/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        const data = (await response.json()) as { entry: LeaderboardEntry; entries: LeaderboardEntry[] };
        return { ...data, source: 'api' };
      }
    } catch {
      // offline fallback
    }
  }
  const entry: LeaderboardEntry = {
    id: `local-${Date.now()}`,
    name: payload.name.slice(0, 20) || 'Гость',
    score: payload.score,
    solved: payload.solved,
    mode: payload.mode,
    createdAt: new Date().toISOString(),
  };
  const entries = [...LOCAL_LEADERBOARD[payload.mode], entry]
    .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
    .slice(0, 20);
  LOCAL_LEADERBOARD[payload.mode] = entries;
  return { entry, entries, source: 'local' };
}
