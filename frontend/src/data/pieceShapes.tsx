import type { ReactNode } from 'react';
import type { PieceType } from '../types';

export type PieceShapeId = 'neo' | 'classic' | 'outline' | 'glyph' | 'pixel' | 'facet';

export interface PieceGeometry {
  /** Main silhouette(s). Inherit the body fill and outline by default. */
  body: ReactNode;
  /** Inner strokes / accents rendered with the outline colour by default. */
  details?: ReactNode;
  /** Pixel sets are drawn as flat blocks with their own per-rect fills. */
  pixel?: boolean;
}

const NEO_BASE =
  'M24 90.4 C23.4 85.8 24.7 81.4 27.7 78.7 C29.4 77.2 31.7 76.4 34.3 76.4 H65.7 C68.3 76.4 70.6 77.2 72.3 78.7 C75.3 81.4 76.6 85.8 76 90.4 C75.9 91.2 75.2 91.8 74.4 91.8 H25.6 C24.8 91.8 24.1 91.2 24 90.4 Z';

const OUTLINE_BASE =
  'M30.5 76 H69.5 C73.5 79.5 76.5 83.4 77.4 87.3 C77.9 90.2 76 92 72.4 92 H27.6 C24 92 22.1 90.2 22.6 87.3 C23.5 83.4 26.5 79.5 30.5 76 Z';

const FACET_BASE = 'M22 92 L27 80 H73 L78 92 Z';

const KING_WINDOW_LEFT =
  'M32.5 44.5 C35 43.2 38 44 39.8 46.2 L42.5 52 C43.2 53.6 42.4 55.3 40.8 55.7 L36.2 57 C34.4 57.5 32.6 56.4 32.2 54.6 L31 47.8 C30.7 46.2 31.3 45 32.5 44.5 Z';
const KING_WINDOW_RIGHT =
  'M67.5 44.5 C65 43.2 62 44 60.2 46.2 L57.5 52 C56.8 53.6 57.6 55.3 59.2 55.7 L63.8 57 C65.6 57.5 67.4 56.4 67.8 54.6 L69 47.8 C69.3 46.2 68.7 45 67.5 44.5 Z';

/* -------------------------------------------------------------------------- */
/*                              Neo (Chess.com-like)                          */
/* -------------------------------------------------------------------------- */

function neoShapes(type: PieceType): PieceGeometry {
  const base = <path d={NEO_BASE} />;

  switch (type) {
    case 'p':
      return {
        body: (
          <>
            <path d="M38.6 42.6 C38.6 40.2 40.6 38.6 43.1 38.6 H56.9 C59.4 38.6 61.4 40.2 61.4 42.6 C61.4 44.6 60.3 46.2 58.4 46.8 C57.9 52 59.6 59 64 65.8 C68.5 72.6 73.6 77 73.6 82.8 C73.6 87.4 70.4 90.6 65.8 90.6 H34.2 C29.6 90.6 26.4 87.4 26.4 82.8 C26.4 77 31.5 72.6 36 65.8 C40.4 59 42.1 52 41.6 46.8 C39.7 46.2 38.6 44.6 38.6 42.6 Z" />
            <circle cx="50" cy="28" r="13.4" />
          </>
        ),
        details: (
          <path
            d="M41.5 22.2 C43.5 18.2 46.5 16 49.6 15.8"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.55"
          />
        ),
      };
    case 'r':
      return {
        body: (
          <>
            <path d="M33 36.8 H67 C68.4 36.8 69.5 37.8 69.8 39.2 L72 76.4 H28 L30.2 39.2 C30.5 37.8 31.6 36.8 33 36.8 Z" />
            <path d="M29.5 19.2 C29.5 17.6 30.6 16.4 32.2 16.4 H38.6 C40.2 16.4 41.3 17.6 41.3 19.2 V25.4 H45.6 V19.2 C45.6 17.6 46.7 16.4 48.3 16.4 H51.7 C53.3 16.4 54.4 17.6 54.4 19.2 V25.4 H58.7 V19.2 C58.7 17.6 59.8 16.4 61.4 16.4 H67.8 C69.4 16.4 70.5 17.6 70.5 19.2 L71.8 34.2 C71.9 35.8 70.7 37 69.1 37 H30.9 C29.3 37 28.1 35.8 28.2 34.2 Z" />
            {base}
          </>
        ),
        details: (
          <path
            d="M36 48.5 C40 45.8 44.5 44.8 49 44.8"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.4"
          />
        ),
      };
    case 'n':
      return {
        body: (
          <>
            <path d="M22 48 C19.5 43 21.5 37 26 33.5 C30 30.5 34.5 27 37.5 21.5 L39.5 9.5 L48.5 15 C55 16.5 61 21 65.5 28.5 C70.5 37 72.5 48 73.5 59 C74.3 68 73 76 70.5 81 H32.5 C30.5 74 31.5 66 35 60 C33.5 55 30 51.5 25.5 49.5 C23.5 48.8 22.3 48.5 22 48 Z" />
            {base}
          </>
        ),
        details: (
          <>
            <path
              d="M59 24.5 C64.5 32.5 67.5 43.5 67.5 55 C67.5 64 66.5 71.5 64.5 77"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M48 38 C43.5 43.5 41 49.5 40.8 56.5"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.45"
            />
            <circle cx="40.5" cy="33" r="2.8" fill="var(--p-stroke)" stroke="none" />
            <circle cx="27.5" cy="43.2" r="1.9" fill="var(--p-stroke)" stroke="none" />
          </>
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <path d="M50 16.5 C58.5 22.5 67.6 33.2 68 46.5 C68.4 59 62 71 57.5 76.4 H42.5 C38 71 31.6 59 32 46.5 C32.4 33.2 41.5 22.5 50 16.5 Z" />
            <path
              d="M53.6 19.2 C49.2 24.8 45.6 31.5 45.6 39 C45.6 43.5 47.8 46.6 52 46.6 H56.4 V41.6 H52.6 C50.6 41.6 49.6 40.4 49.6 38.6 C49.6 32.6 52.2 26.8 56.4 21.8 Z"
              fill="var(--p-fill)"
            />
            <circle cx="50" cy="12.5" r="5.6" />
            {base}
          </>
        ),
        details: (
          <path
            d="M39.5 48 C39 55 41 62 44.5 68"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.45"
          />
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <path d="M24.5 31.5 L30 76.4 H70 L75.5 31.5 L69.2 46.5 L63 25.5 L56.2 44.8 L50 22.5 L43.8 44.8 L37 25.5 L30.8 46.5 Z" />
            <circle cx="24.5" cy="30.5" r="5.4" />
            <circle cx="37.5" cy="23.5" r="4.8" />
            <circle cx="50" cy="21" r="5.4" />
            <circle cx="62.5" cy="23.5" r="4.8" />
            <circle cx="75.5" cy="30.5" r="5.4" />
            {base}
          </>
        ),
        details: (
          <>
            <path
              d="M33 66 C39 68.5 61 68.5 67 66"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.45"
            />
            <path
              d="M44 57 C43 62 42 67 41.5 72"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.35"
            />
          </>
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <path d="M50 26.5 C45.5 26.5 42 30.2 36.5 30.2 C28.2 30.2 22 36.5 21.2 45.5 C20.4 54.5 25 62.5 33.5 67.2 L38 76.4 H62 L66.5 67.2 C75 62.5 79.6 54.5 78.8 45.5 C78 36.5 71.8 30.2 63.5 30.2 C58 30.2 54.5 26.5 50 26.5 Z" />
            <path
              d={KING_WINDOW_LEFT}
              fill="var(--p-fill)"
              stroke="var(--p-stroke)"
              strokeWidth="2.6"
            />
            <path
              d={KING_WINDOW_RIGHT}
              fill="var(--p-fill)"
              stroke="var(--p-stroke)"
              strokeWidth="2.6"
            />
            <path d="M45.4 4.5 H54.6 V12 H62 V21 H54.6 V28.5 H45.4 V21 H38 V12 H45.4 Z" />
            {base}
          </>
        ),
        details: (
          <path
            d="M29.5 51 C28.5 56 29.5 61 32 65"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.4"
          />
        ),
      };
  }
}

/* -------------------------------------------------------------------------- */
/*                              Classic Staunton                              */
/* -------------------------------------------------------------------------- */

function classicShapes(type: PieceType): PieceGeometry {
  const base = (
    <path d="M24 86 C24 81.5 27 79 32 78.5 H68 C73 79 76 81.5 76 86 V87.5 C76 90.5 73.5 92 69.5 92 H30.5 C26.5 92 24 90.5 24 87.5 Z" />
  );
  const baseLine = (
    <path
      d="M31.5 83.2 H68.5"
      fill="none"
      stroke="var(--p-accent)"
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.75"
    />
  );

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
            <path
              d="M41 31 C42 25 45 21.5 49 20"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.6"
            />
            <path
              d="M40.5 42.8 C45 44.8 55 44.8 59.5 42.8"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="1.9"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M46.5 56 C45.8 62.5 44 68.5 42 74"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.35"
            />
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
            <path
              d="M36 39.5 H64"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.6"
            />
            <path
              d="M38.5 58 H61.5"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.5"
            />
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
            <path
              d="M57 23 C63 31 66.5 41 67 52 C67.3 60 66 68 64 74"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M59.5 34 C61.5 36 62.7 39 63 42 M61 46 C63 48 64 51 64.3 54 M61.5 58 C63.3 60 64.2 63 64.4 66"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M48 38 C43.5 43.5 41 49.5 40.8 56.5"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.5"
            />
            <path
              d="M22.5 47.8 C25.5 48.8 28.5 49 31.5 48.2"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.6"
            />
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
            <path
              d="M40 36 C38.5 42 39 48 41 53"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.45"
            />
            <path
              d="M37 66.5 H63"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.65"
            />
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
            <path
              d="M30 44 C38 48 62 48 70 44"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M44 63 C43 68 42 72 41.5 76"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.4"
            />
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
            <path
              d="M50 35 V50"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            <circle cx="50" cy="63.2" r="2.2" fill="var(--p-accent)" stroke="none" />
            <circle cx="39" cy="63.2" r="1.7" fill="var(--p-accent)" stroke="none" />
            <circle cx="61" cy="63.2" r="1.7" fill="var(--p-accent)" stroke="none" />
            {baseLine}
          </>
        ),
      };
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Outline                                    */
/* -------------------------------------------------------------------------- */

function outlineShapes(type: PieceType): PieceGeometry {
  switch (type) {
    case 'p':
      return {
        body: (
          <>
            <circle cx="50" cy="27.5" r="11.8" />
            <path d="M40 42.5 C42 46 45.5 48 50 48 C54.5 48 58 46 60 42.5" />
            <path d="M42.5 48 C44.5 57 38 66.5 31.5 74.5 C27 80 24 83 24 87 C24 90 26.5 91.8 30 91.8 H70 C73.5 91.8 76 90 76 87 C76 83 73 80 68.5 74.5 C62 66.5 55.5 57 57.5 48" />
            <path d="M29 78.5 H71" />
          </>
        ),
      };
    case 'r':
      return {
        body: (
          <>
            <path d="M29 17.5 H39.5 V26.5 H45 V17.5 H55 V26.5 H60.5 V17.5 H71 V37.5 H67 V43 H70 L68 76 H32 L30 43 H33 V37.5 H29 Z" />
            <path d="M34 43 H66" />
            <path d={OUTLINE_BASE} />
            <path d="M36 66 H64" />
          </>
        ),
      };
    case 'n':
      return {
        body: (
          <>
            <path d="M23.5 48.5 C20.5 43.5 22.5 37.5 27.5 34 C31.5 31 35.5 27 38.5 21 L40.5 10.5 L49.5 16 C56 17.5 62 22 66.5 30 C71.5 39 73.5 50 74 62 C74.3 70 73 76.5 70.5 81 H32.5 C30.5 74 31.5 66 35 60 C33.5 55 30 51.5 25.5 49.5 C24.5 49 23.8 48.8 23.5 48.5 Z" />
            <circle cx="41.5" cy="34" r="3" />
            <path d="M59 24.5 C64.5 32.5 67.5 43.5 67.5 55 C67.5 64 66.5 71.5 64.5 77" />
            <path d="M32 62 C34.5 63.5 37 64.3 39.5 64.5" />
          </>
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <circle cx="50" cy="12.5" r="5.2" />
            <path d="M50 18 C60 26 68 36 68 47.5 C68 59 60 67 50 67 C40 67 32 59 32 47.5 C32 36 40 26 50 18 Z" />
            <path d="M58.5 28 L43.5 47" />
            <path d="M34 67 H66" />
            <path d={OUTLINE_BASE} />
          </>
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <circle cx="24.5" cy="30.5" r="5.2" />
            <circle cx="37.5" cy="23.5" r="4.6" />
            <circle cx="50" cy="21" r="5.2" />
            <circle cx="62.5" cy="23.5" r="4.6" />
            <circle cx="75.5" cy="30.5" r="5.2" />
            <path d="M24.5 31.5 L30 76 H70 L75.5 31.5 L69 46.5 L62.5 25.5 L56 45 L50 23 L44 45 L37.5 25.5 L31 46.5 Z" />
            <path d={OUTLINE_BASE} />
          </>
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <path d="M50 26.5 C45.5 26.5 42 30.2 36.5 30.2 C28.2 30.2 22 36.5 21.2 45.5 C20.4 54.5 25 62.5 33.5 67.2 L38 76.4 H62 L66.5 67.2 C75 62.5 79.6 54.5 78.8 45.5 C78 36.5 71.8 30.2 63.5 30.2 C58 30.2 54.5 26.5 50 26.5 Z" />
            <path d={KING_WINDOW_LEFT} />
            <path d={KING_WINDOW_RIGHT} />
            <path d="M45.4 4.5 H54.6 V12 H62 V21 H54.6 V28.5 H45.4 V21 H38 V12 H45.4 Z" />
            <path d={OUTLINE_BASE} />
          </>
        ),
      };
  }
}

/* -------------------------------------------------------------------------- */
/*                              Glyph (silhouette)                            */
/* -------------------------------------------------------------------------- */

function glyphShapes(type: PieceType): PieceGeometry {
  switch (type) {
    case 'p':
      return {
        body: (
          <path
            fillRule="evenodd"
            d="M50 9 C60.5 9 68 17.2 68 27.5 C68 34 64 39.5 58.5 42 C62.5 45 65 49.5 65.5 54.5 C66 59.5 63 63.5 58 65.5 L65.5 75.5 C70 80 75 82.5 77.5 85 V92 H22.5 V85 C25 82.5 30 80 34.5 75.5 L42 65.5 C37 63.5 34 59.5 34.5 54.5 C35 49.5 37.5 45 41.5 42 C36 39.5 32 34 32 27.5 C32 17.2 39.5 9 50 9 Z M37 43.5 C41 46.5 59 46.5 63 43.5 C63.5 45 63.5 46.5 62.5 47.5 C58 50 42 50 37.5 47.5 C36.5 46.5 36.5 45 37 43.5 Z"
          />
        ),
      };
    case 'r':
      return {
        body: (
          <path
            fillRule="evenodd"
            d="M27 15 H40 V25 H45 V15 H55 V25 H60 V15 H73 L75 37 H69 L73 77 H76 L78 85 V92 H22 V85 L24 77 H27 L31 37 H25 Z M33 41 H67 V44 H33 Z M43 48 H47 V64 H43 Z M53 48 H57 V64 H53 Z"
          />
        ),
      };
    case 'n':
      return {
        body: (
          <path
            fillRule="evenodd"
            d="M21 48 C18 42 21 36 26 32.5 C30 29.5 34 26 37 20 L39 8 L49 14 C56 15.5 62.5 20 67.5 28.5 C73 38 75.5 50 76 63 C76.3 71 75 78 72.5 84 V92 H30 V84 C28.5 76 30 67 34 60 C32 55 28.5 51 24 49 C22.5 48.4 21.4 48.3 21 48 Z M38 33 A3.3 3.3 0 1 0 44.6 33 A3.3 3.3 0 1 0 38 33 Z M24 43.5 A2.2 2.2 0 1 0 28.4 43.5 A2.2 2.2 0 1 0 24 43.5 Z M61.5 24 C66.5 32 69 43 69 55 C69 64 68 72 66 78 C67.5 72 68 64 67.5 56 C67 45 65 35 60.5 26.5 Z"
          />
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <circle cx="50" cy="13" r="6" />
            <path
              fillRule="evenodd"
              d="M50 19 C60 27 69 37 69 49 C69 61 60 70 50 70 C40 70 31 61 31 49 C31 37 40 27 50 19 Z M56 26 L59 28 L46 50 L43 48 Z"
            />
            <path d="M26 70 H74 L78 84 V92 H22 V84 Z" />
          </>
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <path
              fillRule="evenodd"
              d="M24.5 30 L30 76.5 H70 L75.5 30 L68.5 46.5 L62.5 24.5 L56 45 L50 22 L44 45 L37.5 24.5 L31.5 46.5 Z M34 61 H66 V64.5 H34 Z"
            />
            <circle cx="24.5" cy="29" r="5.4" />
            <circle cx="37.5" cy="22.5" r="4.8" />
            <circle cx="50" cy="20" r="5.4" />
            <circle cx="62.5" cy="22.5" r="4.8" />
            <circle cx="75.5" cy="29" r="5.4" />
            <path d="M26 76.5 H74 L78 85 V92 H22 V85 Z" />
          </>
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <path
              fillRule="evenodd"
              d="M50 26.5 C45.5 26.5 42 30.2 36.5 30.2 C28.2 30.2 22 36.5 21.2 45.5 C20.4 54.5 25 62.5 33.5 67.2 L38 76.4 H62 L66.5 67.2 C75 62.5 79.6 54.5 78.8 45.5 C78 36.5 71.8 30.2 63.5 30.2 C58 30.2 54.5 26.5 50 26.5 Z M32.5 44.5 C35 43.2 38 44 39.8 46.2 L42.5 52 C43.2 53.6 42.4 55.3 40.8 55.7 L36.2 57 C34.4 57.5 32.6 56.4 32.2 54.6 L31 47.8 C30.7 46.2 31.3 45 32.5 44.5 Z M67.5 44.5 C65 43.2 62 44 60.2 46.2 L57.5 52 C56.8 53.6 57.6 55.3 59.2 55.7 L63.8 57 C65.6 57.5 67.4 56.4 67.8 54.6 L69 47.8 C69.3 46.2 68.7 45 67.5 44.5 Z"
            />
            <path d="M45.4 4.5 H54.6 V12 H62 V21 H54.6 V28.5 H45.4 V21 H38 V12 H45.4 Z" />
            <path d={NEO_BASE} />
          </>
        ),
      };
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Pixel                                     */
/* -------------------------------------------------------------------------- */

const PIXEL_GRID = 12;
const PIXEL_CELL = 100 / PIXEL_GRID;

const PIXEL_PIECES: Record<PieceType, string[]> = {
  p: [
    '............',
    '....####....',
    '...++++##...',
    '..++####--..',
    '..+#####--..',
    '..+#####--..',
    '...####--...',
    '...++##--...',
    '...####--...',
    '..+#####--..',
    '.+########-.',
    '.##########.',
  ],
  r: [
    '............',
    '.++..++..++-',
    '.##..##..##-',
    '.##########-',
    '.+########--',
    '..+######--.',
    '..+######--.',
    '..+######--.',
    '..+######--.',
    '.+########--',
    '.##########.',
    '.##########.',
  ],
  n: [
    '.....###....',
    '....+###-...',
    '...+####--..',
    '..+#####--..',
    '.+##.###--..',
    '.#.######--.',
    '..+#####--..',
    '....+###--..',
    '....+####-..',
    '...++####-..',
    '.+#########-',
    '.##########.',
  ],
  b: [
    '.....++.....',
    '....+##-....',
    '....+##-....',
    '...++##--...',
    '..++####--..',
    '..+######--.',
    '..+#####--..',
    '..+######--.',
    '...#####--..',
    '...#####--..',
    '.++########-',
    '.##########.',
  ],
  q: [
    '............',
    '.++..++..++-',
    '.##..##..##-',
    '.##########-',
    '.+########--',
    '..+######--.',
    '..+######--.',
    '...######...',
    '..+######--.',
    '..+######--.',
    '.+########--',
    '.##########.',
  ],
  k: [
    '.....++.....',
    '.....++.....',
    '...++##++...',
    '.....++.....',
    '....+##-....',
    '..++####--..',
    '.++######--.',
    '.+########-.',
    '.+########-.',
    '..+######--.',
    '.+########-.',
    '.##########.',
  ],
};

function pixelShapes(type: PieceType): PieceGeometry {
  const matrix = PIXEL_PIECES[type];
  const cells: ReactNode[] = [];
  matrix.forEach((row, r) => {
    row.split('').forEach((cell, c) => {
      if (cell === '.') return;
      const fill =
        cell === '+' ? 'var(--p-fill2)' : cell === '-' ? 'var(--p-shade)' : 'var(--p-fill)';
      cells.push(
        <rect
          key={`${r}-${c}`}
          x={c * PIXEL_CELL}
          y={r * PIXEL_CELL}
          width={PIXEL_CELL + 0.05}
          height={PIXEL_CELL + 0.05}
          fill={fill}
        />,
      );
    });
  });
  return { body: <>{cells}</>, pixel: true };
}

/* -------------------------------------------------------------------------- */
/*                                  Facet                                     */
/* -------------------------------------------------------------------------- */

function facetShapes(type: PieceType): PieceGeometry {
  switch (type) {
    case 'p':
      return {
        body: (
          <>
            <path d="M50 10 L62 18 L65 30 L57 40 H43 L35 30 L38 18 Z" />
            <path d="M43 40 H57 L61 47 L55 52 L66 71 L73 80 H27 L34 71 L45 52 L39 47 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <>
            <path
              d="M50 12 V40 M45 52 L50 80 M55 52 L50 80"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M36 30 H64"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.45"
            />
          </>
        ),
      };
    case 'r':
      return {
        body: (
          <>
            <path d="M28 16 H40 V25 H45 V16 H55 V25 H60 V16 H72 L74 37 H69 L72 80 H28 L31 37 H26 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <path
            d="M36 38 V80 M64 38 V80 M46 25 V37 M54 25 V37"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.45"
          />
        ),
      };
    case 'n':
      return {
        body: (
          <>
            <path d="M21 49 L26 36 L37 29 L40 10 L51 17 L64 24 L72 38 L75 56 L73 80 H32 L34 64 L25 53 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <>
            <path d="M40 31 L44 34 L40 37 L36 34 Z" fill="var(--p-stroke)" stroke="none" />
            <path d="M26 44 L29 45 L27 47 Z" fill="var(--p-stroke)" stroke="none" />
            <path
              d="M55 20 L50 52 L46 80 M50 52 L60 42"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
            />
          </>
        ),
      };
    case 'b':
      return {
        body: (
          <>
            <path d="M50 6 L58 13 L50 20 L42 13 Z" />
            <path d="M50 19 L63 31 L68 49 L62 68 L58 80 H42 L38 68 L32 49 L37 31 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <>
            <path
              d="M56 25 L59 28 L45 48 L42 45 Z"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2.4"
              strokeLinejoin="round"
              opacity="0.7"
            />
            <path
              d="M50 20 V80 M37 31 L50 52 L63 31"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.4"
            />
          </>
        ),
      };
    case 'q':
      return {
        body: (
          <>
            <path d="M24.5 32 L30 80 H70 L75.5 32 L69 47 L63 26 L56 46 L50 23 L44 46 L37 25.5 L31 47 Z" />
            <path d="M24.5 25 L30 30.5 L24.5 36 L19 30.5 Z" />
            <path d="M37.5 19 L42.5 23.5 L37.5 28 L32.5 23.5 Z" />
            <path d="M50 15.5 L56 21 L50 26.5 L44 21 Z" />
            <path d="M62.5 19 L67.5 23.5 L62.5 28 L57.5 23.5 Z" />
            <path d="M75.5 25 L81 30.5 L75.5 36 L70 30.5 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <path
            d="M50 23 V80 M36 60 H64 M43 44 L50 60 L57 44"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
          />
        ),
      };
    case 'k':
    default:
      return {
        body: (
          <>
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M50 27 L63 29 L74 40 L77 54 L69 66 L64 80 H36 L31 66 L23 54 L26 40 L37 29 Z M32.5 44.5 C35 43.2 38 44 39.8 46.2 L42.5 52 C43.2 53.6 42.4 55.3 40.8 55.7 L36.2 57 C34.4 57.5 32.6 56.4 32.2 54.6 L31 47.8 C30.7 46.2 31.3 45 32.5 44.5 Z M67.5 44.5 C65 43.2 62 44 60.2 46.2 L57.5 52 C56.8 53.6 57.6 55.3 59.2 55.7 L63.8 57 C65.6 57.5 67.4 56.4 67.8 54.6 L69 47.8 C69.3 46.2 68.7 45 67.5 44.5 Z"
            />
            <path d="M45.5 4 H54.5 V11.5 H62 V20 H54.5 V28 H45.5 V20 H38 V11.5 H45.5 Z" />
            <path d={FACET_BASE} />
          </>
        ),
        details: (
          <path
            d="M50 28 V80 M37 29 L50 48 L63 29"
            fill="none"
            stroke="var(--p-accent)"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
          />
        ),
      };
  }
}

const SHAPE_BUILDERS: Record<PieceShapeId, (type: PieceType) => PieceGeometry> = {
  neo: neoShapes,
  classic: classicShapes,
  outline: outlineShapes,
  glyph: glyphShapes,
  pixel: pixelShapes,
  facet: facetShapes,
};

export function getPieceGeometry(shapeId: PieceShapeId, type: PieceType): PieceGeometry {
  return SHAPE_BUILDERS[shapeId](type);
}
