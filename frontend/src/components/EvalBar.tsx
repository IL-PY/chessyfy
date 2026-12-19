import { evalToWhiteProbability, formatEval } from '../lib/engine';

interface EvalBarProps {
  evalCp: number;
  /** True when the board is flipped (black at the bottom). */
  flipped: boolean;
}

export function EvalBar({ evalCp, flipped }: EvalBarProps) {
  const prob = evalToWhiteProbability(evalCp);
  const label = `Оценка позиции: ${formatEval(evalCp)}`;
  return (
    <div className={`eval-bar ${flipped ? 'is-flipped' : ''}`} title={label} aria-label={label}>
      <div className="eval-bar__black" style={{ height: `${(1 - prob) * 100}%` }} />
      <div className="eval-bar__white" style={{ height: `${prob * 100}%` }} />
      <span className="eval-bar__mid" />
    </div>
  );
}
