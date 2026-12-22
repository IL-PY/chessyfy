import cors from 'cors';
import express from 'express';
import { registerAuthRoutes } from './authRoutes.js';

const ALLOWED_THEMES = new Set([
  'all',
  'mate1',
  'mate2',
  'mate3',
  'fork',
  'pin',
  'discovered',
  'deflection',
  'sacrifice',
  'quiet',
  'backrank',
  'smothered',
  'promotion',
  'endgame',
  'opening',
  'attack',
  'defender',
  'skewer',
  'trapped',
  'intermezzo',
  'discovered-check',
  'defense',
  'mate-patterns',
  'special',
]);
const ALLOWED_LEVELS = new Set(['easy', 'medium', 'hard', 'expert', 'mix']);

export function createApp(store, userStore = null) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((value) => value.trim()) : '*',
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: '512kb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'Chessyfy API',
      version: '1.0.0',
      description: 'База шахматных задач, задача дня и таблица лидеров платформы Chessyfy.',
      endpoints: {
        health: 'GET /api/health',
        meta: 'GET /api/meta',
        nextPuzzle: 'GET /api/puzzles/next?theme=all&level=mix&exclude=id1,id2',
        dailyPuzzle: 'GET /api/puzzles/daily',
        puzzleById: 'GET /api/puzzles/:id',
        listPuzzles: 'GET /api/puzzles?theme=fork&level=medium&limit=20&offset=0',
        leaderboard: 'GET /api/leaderboard?mode=rush|rating',
        submitScore: 'POST /api/leaderboard { name, score, solved, mode }',
        register: 'POST /api/auth/register { username, password, displayName }',
        login: 'POST /api/auth/login { username, password }',
        me: 'GET /api/auth/me (Bearer token)',
        games: 'GET/POST /api/games (Bearer token)',
        analysis: 'POST /api/games/:id/analysis (Bearer token)',
        websocket: 'WS /ws — онлайн-партии с друзьями',
      },
      puzzles: store.puzzles.length,
    });
  });

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      puzzles: store.puzzles.length,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/meta', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(store.getMeta());
  });

  app.get('/api/puzzles/next', (req, res) => {
    const theme = ALLOWED_THEMES.has(String(req.query.theme)) ? String(req.query.theme) : 'all';
    const level = ALLOWED_LEVELS.has(String(req.query.level)) ? String(req.query.level) : 'mix';
    const exclude = String(req.query.exclude ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(-30);
    const { puzzle, total } = store.getNextPuzzle({ theme, level, exclude });
    res.set('Cache-Control', 'no-store');
    res.json({ puzzle, total, filters: { theme, level } });
  });

  app.get('/api/puzzles/daily', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=120');
    res.json(store.getDailyPuzzle());
  });

  app.get('/api/puzzles', (req, res) => {
    const theme = ALLOWED_THEMES.has(String(req.query.theme)) ? String(req.query.theme) : 'all';
    const level = ALLOWED_LEVELS.has(String(req.query.level)) ? String(req.query.level) : 'mix';
    const limit = Number.parseInt(String(req.query.limit ?? '20'), 10);
    const offset = Number.parseInt(String(req.query.offset ?? '0'), 10);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ filters: { theme, level }, ...store.listPuzzles({ theme, level, limit, offset }) });
  });

  app.get('/api/puzzles/:id', (req, res) => {
    const puzzle = store.getPuzzleById(req.params.id);
    if (!puzzle) {
      res.status(404).json({ error: 'Задача не найдена' });
      return;
    }
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({ puzzle });
  });

  registerAuthRoutes(app, userStore);

  app.get('/api/leaderboard', (req, res) => {
    const mode = req.query.mode === 'rating' ? 'rating' : 'rush';
    res.set('Cache-Control', 'no-store');
    res.json(store.getLeaderboard(mode));
  });

  app.post('/api/leaderboard', (req, res) => {
    const result = store.addScore(req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Метод API не найден' });
  });

  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
      return;
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Слишком большой запрос' });
      return;
    }
    console.error('[chessyfy-api] Unhandled error:', error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return app;
}
