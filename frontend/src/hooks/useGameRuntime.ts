import { useEffect } from 'react';
import { fireConfetti } from '../lib/confetti';
import { recordFinishedGame, useGame, useGameOutcome } from '../store/useGame';
import { useSettings } from '../store/useSettings';

/**
 * Connects the global game store to the mounted game view: starts the first
 * game lazily, runs the bot, ticks the clocks and records finished games.
 * Mount it once in every view that shows the ongoing game (board or hub).
 */
export function useGameRuntime(): void {
  const ensureStarted = useGame((s) => s.ensureStarted);
  const setActive = useGame((s) => s.setActive);

  useEffect(() => {
    ensureStarted();
    setActive(true);
    return () => setActive(false);
  }, [ensureStarted, setActive]);

  const phase = useGame((s) => s.phase);
  const over = useGame((s) => s.phase === 'over' || s.snap.status.over || s.endOverride !== null);
  const mode = useGame((s) => s.config.mode);
  const turn = useGame((s) => s.snap.turn);
  const fen = useGame((s) => s.snap.fen);
  const playerColor = useGame((s) => s.playerColor);
  const gameId = useGame((s) => s.gameId);
  const runBotTurn = useGame((s) => s.runBotTurn);
  const cancelBot = useGame((s) => s.cancelBot);

  /* ------------------------------- Bot turn ------------------------------- */
  useEffect(() => {
    if (phase !== 'playing' || over || mode !== 'bot' || turn === playerColor) return;
    const token = runBotTurn();
    return () => cancelBot(token);
  }, [phase, over, mode, turn, fen, playerColor, gameId, runBotTurn, cancelBot]);

  /* -------------------------------- Clocks -------------------------------- */
  const hasClock = useGame((s) => s.clocks.w !== null && s.clocks.b !== null);
  useEffect(() => {
    if (!hasClock || phase !== 'playing' || over) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      useGame.getState().tickClocks(delta);
    }, 100);
    return () => window.clearInterval(id);
  }, [hasClock, phase, over]);

  /* ------------------------------- Outcome -------------------------------- */
  const outcome = useGameOutcome();
  useEffect(() => {
    if (!outcome) return;
    const state = useGame.getState();
    const { first, win } = recordFinishedGame(state.gameId, state.config.mode, outcome);
    if (!first) return;
    if (win) {
      const s = useSettings.getState();
      if (s.confetti && !s.reduceMotion) {
        window.setTimeout(() => fireConfetti({ originY: 0.4 }), 260);
      }
    }
    state.setGameOverOpen(true);
  }, [outcome, gameId]);
}
