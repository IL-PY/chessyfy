import { createApp } from './app.js';
import { createRealtimeServer } from './realtime.js';
import { createStore } from './store.js';
import { createUserStore } from './userStore.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

const store = createStore();
const userStore = createUserStore({ storageDir: store.storageDir });
const app = createApp(store, userStore);

const server = app.listen(port, host, () => {
  console.log(`[chessyfy-api] listening on http://${host}:${port} — ${store.puzzles.length} puzzles loaded`);
});

const realtime = createRealtimeServer({ server, userStore });

function shutdown(signal) {
  console.log(`[chessyfy-api] ${signal} received, shutting down`);
  try {
    realtime.wss.close();
  } catch {
    // ignore
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
