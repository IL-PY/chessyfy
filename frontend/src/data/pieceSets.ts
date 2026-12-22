import type { PieceShapeId } from './pieceShapes';

export type PieceShape = PieceShapeId | 'chesscom';

export interface PiecePalette {
  fill: string;
  fill2: string;
  /** Soft shadow tone used by the clipped inner shade. */
  shade: string;
  stroke: string;
  accent: string;
  rim: string;
}

export interface PieceSet {
  id: string;
  /** Geometry family: each set is a distinct form, not just a recolour. */
  shape: PieceShape;
  name: string;
  note: string;
  light: PiecePalette;
  dark: PiecePalette;
  /** Visual filter applied to the piece SVG. */
  effect: 'soft' | 'glow' | 'classic' | 'glass' | 'flat' | 'outline' | 'pixel' | 'chesscom';
  strokeWidth: number;
}

const rimLight = 'rgba(8, 6, 18, 0.45)';
const rimDark = 'rgba(255, 255, 255, 0.34)';

export const PIECE_SETS: PieceSet[] = [
  {
    id: 'neo',
    shape: 'chesscom',
    name: 'Chess.com',
    note: 'Оригинальный набор Neo — один в один как на Chess.com',
    effect: 'chesscom',
    strokeWidth: 0,
    light: {
      fill: '#f8f8f8',
      fill2: '#ffffff',
      shade: '#d3d3d3',
      stroke: '#464646',
      accent: '#8a8a8a',
      rim: 'transparent',
    },
    dark: {
      fill: '#565352',
      fill2: '#787575',
      shade: '#262626',
      stroke: '#262626',
      accent: '#787575',
      rim: 'transparent',
    },
  },
  {
    id: 'classic',
    shape: 'classic',
    name: 'Классика',
    note: 'Традиционный Стаунтон: тёплое дерево и слоновая кость',
    effect: 'classic',
    strokeWidth: 2.6,
    light: {
      fill: '#f2dfb8',
      fill2: '#fff4d9',
      shade: '#c7a46c',
      stroke: '#4a2f1b',
      accent: '#b5651d',
      rim: rimLight,
    },
    dark: {
      fill: '#6f4123',
      fill2: '#96613a',
      shade: '#3a1e0d',
      stroke: '#291509',
      accent: '#f2c47f',
      rim: rimDark,
    },
  },
  {
    id: 'outline',
    shape: 'outline',
    name: 'Контур',
    note: 'Графичные линии без объёма — лёгкий полупрозрачный залив',
    effect: 'outline',
    strokeWidth: 4,
    light: {
      fill: '#f7f5ef',
      fill2: '#ffffff',
      shade: 'transparent',
      stroke: '#22232a',
      accent: '#22232a',
      rim: 'transparent',
    },
    dark: {
      fill: '#22232c',
      fill2: '#2c2e3a',
      shade: 'transparent',
      stroke: '#f6f4ee',
      accent: '#f6f4ee',
      rim: 'transparent',
    },
  },
  {
    id: 'glyph',
    shape: 'glyph',
    name: 'Силуэт',
    note: 'Смелые формы с вырезами-негативами',
    effect: 'flat',
    strokeWidth: 2,
    light: {
      fill: '#f6f2e8',
      fill2: '#fffdf7',
      shade: '#d5cfc0',
      stroke: '#25262d',
      accent: '#25262d',
      rim: rimLight,
    },
    dark: {
      fill: '#2b2d36',
      fill2: '#424654',
      shade: '#191b21',
      stroke: '#0c0d11',
      accent: '#d8dae2',
      rim: 'rgba(255, 255, 255, 0.2)',
    },
  },
  {
    id: 'pixel',
    shape: 'pixel',
    name: 'Пиксель',
    note: 'Ретро 8-бит: фигуры из пиксельных блоков',
    effect: 'pixel',
    strokeWidth: 0,
    light: {
      fill: '#f2efe6',
      fill2: '#ffffff',
      shade: '#b7b0a0',
      stroke: '#1d1e24',
      accent: '#1d1e24',
      rim: rimLight,
    },
    dark: {
      fill: '#3c404a',
      fill2: '#5c6270',
      shade: '#23252c',
      stroke: '#0d0e12',
      accent: '#d7dae3',
      rim: 'rgba(255, 255, 255, 0.2)',
    },
  },
  {
    id: 'facet',
    shape: 'facet',
    name: 'Кристалл',
    note: 'Огранённые грани и геометрия',
    effect: 'glass',
    strokeWidth: 2.4,
    light: {
      fill: '#e8f4ff',
      fill2: '#ffffff',
      shade: '#a9c4e6',
      stroke: '#22354f',
      accent: '#5b8fd6',
      rim: 'rgba(20, 40, 70, 0.35)',
    },
    dark: {
      fill: '#24406b',
      fill2: '#3f6aa8',
      shade: '#152846',
      stroke: '#0a1528',
      accent: '#9fd2ff',
      rim: 'rgba(160, 210, 255, 0.4)',
    },
  },
];

/** Old palette-based ids saved in localStorage keep working after the redesign. */
const LEGACY_SET_IDS: Record<string, string> = {
  wood: 'classic',
  terracotta: 'classic',
  minimal: 'outline',
  mono: 'outline',
  neon: 'glyph',
  indigo: 'glyph',
  glass: 'facet',
  ocean: 'facet',
  crown: 'neo',
  sakura: 'neo',
};

export function getPieceSet(id: string): PieceSet {
  const direct = PIECE_SETS.find((s) => s.id === id);
  if (direct) return direct;
  const migrated = LEGACY_SET_IDS[id];
  if (migrated) {
    const match = PIECE_SETS.find((s) => s.id === migrated);
    if (match) return match;
  }
  return PIECE_SETS[0];
}
