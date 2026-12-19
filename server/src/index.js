import { createApp } from './app.js';
import { createStore } from './store.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

const store = createStore();
const app = createApp(store);

const server = app.listen(port, host, () => {
  console.log(`[chessyfy-api] listening on http://${host}:${port} — ${store.puzzles.length} puzzles loaded`);
});

function shutdown(signal) {
  console.log(`[chessyfy-api] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
