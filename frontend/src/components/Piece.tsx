import { useId, type CSSProperties } from 'react';
import { CHESSCOM_PIECES } from '../data/pieceAssets';
import { getPieceGeometry } from '../data/pieceShapes';
import { getPieceSet } from '../data/pieceSets';
import type { Color, PieceType } from '../types';

interface PieceProps {
  type: PieceType;
  color: Color;
  setId?: string;
  className?: string;
  /** When true, no drop-shadow/outline filter is applied. */
  plain?: boolean;
}

/**
 * Vector chess piece renderer. Geometry comes from a shape family
 * (`pieceShapes.tsx`), while colours come from the selected `PieceSet`.
 * Keeping the two concerns separate lets every set be a genuinely different
 * form instead of a recolour of the same silhouette.
 */
export function Piece({ type, color, setId = 'neo', className = '', plain = false }: PieceProps) {
  const set = getPieceSet(setId);
  const palette = color === 'w' ? set.light : set.dark;
  const rawId = useId();
  const gid = `pg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (set.shape === 'chesscom') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={`piece-svg piece-shape--chesscom piece-effect--chesscom ${plain ? 'piece-svg--plain' : ''} ${className}`}
        aria-hidden="true"
        focusable="false"
        onDragStart={(event) => event.preventDefault()}
      >
        <image
          href={CHESSCOM_PIECES[color][type]}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="xMidYMid meet"
        />
      </svg>
    );
  }

  const geometry = getPieceGeometry(set.shape, type);
  const isPixel = Boolean(geometry.pixel);
  const isOutline = set.effect === 'outline';
  const hasVolume = !isPixel && !isOutline;
  const hasEffects = hasVolume && set.effect !== 'flat';

  const style = {
    '--p-fill': palette.fill,
    '--p-fill2': palette.fill2,
    '--p-shade': palette.shade,
    '--p-stroke': palette.stroke,
    '--p-accent': palette.accent,
    '--p-rim': palette.rim,
    '--p-stroke-w': set.strokeWidth,
  } as CSSProperties;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`piece-svg piece-shape--${set.shape} piece-effect--${set.effect} ${plain ? 'piece-svg--plain' : ''} ${className}`}
      style={style}
      aria-hidden="true"
      focusable="false"
      onDragStart={(event) => event.preventDefault()}
    >
      {hasVolume && (
        <defs>
          <linearGradient id={gid} x1="18%" y1="6%" x2="82%" y2="96%">
            <stop offset="0" style={{ stopColor: 'var(--p-fill2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--p-fill)' }} />
          </linearGradient>
          {hasEffects && (
            <>
              <radialGradient id={`${gid}-hi`} cx="35%" cy="25%" r="75%">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
                <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.1" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${gid}-sh`} cx="72%" cy="72%" r="78%">
                <stop offset="0" style={{ stopColor: 'var(--p-shade)', stopOpacity: 0.72 }} />
                <stop offset="0.55" style={{ stopColor: 'var(--p-shade)', stopOpacity: 0.28 }} />
                <stop offset="1" style={{ stopColor: 'var(--p-shade)', stopOpacity: 0 }} />
              </radialGradient>
              <clipPath id={`${gid}-clip`}>{geometry.body}</clipPath>
            </>
          )}
        </defs>
      )}

      {isPixel ? (
        <g shapeRendering="crispEdges">{geometry.body}</g>
      ) : (
        <g
          fill={isOutline ? 'var(--p-fill)' : `url(#${gid})`}
          stroke="var(--p-stroke)"
          strokeWidth={set.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {geometry.body}
        </g>
      )}

      {hasEffects && (
        <>
          <ellipse
            cx="72"
            cy="56"
            rx="62"
            ry="46"
            fill={`url(#${gid}-hi)`}
            clipPath={`url(#${gid}-clip)`}
          />
          <ellipse
            cx="74"
            cy="68"
            rx="64"
            ry="56"
            fill={`url(#${gid}-sh)`}
            clipPath={`url(#${gid}-clip)`}
          />
        </>
      )}

      {geometry.details && (
        <g
          fill="none"
          stroke="var(--p-stroke)"
          strokeWidth={set.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {geometry.details}
        </g>
      )}
    </svg>
  );
}
