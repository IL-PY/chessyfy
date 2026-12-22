function bearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

export function registerAuthRoutes(app, userStore) {
  if (!userStore) return;

  const requireAuth = (req, res, next) => {
    const token = bearerToken(req);
    const user = userStore.getUserByToken(token);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    req.user = user;
    req.authToken = token;
    next();
  };

  app.post('/api/auth/register', (req, res) => {
    const result = userStore.register(req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/auth/login', (req, res) => {
    const result = userStore.login(req.body ?? {});
    if (result.error) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/auth/logout', (req, res) => {
    userStore.logout(bearerToken(req));
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ user: userStore.getPublicUserById(req.user.id) });
  });

  app.patch('/api/profile', requireAuth, (req, res) => {
    const result = userStore.updateProfile(req.user.id, req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/auth/password', requireAuth, (req, res) => {
    const result = userStore.changePassword(req.user.id, req.authToken, req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/profile/sync', requireAuth, (req, res) => {
    const result = userStore.syncProgress(req.user.id, req.body?.progress ?? req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/games', requireAuth, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ games: userStore.getGames(req.user.id) });
  });

  app.post('/api/games', requireAuth, (req, res) => {
    const result = userStore.addGame(req.user.id, req.body?.game ?? req.body ?? {});
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.get('/api/games/:id', requireAuth, (req, res) => {
    const game = userStore.getGame(req.user.id, req.params.id);
    if (!game) {
      res.status(404).json({ error: 'Партия не найдена' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.json({ game });
  });

  app.post('/api/games/:id/analysis', requireAuth, (req, res) => {
    const result = userStore.saveAnalysis(req.user.id, req.params.id, req.body?.analysis ?? req.body ?? null);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });
}
