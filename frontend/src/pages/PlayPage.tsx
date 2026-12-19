import { useState } from 'react';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { GameOverDialog } from '../components/GameOverDialog';
import { PlayHud } from '../components/PlayHud';
import { PromotionDialog } from '../components/PromotionDialog';
import { SetupDialog } from '../components/SetupDialog';
import { useGameRuntime } from '../hooks/useGameRuntime';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';

/**
 * Board-only view: the chessboard is centered on screen and nothing sits below
 * it. Move list, clocks, hints and setup live in the separate "Партия" hub.
 */
export function PlayPage() {
  useGameRuntime();
  const [setupOpen, setSetupOpen] = useState(false);
  const showEval = useSettings((s) => s.showEval);

  const snap = useGame((s) => s.snap);
  const config = useGame((s) => s.config);
  const playerColor = useGame((s) => s.playerColor);
  const orientation = useGame((s) => s.orientation);
  const phase = useGame((s) => s.phase);
  const endOverride = useGame((s) => s.endOverride);
  const gameId = useGame((s) => s.gameId);
  const selected = useGame((s) => s.selected);
  const legalTargets = useGame((s) => s.legalTargets);
  const hint = useGame((s) => s.hint);
  const promotion = useGame((s) => s.promotion);
  const thinking = useGame((s) => s.thinking);
  const shake = useGame((s) => s.shake);
  const evalCp = useGame((s) => s.evalCp);
  const selectSquare = useGame((s) => s.selectSquare);
  const dropMove = useGame((s) => s.dropMove);

  const over = phase === 'over' || snap.status.over || endOverride !== null;
  const canAct =
    phase === 'playing' &&
    !over &&
    !thinking &&
    promotion === null &&
    (config.mode === 'local' || snap.turn === playerColor);

  return (
    <div className="play-stage">
      <div className="play-stage__inner">
        <PlayHud />
        <div className={`board-with-eval ${showEval ? '' : 'board-with-eval--off'}`}>
          {showEval && <EvalBar evalCp={evalCp} flipped={orientation === 'b'} />}
          <div className="play-board-wrap">
            <Board
              fen={snap.fen}
              orientation={orientation}
              lastMove={snap.lastMove}
              selected={selected}
              legalTargets={legalTargets}
              onSquareClick={selectSquare}
              onDrop={dropMove}
              movableColor={canAct ? snap.turn : null}
              interactive={canAct}
              hint={hint}
              resetKey={`game-${gameId}`}
              size="fluid"
              shake={shake}
              ariaLabel="Доска текущей партии"
            />
          </div>
        </div>
      </div>

      <PromotionDialog />
      <GameOverDialog onOpenSetup={() => setSetupOpen(true)} />
      <SetupDialog open={setupOpen} onClose={() => setSetupOpen(false)} />
    </div>
  );
}
