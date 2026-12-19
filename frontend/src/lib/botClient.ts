import { findBestMove, type EngineOptions, type EngineResult } from './engine';

interface Pending {
  resolve: (result: EngineResult | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

let worker: Worker | null = null;
let sequence = 0;
const pending = new Map<number, Pending>();

function fallbackCompute(fen: string, options: EngineOptions, resolve: (result: EngineResult | null) => void): void {
  setTimeout(() => {
    try {
      resolve(findBestMove(fen, options));
    } catch {
      resolve(null);
    }
  }, 60);
}

function ensureWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('../workers/bot.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{ id: number; result?: EngineResult | null; error?: string }>) => {
      const { id, result, error } = event.data;
      const item = pending.get(id);
      if (!item) return;
      pending.delete(id);
      clearTimeout(item.timer);
      if (error) item.resolve(null);
      else item.resolve(result ?? null);
    };
    worker.onerror = () => {
      for (const [, item] of pending) {
        clearTimeout(item.timer);
        item.resolve(null);
      }
      pending.clear();
      worker?.terminate();
      worker = null;
    };
    return worker;
  } catch {
    worker = null;
    return null;
  }
}

/**
 * Runs the chess engine in a Web Worker so the interface never freezes.
 * If workers are unavailable, computes on the main thread as a graceful fallback.
 */
export function requestBotMove(fen: string, options: EngineOptions): Promise<EngineResult | null> {
  return new Promise((resolve) => {
    const instance = ensureWorker();
    if (!instance) {
      fallbackCompute(fen, options, resolve);
      return;
    }
    sequence += 1;
    const id = sequence;
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      fallbackCompute(fen, options, resolve);
    }, options.timeMs + 4500);
    pending.set(id, { resolve, timer });
    try {
      instance.postMessage({ id, fen, options });
    } catch {
      pending.delete(id);
      clearTimeout(timer);
      fallbackCompute(fen, options, resolve);
    }
  });
}

export function warmUpBot(): void {
  ensureWorker();
}
