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
  const base = <path d="M24 86 C24 81.5 27 79 32 78.5 H68 C73 79 76 81.5 76 86 V87.5 C76 90.5 73.5 92 69.5 92 H30.5 C26.5 92 24 90.5 24 87.5 Z" />;
  const baseLine = <path d="M31.5 83.2 H68.5" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />;

  switch (type) {
    case 'p':
      return {
        body: (
          <>
            <circle cx="50" cy="27" r="12" />
            <path d="M36 39 H64 C63 44.5 58 47.5 50 47.5 C42 47.5 37 44.5 36 39 Z" />
            <path d="M42.5 47.5 C44 56 39 66 35.5 78 H64.5 C61 66 56 56 57.5 47.5 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M41 31 C42 25 45 21.5 49 20" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
            <path d="M40.5 42.8 C45 44.8 55 44.8 59.5 42.8" fill="none" stroke="var(--p-accent)" strokeWidth="1.9" strokeLinecap="round" opacity="0.55" />
            <path d="M46.5 56 C45.8 62.5 44 68.5 42 74" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
            {baseLine}
          </>
        ),
      };
    case 'r':
      return {
        body: (
          <>
            <path d="M27 17 H40 V26 H45 V17 H55 V26 H60 V17 H73 V34 H67 V40 H69 C65.5 43.5 65 45.5 65 48 L63 68 L67 73 L66 78 H34 L33 73 L37 68 L35 48 C35 45.5 34.5 43.5 31 40 H33 V34 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M36 39.5 H64" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <path d="M38.5 58 H61.5" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
            {baseLine}
          </>
        ),
      };
    case 'n':
      return {
        body: (
          <>
            <path d="M21.5 43.5 C20 39.5 22.5 35 27.5 32 C32 28.5 37 23.5 40.5 18 L38 8 L48 13.5 C53.5 15.5 58.5 19.5 62.5 25.5 C67 32.5 70 41 71 50 C72 60 71 70 68.5 78 H31.5 C30 71 30.5 65 32.5 59.5 C31 55 27 51.5 23 49 C21.5 48 20.8 45.5 21.5 43.5 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M57 23 C63 31 66.5 41 67 52 C67.3 60 66 68 64 74" fill="none" stroke="var(--p-accent)" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
            <path d="M59.5 34 C61.5 36 62.7 39 63 42 M61 46 C63 48 64 51 64.3 54 M61.5 58 C63.3 60 64.2 63 64.4 66" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <path d="M48 38 C43.5 43.5 41 49.5 40.8 56.5" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
            <path d="M22.5 47.8 C25.5 48.8 28.5 49 31.5 48.2" fill="none" stroke="var(--p-accent)" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
            <circle cx="38" cy="32" r="2.6" fill="var(--p-stroke)" stroke="none" />
            <circle cx="26.5" cy="43.5" r="1.8" fill="var(--p-stroke)" stroke="none" />
            {baseLine}
          </>
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <circle cx="50" cy="11" r="5" />
            <path d="M50 16.5 C59 24.5 66.5 34 66.5 45 C66.5 55.5 58.5 62.5 50 62.5 C41.5 62.5 33.5 55.5 33.5 45 C33.5 34 41 24.5 50 16.5 Z" />
            <path d="M34 62.5 H66 L68 70 C68 71.5 66.5 72 64 72 H36 C33.5 72 32 71.5 32 70 Z" />
            <path d="M38 72 H62 C63.5 74 64.5 76 65 78 H35 C35.5 76 36.5 74 38 72 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M56.5 28.5 L44.5 45.5" fill="none" stroke="var(--p-accent)" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="57.5" cy="27.5" r="2.1" fill="var(--p-accent)" stroke="none" />
            <path d="M40 36 C38.5 42 39 48 41 53" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
            <path d="M37 66.5 H63" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
            {baseLine}
          </>
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <circle cx="26" cy="20.5" r="4.6" />
            <circle cx="40.5" cy="16.8" r="3.8" />
            <circle cx="50" cy="12" r="4.8" />
            <circle cx="59.5" cy="16.8" r="3.8" />
            <circle cx="74" cy="20.5" r="4.6" />
            <path d="M23.5 47 L27 24.5 L36.5 34 L41.5 20 L47 33 L50 15 L53 33 L58.5 20 L63.5 34 L73 24.5 L76.5 47 C68 52.5 32 52.5 23.5 47 Z" />
            <path d="M27.5 49.5 H72.5 L71 59 H29 Z" />
            <path d="M36 59 C38.5 66 35 72 33.5 78 H66.5 C65 72 61.5 66 64 59 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M50 51.5 L53 55 L50 58.5 L47 55 Z" fill="var(--p-accent)" stroke="none" />
            <circle cx="37" cy="55" r="1.8" fill="var(--p-accent)" stroke="none" />
            <circle cx="63" cy="55" r="1.8" fill="var(--p-accent)" stroke="none" />
            <path d="M30 44 C38 48 62 48 70 44" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <path d="M44 63 C43 68 42 72 41.5 76" fill="none" stroke="var(--p-accent)" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
            {baseLine}
          </>
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <path d="M45 4.5 H55 L52.5 12.8 L62.5 12 V20.5 L52.5 19.8 L54 28.5 H46 L47.5 19.8 L37.5 20.5 V12 L47.5 12.8 Z" />
            <path d="M29.5 45 C31.5 35 39.5 28 50 28 C60.5 28 68.5 35 70.5 45 C72 52 70 57 65 59.5 H35 C30 57 28 52 29.5 45 Z" />
            <path d="M34 59.5 H66 L69 67.5 H31 Z" />
            <path d="M37.5 67.5 C39 72 36 75.5 34.5 78 H65.5 C64 75.5 61 72 62.5 67.5 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path d="M50 35 V50" fill="none" stroke="var(--p-accent)" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
            <circle cx="50" cy="63.2" r="2.2" fill="var(--p-accent)" stroke="none" />
            <circle cx="39" cy="63.2" r="1.7" fill="var(--p-accent)" stroke="none" />
            <circle cx="61" cy="63.2" r="1.7" fill="var(--p-accent)" stroke="none" />
            {baseLine}
          </>
        ),
      };
  }
}

/**
 * Staunton-inspired vector chess piece. All 12 piece sets share the same
 * geometry and get their character from color tokens, gradients, a glossy
 * highlight clipped to the silhouette, and per-set visual effects.
 */
export function Piece({ type, color, setId = 'neo', className = '', plain = false }: PieceProps) {
  const set = getPieceSet(setId);
  const palette = color === 'w' ? set.light : set.dark;
  const rawId = useId();
  const gid = `pg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { body, details } = shapesFor(type);
  const showGloss = set.effect !== 'flat' && set.effect !== 'outline';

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
        {showGloss && (
          <>
            <radialGradient id={`${gid}-hi`} cx="35%" cy="25%" r="75%">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
              <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.12" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <clipPath id={`${gid}-clip`}>{body}</clipPath>
          </>
        )}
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
      {showGloss && (
        <ellipse cx="72" cy="56" rx="62" ry="46" fill={`url(#${gid}-hi)`} clipPath={`url(#${gid}-clip)`} />
      )}
      <g fill="none" stroke="var(--p-stroke)" strokeWidth={set.strokeWidth} strokeLinejoin="round" strokeLinecap="round">
        {details}
      </g>
    </svg>
  );
}
