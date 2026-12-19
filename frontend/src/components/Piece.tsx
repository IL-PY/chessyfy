import { useId, type CSSProperties, type ReactNode } from 'react';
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

interface ShapeSet {
  body: ReactNode;
  details?: ReactNode;
}

function shapesFor(type: PieceType): ShapeSet {
  const base = <path d="M24 82 C24 79 27 77 31 77 H69 C73 77 76 79 76 82 V86 C76 89.5 73.5 92 70 92 H30 C26.5 92 24 89.5 24 86 Z" />;
  const baseLine = <path d="M31 82.5 H69" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />;

  switch (type) {
    case 'p':
      return {
        body: (
          <>
            <circle cx="50" cy="29" r="13.5" />
            <rect x="35" y="41.5" width="30" height="7.5" rx="3.75" />
            <path d="M41 49 C42 57 37 65 34 78 H66 C63 65 58 57 59 49 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M38 31 C39.5 26 43 23 47 22" fill="none" stroke="var(--p-accent)" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
            {baseLine}
          </>
        ),
      };
    case 'r':
      return {
        body: (
          <>
            <path d="M29 21 H40 V30 H46 V21 H54 V30 H60 V21 H71 V38 H64 V45 H36 V38 H29 Z" />
            <path d="M36 45 H64 L68 78 H32 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <rect x="36.5" y="40.5" width="27" height="5.5" rx="2.75" fill="var(--p-accent)" stroke="none" opacity="0.85" />
            <path d="M38 58 H62" fill="none" stroke="var(--p-accent)" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
            {baseLine}
          </>
        ),
      };
    case 'n':
      return {
        body: (
          <>
            <path d="M32 82 C31 71 33 62 41 55 C33 55 26 52 21 48 C18 46 18 42 21 40 L28 36 C30 29 35 24 42 22 L44 11 L50 20 C57 18 63 22 67 28 C73 37 75 50 73 62 C72 70 69 76 69 82 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M50 20 C58 25 64 38 66 54 C67 62 66 70 65 76" fill="none" stroke="var(--p-accent)" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
            <circle cx="36.5" cy="33.5" r="2.7" fill="var(--p-stroke)" stroke="none" />
            <circle cx="24.5" cy="43.5" r="1.9" fill="var(--p-stroke)" stroke="none" />
            {baseLine}
          </>
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <circle cx="50" cy="11.5" r="5" />
            <path d="M50 17 C61 26 68 36 68 47 C68 57 60 64 50 64 C40 64 32 57 32 47 C32 36 39 26 50 17 Z" />
            <path d="M36 63 H64 L66 71 H34 Z" />
            <path d="M39 71 H61 L64 78 H36 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M56 30 L44 47" fill="none" stroke="var(--p-accent)" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M45 53.5 H55" fill="none" stroke="var(--p-accent)" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
            {baseLine}
          </>
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <circle cx="50" cy="12" r="5.5" />
            <circle cx="27" cy="22" r="4" />
            <circle cx="42.5" cy="16.5" r="3.4" />
            <circle cx="57.5" cy="16.5" r="3.4" />
            <circle cx="73" cy="22" r="4" />
            <path d="M25 47 L27 24 L37 37 L42.5 18 L47 36 L50 14 L53 36 L57.5 18 L63 37 L73 24 L75 47 C66 53 34 53 25 47 Z" />
            <path d="M28 50 H72 L70 59 H30 Z" />
            <path d="M34 59 C36 66 34 72 31 78 H69 C66 72 64 66 66 59 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <circle cx="50" cy="54.5" r="2.7" fill="var(--p-accent)" stroke="none" />
            <circle cx="38" cy="54.5" r="1.9" fill="var(--p-accent)" stroke="none" opacity="0.8" />
            <circle cx="62" cy="54.5" r="1.9" fill="var(--p-accent)" stroke="none" opacity="0.8" />
            {baseLine}
          </>
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <rect x="47" y="7" width="6" height="21" rx="3" />
            <rect x="39.5" y="13" width="21" height="6" rx="3" />
            <path d="M31 38 C35 31 42 30 50 35 C58 30 65 31 69 38 C73 44 72 51 67 56 H33 C28 51 27 44 31 38 Z" />
            <path d="M31 55 H69 L71 64 H29 Z" />
            <path d="M36 64 C37 70 35 74 32 79 H68 C65 74 63 70 64 64 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M50 36 V55" fill="none" stroke="var(--p-accent)" strokeWidth="2.6" strokeLinecap="round" opacity="0.75" />
            <circle cx="37" cy="59.5" r="2" fill="var(--p-accent)" stroke="none" />
            <circle cx="50" cy="59.5" r="2.4" fill="var(--p-accent)" stroke="none" />
            <circle cx="63" cy="59.5" r="2" fill="var(--p-accent)" stroke="none" />
            {baseLine}
          </>
        ),
      };
  }
}

/**
 * Hand-drawn vector chess piece. All 12 piece sets share the same geometry
 * and get their character from Material-like color tokens, gradients and
 * per-set visual effects.
 */
export function Piece({ type, color, setId = 'neo', className = '', plain = false }: PieceProps) {
  const set = getPieceSet(setId);
  const palette = color === 'w' ? set.light : set.dark;
  const rawId = useId();
  const gid = `pg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { body, details } = shapesFor(type);

  const style = {
    '--p-fill': palette.fill,
    '--p-fill2': palette.fill2,
    '--p-stroke': palette.stroke,
    '--p-accent': palette.accent,
    '--p-rim': palette.rim,
    '--p-stroke-w': set.strokeWidth,
  } as CSSProperties;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`piece-svg piece-effect--${set.effect} ${plain ? 'piece-svg--plain' : ''} ${className}`}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gid} x1="18%" y1="6%" x2="82%" y2="96%">
          <stop offset="0" style={{ stopColor: 'var(--p-fill2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--p-fill)' }} />
        </linearGradient>
      </defs>
      <g
        fill={`url(#${gid})`}
        stroke="var(--p-stroke)"
        strokeWidth={set.strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {body}
      </g>
      <g fill="none" stroke="var(--p-stroke)" strokeWidth={set.strokeWidth} strokeLinejoin="round" strokeLinecap="round">
        {details}
      </g>
    </svg>
  );
}
