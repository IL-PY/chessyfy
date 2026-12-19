/// <reference lib="webworker" />
import { findBestMove, type EngineOptions } from '../lib/engine';

interface BotRequest {
  id: number;
  fen: string;
  options: EngineOptions;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<BotRequest>) => {
  const { id, fen, options } = event.data;
  try {
    const result = findBestMove(fen, options);
    ctx.postMessage({ id, result });
  } catch (error) {
    ctx.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
