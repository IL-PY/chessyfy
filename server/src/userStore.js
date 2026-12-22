import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_STATS = {
  gamesPlayed: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  onlineGames: 0,
  onlineWins: 0,
  onlineRating: 1200,
  puzzlesSolved: 0,
  puzzlesFailed: 0,
  puzzleRating: 1200,
  currentStreak: 0,
  bestStreak: 0,
  rushBest: 0,
  rushGames: 0,
  openingsDone: 0,
  tacticsDone: 0,
  brilliantMoves: 0,
  analysesCount: 0,
  activity: {},
  ratingHistory: [],
};

const MAX_GAMES = 60;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME_RE = /^[\p{L}\p{N}_-]{3,20}$/u;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const LOOK_GLYPHS = [
  '',
  '♔',
  '♕',
  '♖',
  '♗',
  '♘',
  '♙',
  '♟',
  '♞',
  '♝',
  '♜',
  '♛',
  '♚',
  '👑',
  '🔥',
  '💎',
  '⚡',
  '🐎',
  '🦊',
  '🐺',
  '🦁',
  '🎯',
  '🧠',
];
const LOOK_AVATAR_COLORS = ['violet', 'ocean', 'sunset', 'emerald', 'gold', 'rose', 'cyan', 'mono'];
const LOOK_AVATAR_FRAMES = ['none', 'ring', 'glow', 'gold', 'neon'];
const LOOK_BANNERS = ['amethyst', 'ocean', 'sunset', 'forest', 'gold', 'midnight', 'aurora'];
const LOOK_ACCENTS = ['violet', 'cyan', 'gold', 'emerald', 'rose', 'orange'];
const LOOK_TITLES = [
  'default',
  'debutant',
  'tactician',
  'strategist',
  'master',
  'grandmaster',
  'legend',
  'brilliant',
  'marathon',
  'online-fighter',
  'coach',
  'collector',
];
const DEFAULT_LOOK = {
  avatarGlyph: '',
  avatarColor: 'violet',
  avatarFrame: 'ring',
  banner: 'amethyst',
  accent: 'violet',
  title: 'default',
};

function sanitizeLook(input, base = DEFAULT_LOOK) {
  const source = input && typeof input === 'object' ? input : {};
  const fallback = base && typeof base === 'object' ? { ...DEFAULT_LOOK, ...base } : DEFAULT_LOOK;
  const pick = (value, allowed, previous) => (allowed.includes(value) ? value : previous);
  return {
    avatarGlyph: pick(source.avatarGlyph, LOOK_GLYPHS, fallback.avatarGlyph),
    avatarColor: pick(source.avatarColor, LOOK_AVATAR_COLORS, fallback.avatarColor),
    avatarFrame: pick(source.avatarFrame, LOOK_AVATAR_FRAMES, fallback.avatarFrame),
    banner: pick(source.banner, LOOK_BANNERS, fallback.banner),
    accent: pick(source.accent, LOOK_ACCENTS, fallback.accent),
    title: pick(source.title, LOOK_TITLES, fallback.title),
  };
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function sanitizeText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHex) {
  try {
    const actual = Buffer.from(hashPassword(password, salt), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function mergeStats(base, patch) {
  const next = { ...DEFAULT_STATS, ...base, activity: { ...(base.activity ?? {}) }, ratingHistory: [...(base.ratingHistory ?? [])] };
  if (!patch || typeof patch !== 'object') return next;
  const counters = [
    'gamesPlayed',
    'wins',
    'draws',
    'losses',
    'onlineGames',
    'onlineWins',
    'puzzlesSolved',
    'puzzlesFailed',
    'rushBest',
    'rushGames',
    'openingsDone',
    'tacticsDone',
    'brilliantMoves',
    'analysesCount',
  ];
  for (const key of counters) {
    if (patch[key] !== undefined) next[key] = Math.max(next[key] ?? 0, clampInt(patch[key], 0, 10_000_000, 0));
  }
  if (patch.onlineRating !== undefined) next.onlineRating = clampInt(patch.onlineRating, 600, 3200, next.onlineRating);
  if (patch.puzzleRating !== undefined) next.puzzleRating = clampInt(patch.puzzleRating, 600, 3200, next.puzzleRating);
  if (patch.currentStreak !== undefined) next.currentStreak = clampInt(patch.currentStreak, 0, 10_000, next.currentStreak);
  if (patch.bestStreak !== undefined) next.bestStreak = Math.max(next.bestStreak ?? 0, clampInt(patch.bestStreak, 0, 10_000, 0));

  if (patch.activity && typeof patch.activity === 'object') {
    for (const [date, value] of Object.entries(patch.activity).slice(-400)) {
      if (!DATE_KEY_RE.test(date)) continue;
      const count = clampInt(value, 0, 10_000, 0);
      next.activity[date] = Math.max(next.activity[date] ?? 0, count);
    }
    const keys = Object.keys(next.activity).sort();
    if (keys.length > 400) {
      for (const key of keys.slice(0, keys.length - 400)) delete next.activity[key];
    }
  }

  if (Array.isArray(patch.ratingHistory)) {
    const byDate = new Map();
    for (const entry of next.ratingHistory) {
      if (entry && DATE_KEY_RE.test(entry.date)) byDate.set(entry.date, { ...entry });
    }
    for (const entry of patch.ratingHistory.slice(-400)) {
      if (!entry || !DATE_KEY_RE.test(entry.date)) continue;
      const current = byDate.get(entry.date) ?? { date: entry.date };
      if (entry.puzzle !== undefined) current.puzzle = clampInt(entry.puzzle, 600, 3200, current.puzzle ?? 1200);
      if (entry.online !== undefined) current.online = clampInt(entry.online, 600, 3200, current.online ?? 1200);
      byDate.set(entry.date, current);
    }
    next.ratingHistory = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-400);
  }
  return next;
}

function sanitizeMoves(moves) {
  if (!Array.isArray(moves)) return [];
  return moves.slice(0, 600).map((move) => ({
    san: sanitizeText(move?.san, 16),
    from: sanitizeText(move?.from, 2),
    to: sanitizeText(move?.to, 2),
    promotion: move?.promotion ? sanitizeText(move.promotion, 1) : undefined,
    color: move?.color === 'b' ? 'b' : 'w',
  }));
}

function sanitizeGameRecord(input) {
  const mode = ['bot', 'local', 'online'].includes(input?.mode) ? input.mode : 'local';
  const result = ['win', 'draw', 'loss'].includes(input?.result) ? input.result : 'draw';
  const playerColor = input?.playerColor === 'b' ? 'b' : 'w';
  return {
    id: typeof input?.id === 'string' && input.id.length > 0 && input.id.length < 80 ? input.id : randomUUID(),
    mode,
    opponent: sanitizeText(input?.opponent, 40) || (mode === 'online' ? 'Соперник' : mode === 'bot' ? 'Бот' : 'Локальная игра'),
    playerColor,
    result,
    reason: sanitizeText(input?.reason, 80),
    pgn: typeof input?.pgn === 'string' ? input.pgn.slice(0, 120_000) : '',
    initialFen: typeof input?.initialFen === 'string' ? input.initialFen.slice(0, 120) : undefined,
    finalFen: typeof input?.finalFen === 'string' ? input.finalFen.slice(0, 120) : '',
    moves: sanitizeMoves(input?.moves),
    createdAt: Number.isFinite(Date.parse(input?.createdAt ?? '')) ? new Date(input.createdAt).toISOString() : new Date().toISOString(),
  };
}

export function createUserStore(options = {}) {
  const storageDir = options.storageDir ?? process.env.STORAGE_DIR ?? path.resolve(process.cwd(), 'data');
  const file = path.join(storageDir, 'users.runtime.json');

  let state = { users: [], sessions: {} };
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (parsed && Array.isArray(parsed.users)) {
        state = { users: parsed.users, sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {} };
      }
    }
  } catch (error) {
    console.warn('[chessyfy-users] Could not read users file, starting fresh:', error.message);
  }

  for (const user of state.users) {
    user.stats = mergeStats(user.stats, null);
    if (!Array.isArray(user.games)) user.games = [];
    user.look = sanitizeLook(user.look);
  }

  function persist() {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, file);
    } catch (error) {
      console.warn('[chessyfy-users] Could not persist users:', error.message);
    }
  }

  function publicUser(user, { includeGames = true } = {}) {
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      createdAt: user.createdAt,
      look: sanitizeLook(user.look),
      stats: user.stats,
      games: includeGames
        ? user.games
            .slice()
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
            .map(({ analysis, ...game }) => ({ ...game, hasAnalysis: Boolean(analysis) }))
        : [],
    };
  }

  function createSession(userId) {
    const token = randomBytes(32).toString('hex');
    state.sessions[token] = { userId, createdAt: Date.now() };
    persist();
    return token;
  }

  function findByUsername(username) {
    const lower = String(username ?? '').trim().toLowerCase();
    return state.users.find((user) => user.usernameLower === lower) ?? null;
  }

  function getUserByToken(token) {
    if (!token || typeof token !== 'string') return null;
    const session = state.sessions[token];
    if (!session) return null;
    if (Date.now() - session.createdAt > SESSION_TTL_MS) {
      delete state.sessions[token];
      persist();
      return null;
    }
    return state.users.find((user) => user.id === session.userId) ?? null;
  }

  function register({ username, password, displayName } = {}) {
    const cleanUsername = String(username ?? '').trim();
    if (!USERNAME_RE.test(cleanUsername)) {
      return { error: 'Имя пользователя: 3–20 символов, буквы, цифры, _ или -' };
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
      return { error: 'Пароль должен быть от 6 до 72 символов' };
    }
    if (findByUsername(cleanUsername)) {
      return { error: 'Это имя уже занято' };
    }
    const salt = randomBytes(16).toString('hex');
    const user = {
      id: randomUUID(),
      username: cleanUsername,
      usernameLower: cleanUsername.toLowerCase(),
      displayName: sanitizeText(displayName, 30) || cleanUsername,
      salt,
      passwordHash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
      look: sanitizeLook(DEFAULT_LOOK),
      stats: mergeStats(DEFAULT_STATS, null),
      games: [],
    };
    state.users.push(user);
    const token = createSession(user.id);
    return { token, user: publicUser(user) };
  }

  function login({ username, password } = {}) {
    const user = findByUsername(username);
    if (!user || typeof password !== 'string' || !verifyPassword(password, user.salt, user.passwordHash)) {
      return { error: 'Неверное имя пользователя или пароль' };
    }
    const token = createSession(user.id);
    return { token, user: publicUser(user) };
  }

  function logout(token) {
    if (token && state.sessions[token]) {
      delete state.sessions[token];
      persist();
    }
    return { ok: true };
  }

  function updateProfile(userId, patch = {}) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return { error: 'Пользователь не найден' };
    if (patch.displayName !== undefined) {
      const name = sanitizeText(patch.displayName, 30);
      if (name.length < 2) return { error: 'Имя слишком короткое' };
      user.displayName = name;
    }
    if (patch.look !== undefined) {
      user.look = sanitizeLook(patch.look, user.look);
    }
    persist();
    return { user: publicUser(user) };
  }

  function changePassword(userId, currentToken, { currentPassword, newPassword } = {}) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return { error: 'Пользователь не найден' };
    if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.salt, user.passwordHash)) {
      return { error: 'Текущий пароль указан неверно' };
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 72) {
      return { error: 'Новый пароль должен быть от 6 до 72 символов' };
    }
    if (newPassword === currentPassword) {
      return { error: 'Новый пароль должен отличаться от текущего' };
    }
    const salt = randomBytes(16).toString('hex');
    user.salt = salt;
    user.passwordHash = hashPassword(newPassword, salt);
    // Keep the current session alive and sign out every other device.
    for (const [token, session] of Object.entries(state.sessions)) {
      if (session.userId === user.id && token !== currentToken) delete state.sessions[token];
    }
    persist();
    return { ok: true, user: publicUser(user) };
  }

  function syncProgress(userId, snapshot = {}) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return { error: 'Пользователь не найден' };
    user.stats = mergeStats(user.stats, snapshot);
    persist();
    return { user: publicUser(user) };
  }

  function addGame(userId, gameInput) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return { error: 'Пользователь не найден' };
    const game = sanitizeGameRecord({ ...gameInput, id: gameInput?.id ?? randomUUID() });
    if (user.games.some((item) => item.id === game.id)) {
      return { game: user.games.find((item) => item.id === game.id), user: publicUser(user) };
    }
    user.games.unshift(game);
    if (user.games.length > MAX_GAMES) user.games.length = MAX_GAMES;
    persist();
    return { game, user: publicUser(user) };
  }

  function getGame(userId, gameId) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return null;
    return user.games.find((item) => item.id === gameId) ?? null;
  }

  function saveAnalysis(userId, gameId, analysis) {
    const user = state.users.find((item) => item.id === userId);
    if (!user) return { error: 'Пользователь не найден' };
    const game = user.games.find((item) => item.id === gameId);
    if (!game) return { error: 'Партия не найдена' };
    if (!analysis || typeof analysis !== 'object' || !Array.isArray(analysis.moves)) {
      return { error: 'Некорректный формат разбора' };
    }
    const isFirst = !game.analysis;
    game.analysis = analysis;
    if (isFirst) user.stats.analysesCount = (user.stats.analysesCount ?? 0) + 1;
    let brilliant = 0;
    for (const item of user.games) {
      if (item.analysis && item.analysis.summary) {
        const side = item.playerColor === 'b' ? 'black' : 'white';
        brilliant += clampInt(item.analysis.summary?.[side]?.brilliant ?? 0, 0, 1000, 0);
      }
    }
    user.stats.brilliantMoves = Math.max(user.stats.brilliantMoves ?? 0, brilliant);
    persist();
    return { game, user: publicUser(user) };
  }

  function updateOnlineStats(user, opponentRating, score, dateKey) {
    const stats = user.stats;
    const expected = 1 / (1 + 10 ** ((opponentRating - stats.onlineRating) / 400));
    stats.onlineRating = Math.max(600, Math.min(3200, Math.round(stats.onlineRating + 24 * (score - expected))));
    stats.gamesPlayed += 1;
    stats.onlineGames += 1;
    if (score === 1) {
      stats.wins += 1;
      stats.onlineWins += 1;
    } else if (score === 0) {
      stats.losses += 1;
    } else {
      stats.draws += 1;
    }
    stats.activity = { ...(stats.activity ?? {}) };
    stats.activity[dateKey] = (stats.activity[dateKey] ?? 0) + 1;
    const history = new Map((stats.ratingHistory ?? []).map((entry) => [entry.date, { ...entry }]));
    const current = history.get(dateKey) ?? { date: dateKey };
    current.online = stats.onlineRating;
    history.set(dateKey, current);
    stats.ratingHistory = [...history.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-400);
  }

  function recordOnlineGame({
    whiteUserId,
    blackUserId,
    whiteName,
    blackName,
    pgn,
    moves,
    finalFen,
    result,
    reason,
  }) {
    const white = state.users.find((item) => item.id === whiteUserId);
    const black = state.users.find((item) => item.id === blackUserId);
    if (!white || !black) return null;
    const now = new Date().toISOString();
    const dateKey = now.slice(0, 10);
    const whiteScore = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
    const blackScore = 1 - whiteScore;
    const whiteRatingBefore = white.stats.onlineRating;
    const blackRatingBefore = black.stats.onlineRating;
    updateOnlineStats(white, blackRatingBefore, whiteScore, dateKey);
    updateOnlineStats(black, whiteRatingBefore, blackScore, dateKey);
    const common = {
      mode: 'online',
      pgn: typeof pgn === 'string' ? pgn.slice(0, 120_000) : '',
      finalFen: typeof finalFen === 'string' ? finalFen.slice(0, 120) : '',
      moves: sanitizeMoves(moves),
      reason: sanitizeText(reason, 80),
      createdAt: now,
    };
    const whiteGame = {
      ...common,
      id: randomUUID(),
      opponent: black.displayName || blackName || black.username,
      playerColor: 'w',
      result: result === '1-0' ? 'win' : result === '0-1' ? 'loss' : 'draw',
    };
    const blackGame = {
      ...common,
      id: randomUUID(),
      opponent: white.displayName || whiteName || white.username,
      playerColor: 'b',
      result: result === '0-1' ? 'win' : result === '1-0' ? 'loss' : 'draw',
    };
    white.games.unshift(whiteGame);
    black.games.unshift(blackGame);
    if (white.games.length > MAX_GAMES) white.games.length = MAX_GAMES;
    if (black.games.length > MAX_GAMES) black.games.length = MAX_GAMES;
    persist();
    return {
      whiteGame,
      blackGame,
      white: publicUser(white),
      black: publicUser(black),
    };
  }

  return {
    file,
    defaultStats: DEFAULT_STATS,
    register,
    login,
    logout,
    getUserByToken,
    getPublicUserById: (id) => publicUser(state.users.find((user) => user.id === id) ?? null),
    updateProfile,
    changePassword,
    syncProgress,
    addGame,
    getGame,
    getGames: (userId) => {
      const user = state.users.find((item) => item.id === userId);
      return user ? publicUser(user).games : [];
    },
    saveAnalysis,
    recordOnlineGame,
  };
}
