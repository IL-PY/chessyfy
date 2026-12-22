import { useId, type ReactNode } from 'react';

interface RatingPoint {
  date: string;
  puzzle?: number;
  online?: number;
}

function formatDate(date: string): string {
  const [, month, day] = date.split('-');
  return month && day ? `${day}.${month}` : date;
}

export function RatingChart({ points, height = 230 }: { points: RatingPoint[]; height?: number }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const sorted = points
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-40);
  const puzzle = sorted.filter((point) => typeof point.puzzle === 'number');
  const online = sorted.filter((point) => typeof point.online === 'number');

  if (puzzle.length === 0 && online.length === 0) {
    return (
      <div className="chart-empty">
        <span>Пока нет данных для графика</span>
        <em>Решите задачи или сыграйте онлайн-партию — динамика появится здесь.</em>
      </div>
    );
  }

  const W = 640;
  const H = 240;
  const pad = { left: 44, right: 16, top: 18, bottom: 34 };
  const values = [...puzzle.map((p) => p.puzzle as number), ...online.map((p) => p.online as number)];
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const min = Math.floor((rawMin - 40) / 50) * 50;
  const max = Math.ceil((rawMax + 40) / 50) * 50;
  const span = Math.max(100, max - min);
  const dates = [...new Set(sorted.map((p) => p.date))];
  const x = (date: string) => {
    const index = Math.max(0, dates.indexOf(date));
    return pad.left + (dates.length <= 1 ? (W - pad.left - pad.right) / 2 : (index / (dates.length - 1)) * (W - pad.left - pad.right));
  };
  const y = (value: number) => pad.top + (1 - (value - min) / span) * (H - pad.top - pad.bottom);

  const pathFor = (series: RatingPoint[], key: 'puzzle' | 'online') => {
    if (series.length === 0) return '';
    return series
      .map((point, index) => {
        const px = x(point.date);
        const py = y(point[key] as number);
        return `${index === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(min + span * ratio));
  const labelEvery = Math.max(1, Math.ceil(dates.length / 6));
  const puzzlePath = pathFor(puzzle, 'puzzle');
  const onlinePath = pathFor(online, 'online');
  const areaPath =
    puzzle.length > 0
      ? `${puzzlePath} L ${x(puzzle[puzzle.length - 1].date).toFixed(1)} ${H - pad.bottom} L ${x(puzzle[0].date).toFixed(1)} ${H - pad.bottom} Z`
      : '';

  return (
    <div className="chart-wrap" style={{ minHeight: height }}>
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="График рейтинга">
        <defs>
          <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--md-sys-color-primary)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--md-sys-color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={W - pad.right} y1={y(tick)} y2={y(tick)} className="chart-grid-line" />
            <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" className="chart-axis-label">
              {tick}
            </text>
          </g>
        ))}
        {dates.map((date, index) =>
          index % labelEvery === 0 || index === dates.length - 1 ? (
            <text key={date} x={x(date)} y={H - 10} textAnchor="middle" className="chart-axis-label">
              {formatDate(date)}
            </text>
          ) : null,
        )}
        {areaPath && <path d={areaPath} fill={`url(#area-${gradientId})`} />}
        {puzzlePath && <path d={puzzlePath} fill="none" stroke="var(--md-sys-color-primary)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {onlinePath && <path d={onlinePath} fill="none" stroke="var(--md-sys-color-tertiary)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="7 5" />}
        {puzzle.map((point) => (
          <circle key={`p-${point.date}`} cx={x(point.date)} cy={y(point.puzzle as number)} r="3.4" fill="var(--md-sys-color-primary)" stroke="var(--md-sys-color-surface)" strokeWidth="2">
            <title>{`${formatDate(point.date)} · задачи: ${point.puzzle}`}</title>
          </circle>
        ))}
        {online.map((point) => (
          <circle key={`o-${point.date}`} cx={x(point.date)} cy={y(point.online as number)} r="3.4" fill="var(--md-sys-color-tertiary)" stroke="var(--md-sys-color-surface)" strokeWidth="2">
            <title>{`${formatDate(point.date)} · онлайн: ${point.online}`}</title>
          </circle>
        ))}
      </svg>
      <div className="chart-legend">
        <span><i className="chart-legend__dot chart-legend__dot--primary" /> Рейтинг задач</span>
        <span><i className="chart-legend__dot chart-legend__dot--tertiary" /> Онлайн-рейтинг</span>
      </div>
    </div>
  );
}

export function ActivityBars({ data }: { data: { label: string; value: number; full?: string }[] }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  const W = 640;
  const H = 190;
  const pad = { left: 28, right: 12, top: 16, bottom: 30 };
  const gap = 8;
  const barWidth = (W - pad.left - pad.right - gap * (data.length - 1)) / Math.max(1, data.length);
  const chartHeight = H - pad.top - pad.bottom;

  return (
    <div className="chart-wrap">
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Активность по дням">
        {[0, 0.5, 1].map((ratio) => {
          const y = pad.top + (1 - ratio) * chartHeight;
          return (
            <g key={ratio}>
              <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} className="chart-grid-line" />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="chart-axis-label">
                {Math.round(max * ratio)}
              </text>
            </g>
          );
        })}
        {data.map((item, index) => {
          const height = Math.max(item.value > 0 ? 4 : 0, (item.value / max) * chartHeight);
          const x = pad.left + index * (barWidth + gap);
          const y = pad.top + chartHeight - height;
          return (
            <g key={`${item.label}-${index}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={Math.min(6, barWidth / 2)}
                className={item.value > 0 ? 'chart-bar is-active' : 'chart-bar'}
              >
                <title>{`${item.full ?? item.label}: ${item.value}`}</title>
              </rect>
              <text x={x + barWidth / 2} y={H - 10} textAnchor="middle" className="chart-axis-label">
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function ResultsDonut({ segments }: { segments: DonutSegment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const slices = segments.map((segment) => {
    const fraction = total > 0 ? segment.value / total : 0;
    const dash = fraction * circumference;
    const slice = { ...segment, dash, offset, fraction };
    offset += dash;
    return slice;
  });

  return (
    <div className="donut-wrap">
      <div className="donut-chart">
        <svg viewBox="0 0 160 160" role="img" aria-label="Соотношение побед, ничьих и поражений">
          <circle cx="80" cy="80" r={radius} className="donut-track" />
          {total > 0 &&
            slices.map((slice) => (
              <circle
                key={slice.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="18"
                strokeLinecap="butt"
                strokeDasharray={`${slice.dash} ${circumference - slice.dash}`}
                strokeDashoffset={-slice.offset}
                transform="rotate(-90 80 80)"
              >
                <title>{`${slice.label}: ${slice.value} (${Math.round(slice.fraction * 100)}%)`}</title>
              </circle>
            ))}
        </svg>
        <div className="donut-center">
          <strong>{total}</strong>
          <span>партий</span>
        </div>
      </div>
      <div className="donut-legend">
        {segments.map((segment) => (
          <span key={segment.label}>
            <i style={{ background: segment.color }} />
            {segment.label} <strong>{segment.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProgressBar({ value, color, label }: { value: number; color?: string; label?: ReactNode }) {
  return (
    <div className="progress-line" aria-label={typeof label === 'string' ? label : undefined}>
      <span style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: color }} />
    </div>
  );
}
