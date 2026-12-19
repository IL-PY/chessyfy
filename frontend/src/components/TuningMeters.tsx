import type { BotTuning } from '../types';

interface TuningMetersProps {
  tuning: BotTuning;
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Visual breakdown of the engine parameters a bot plays with. */
export function TuningMeters({ tuning }: TuningMetersProps) {
  const rows = [
    { key: 'depth', label: 'Глубина расчёта', value: `${tuning.depth} / 5`, ratio: (tuning.depth - 1) / 4 },
    {
      key: 'time',
      label: 'Время на ход',
      value: tuning.timeMs >= 1000 ? `${(tuning.timeMs / 1000).toFixed(2)} с` : `${tuning.timeMs} мс`,
      ratio: (tuning.timeMs - 100) / 2900,
    },
    { key: 'random', label: 'Случайность', value: pct(tuning.randomness), ratio: tuning.randomness },
    { key: 'blunder', label: 'Зевки', value: pct(tuning.blunderChance), ratio: tuning.blunderChance / 0.5 },
    { key: 'aggr', label: 'Агрессия', value: pct(tuning.aggression), ratio: tuning.aggression },
  ];

  return (
    <div className="tuning-meters">
      {rows.map((row) => (
        <div key={row.key} className="tuning-meter">
          <span className="tuning-meter__label">{row.label}</span>
          <span className="tuning-meter__track" aria-hidden="true">
            <span
              className="tuning-meter__fill"
              style={{ width: `${Math.max(4, Math.min(100, row.ratio * 100))}%` }}
            />
          </span>
          <span className="tuning-meter__value">{row.value}</span>
        </div>
      ))}
    </div>
  );
}
