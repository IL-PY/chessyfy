import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', 'data');

/** Theme groups — keep in sync with frontend/src/data/puzzleThemes.ts. */
export const THEME_GROUPS = {
  mate1: ['mateIn1', 'oneMove'],
  mate2: ['mateIn2'],
  mate3: ['mateIn3', 'mateIn4', 'mateIn5'],
  fork: ['fork'],
  pin: ['pin'],
  discovered: ['discoveredAttack', 'xRayAttack', 'doubleCheck'],
  deflection: ['deflection', 'attraction', 'decoy'],
  sacrifice: ['sacrifice'],
  quiet: ['quietMove', 'defensiveMove', 'zugzwang'],
  backrank: ['backRankMate'],
  smothered: ['smotheredMate'],
  promotion: ['promotion', 'underPromotion', 'advancedPawn'],
  endgame: ['endgame', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'pawnlessEndgame', 'queenRookEndgame'],
  opening: ['opening'],
  attack: ['kingsideAttack', 'queensideAttack', 'exposedKing', 'attackingF2F7'],
  defender: ['capturingDefender', 'removingTheDefender', 'trappedPiece', 'hangingPiece', 'interference', 'clearance', 'intermezzo'],
  skewer: ['skewer'],
  trapped: ['trappedPiece', 'hangingPiece'],
  intermezzo: ['intermezzo'],
  'discovered-check': ['discoveredCheck'],
  defense: ['defensiveMove'],
  'mate-patterns': ['operaMate', 'pillsburysMate', 'epauletteMate', 'arabianMate', 'anastasiaMate', 'bodenMate', 'cornerMate', 'hookMate', 'swallowstailMate'],
  special: ['enPassant', 'castling', 'underPromotion'],
};

export const LEVELS = {
  easy: [0, 1199],
  medium: [1200, 1599],
  hard: [1600, 1999],
  expert: [2000, 4000],
  mix: [0, 4000],
};

const SEED_LEADERBOARD = {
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

function fnv1a(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function sortEntries(entries) {
  return entries
    .slice()
    .sort((a, b) => b.score - a.score || String(a.createdAt).localeCompare(String(b.createdAt)))
    .slice(0, 100);
}

function sanitizeName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

export function createStore(options = {}) {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const storageDir = options.storageDir ?? process.env.STORAGE_DIR ?? dataDir;
  const puzzlesFile = path.join(dataDir, 'puzzles.json');
  const statsFile = path.join(dataDir, 'puzzle-stats.json');
  const leaderboardFile = path.join(storageDir, 'leaderboard.runtime.json');

  if (!fs.existsSync(puzzlesFile)) {
    throw new Error(`Puzzle database not found at ${puzzlesFile}. Run scripts/build_puzzles.py first.`);
  }

  const puzzles = JSON.parse(fs.readFileSync(puzzlesFile, 'utf-8'));
  const stats = fs.existsSync(statsFile) ? JSON.parse(fs.readFileSync(statsFile, 'utf-8')) : {};
  const byId = new Map(puzzles.map((puzzle) => [puzzle.id, puzzle]));
  const filterCache = new Map();
  const startedAt = new Date().toISOString();

  // Operational escape hatch: set RESET_LEADERBOARD=1 for a single boot to
  // drop the persisted leaderboard and fall back to the seed entries.
  if (process.env.RESET_LEADERBOARD === '1') {
    try {
      fs.rmSync(leaderboardFile, { force: true });
      console.warn('[chessyfy-api] RESET_LEADERBOARD=1 — persisted leaderboard removed');
    } catch (error) {
      console.warn('[chessyfy-api] Could not reset leaderboard:', error.message);
    }
  }

  let leaderboard = structuredClone(SEED_LEADERBOARD);
  try {
    if (fs.existsSync(leaderboardFile)) {
      const stored = JSON.parse(fs.readFileSync(leaderboardFile, 'utf-8'));
      if (stored && Array.isArray(stored.rush) && Array.isArray(stored.rating)) {
        leaderboard = { rush: sortEntries(stored.rush), rating: sortEntries(stored.rating) };
      }
    }
  } catch {
    leaderboard = structuredClone(SEED_LEADERBOARD);
  }

  function persistLeaderboard() {
    try {
      fs.mkdirSync(path.dirname(leaderboardFile), { recursive: true });
      const tmp = `${leaderboardFile}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(leaderboard));
      fs.renameSync(tmp, leaderboardFile);
    } catch (error) {
      console.warn('[chessyfy-api] Could not persist leaderboard:', error.message);
    }
  }

  function getPool(theme, level) {
    const safeTheme = Object.hasOwn(THEME_GROUPS, theme) ? theme : 'all';
    const safeLevel = Object.hasOwn(LEVELS, level) ? level : 'mix';
    const key = `${safeTheme}|${safeLevel}`;
    if (filterCache.has(key)) return filterCache.get(key);

    const wanted = THEME_GROUPS[safeTheme] ?? [];
    const [min, max] = LEVELS[safeLevel];
    const pool = puzzles.filter((puzzle) => {
      if (puzzle.rating < min || puzzle.rating > max) return false;
      if (wanted.length === 0) return true;
      return puzzle.themes.some((themeName) => wanted.includes(themeName));
    });
    filterCache.set(key, pool);
    return pool;
  }

  function getNextPuzzle({ theme = 'all', level = 'mix', exclude = [] } = {}) {
    const pool = getPool(theme, level);
    const excluded = new Set(exclude);
    let candidates = pool.filter((puzzle) => !excluded.has(puzzle.id));
    if (candidates.length === 0) candidates = pool;
    if (candidates.length === 0) candidates = puzzles;
    const puzzle = candidates[Math.floor(Math.random() * candidates.length)];
    return { puzzle, total: pool.length };
  }

  function getPuzzleById(id) {
    return byId.get(id) ?? null;
  }

  function listPuzzles({ theme = 'all', level = 'mix', limit = 20, offset = 0 } = {}) {
    const pool = getPool(theme, level);
    const safeLimit = Math.max(1, Math.min(100, Number.isFinite(limit) ? Math.trunc(limit) : 20));
    const safeOffset = Math.max(0, Number.isFinite(offset) ? Math.trunc(offset) : 0);
    return { total: pool.length, limit: safeLimit, offset: safeOffset, items: pool.slice(safeOffset, safeOffset + safeLimit) };
  }

  function getDailyPuzzle(dateString) {
    const date = dateString ?? new Date().toISOString().slice(0, 10);
    // Pick from a rating-balanced slice so the daily puzzle is always interesting.
    const pool = puzzles.filter((puzzle) => puzzle.rating >= 1100 && puzzle.rating <= 2100);
    const source = pool.length > 0 ? pool : puzzles;
    const index = fnv1a(`chessyfy-daily-${date}`) % source.length;
    return { puzzle: source[index], date, number: index + 1 };
  }

  function getMeta() {
    const levels = { easy: 0, medium: 0, hard: 0, expert: 0 };
    const themes = {};
    for (const group of Object.keys(THEME_GROUPS)) themes[group] = 0;
    for (const group of Object.keys(THEME_GROUPS)) themes.all = puzzles.length;
    for (const puzzle of puzzles) {
      if (puzzle.rating < 1200) levels.easy += 1;
      else if (puzzle.rating < 1600) levels.medium += 1;
      else if (puzzle.rating < 2000) levels.hard += 1;
      else levels.expert += 1;
      for (const [group, wanted] of Object.entries(THEME_GROUPS)) {
        if (puzzle.themes.some((themeName) => wanted.includes(themeName))) themes[group] += 1;
      }
    }
    return {
      total: puzzles.length,
      levels,
      themes,
      ratings: stats.ratings ?? null,
      source: 'api',
      updatedAt: startedAt,
    };
  }

  function getLeaderboard(mode = 'rush') {
    const safeMode = mode === 'rating' ? 'rating' : 'rush';
    return { mode: safeMode, entries: sortEntries(leaderboard[safeMode]).slice(0, 20) };
  }

  function addScore(payload) {
    const mode = payload?.mode === 'rating' ? 'rating' : 'rush';
    const name = sanitizeName(payload?.name) || 'Гость';
    const rawScore = Number(payload?.score);
    const rawSolved = Number(payload?.solved);
    if (!Number.isFinite(rawScore) || rawScore < 0) {
      return { error: 'Поле score должно быть неотрицательным числом' };
    }
    const maxScore = mode === 'rush' ? 500 : 4000;
    const score = Math.max(0, Math.min(maxScore, Math.round(rawScore)));
    const solved = Number.isFinite(rawSolved) ? Math.max(0, Math.min(1_000_000, Math.round(rawSolved))) : 0;
    const entry = {
      id: randomUUID(),
      name,
      score,
      solved,
      mode,
      createdAt: new Date().toISOString(),
    };
    leaderboard[mode] = sortEntries([...leaderboard[mode], entry]).slice(0, 200);
    persistLeaderboard();
    return { entry, entries: getLeaderboard(mode).entries };
  }

  return {
    dataDir,
    storageDir,
    leaderboardFile,
    puzzles,
    getPool,
    getNextPuzzle,
    getPuzzleById,
    listPuzzles,
    getDailyPuzzle,
    getMeta,
    getLeaderboard,
    addScore,
  };
}
