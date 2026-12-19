export interface PiecePalette {
  fill: string;
  fill2: string;
  stroke: string;
  accent: string;
  rim: string;
}

export interface PieceSet {
  id: string;
  name: string;
  note: string;
  light: PiecePalette;
  dark: PiecePalette;
  /** Visual filter applied to the piece SVG. */
  effect: 'soft' | 'glow' | 'classic' | 'glass' | 'flat' | 'outline';
  strokeWidth: number;
}

const rimLight = 'rgba(8, 6, 18, 0.45)';
const rimDark = 'rgba(255, 255, 255, 0.34)';

export const PIECE_SETS: PieceSet[] = [
  {
    id: 'neo',
    name: 'Нео',
    note: 'Мягкие градиенты и аметистовый акцент',
    effect: 'soft',
    strokeWidth: 2.2,
    light: { fill: '#f4ecdc', fill2: '#fffdf7', stroke: '#2b2338', accent: '#7c5cff', rim: rimLight },
    dark: { fill: '#2a2344', fill2: '#514382', stroke: '#100c1c', accent: '#cdbbff', rim: rimDark },
  },
  {
    id: 'classic',
    name: 'Классика',
    note: 'Тёплое дерево и слоновая кость',
    effect: 'classic',
    strokeWidth: 2.6,
    light: { fill: '#f2dfb8', fill2: '#fff4d9', stroke: '#4a2f1b', accent: '#b5651d', rim: rimLight },
    dark: { fill: '#6f4123', fill2: '#96613a', stroke: '#291509', accent: '#f2c47f', rim: rimDark },
  },
  {
    id: 'neon',
    name: 'Неон',
    note: 'Светящиеся контуры и киберпанк',
    effect: 'glow',
    strokeWidth: 2.4,
    light: { fill: '#d9fff8', fill2: '#ffffff', stroke: '#04565a', accent: '#ff4fd8', rim: 'rgba(0, 240, 255, 0.45)' },
    dark: { fill: '#17142f', fill2: '#332a6b', stroke: '#5ff8ff', accent: '#ff5fe0', rim: 'rgba(255, 79, 216, 0.55)' },
  },
  {
    id: 'wood',
    name: 'Дерево',
    note: 'Тёплый орех и клён',
    effect: 'classic',
    strokeWidth: 2.4,
    light: { fill: '#efcf98', fill2: '#ffe6bb', stroke: '#5a3515', accent: '#a8642a', rim: rimLight },
    dark: { fill: '#74441f', fill2: '#9b6236', stroke: '#2d1708', accent: '#f4c98a', rim: rimDark },
  },
  {
    id: 'minimal',
    name: 'Минимал',
    note: 'Чистые формы, тонкий контур',
    effect: 'flat',
    strokeWidth: 1.8,
    light: { fill: '#ffffff', fill2: '#f4f5f7', stroke: '#1c1d22', accent: '#5b5fef', rim: rimLight },
    dark: { fill: '#191a1f', fill2: '#2c2e36', stroke: '#f7f8fa', accent: '#8f93ff', rim: 'rgba(255,255,255,0.22)' },
  },
  {
    id: 'glass',
    name: 'Стекло',
    note: 'Полупрозрачный лёд и блики',
    effect: 'glass',
    strokeWidth: 2.2,
    light: { fill: '#dcefff', fill2: '#ffffff', stroke: '#3c5a78', accent: '#3fb8ff', rim: rimLight },
    dark: { fill: '#29446e', fill2: '#547bb5', stroke: '#0b1a30', accent: '#9be7ff', rim: rimDark },
  },
  {
    id: 'crown',
    name: 'Корона',
    note: 'Золото и королевский пурпур',
    effect: 'soft',
    strokeWidth: 2.2,
    light: { fill: '#ffe9b0', fill2: '#fff7dd', stroke: '#4b2e00', accent: '#c99700', rim: rimLight },
    dark: { fill: '#3a1f66', fill2: '#6538ab', stroke: '#1a0a33', accent: '#ffd76a', rim: rimDark },
  },
  {
    id: 'mono',
    name: 'Монохром',
    note: 'Графика в два цвета',
    effect: 'outline',
    strokeWidth: 2.2,
    light: { fill: '#fafafa', fill2: '#e6e6e6', stroke: '#0f0f0f', accent: '#0f0f0f', rim: rimLight },
    dark: { fill: '#151515', fill2: '#303030', stroke: '#fafafa', accent: '#fafafa', rim: 'rgba(255,255,255,0.28)' },
  },
  {
    id: 'sakura',
    name: 'Сакура',
    note: 'Нежные лепестки и слива',
    effect: 'soft',
    strokeWidth: 2.2,
    light: { fill: '#ffe4ee', fill2: '#fff7fa', stroke: '#6d2a4a', accent: '#ff6f9f', rim: rimLight },
    dark: { fill: '#5a2547', fill2: '#8f3f74', stroke: '#2b0e21', accent: '#ffc2da', rim: rimDark },
  },
  {
    id: 'ocean',
    name: 'Океан',
    note: 'Морская пена и глубина',
    effect: 'soft',
    strokeWidth: 2.2,
    light: { fill: '#d8f8f1', fill2: '#ffffff', stroke: '#083b4a', accent: '#0d9488', rim: rimLight },
    dark: { fill: '#0b3b5a', fill2: '#17618f', stroke: '#041a2b', accent: '#6fe3ff', rim: rimDark },
  },
  {
    id: 'terracotta',
    name: 'Терракота',
    note: 'Тёплая глина и охра',
    effect: 'classic',
    strokeWidth: 2.4,
    light: { fill: '#f8d9c0', fill2: '#fff0e2', stroke: '#5e2d16', accent: '#c2602a', rim: rimLight },
    dark: { fill: '#8a3d25', fill2: '#b3593a', stroke: '#351308', accent: '#ffc58f', rim: rimDark },
  },
  {
    id: 'indigo',
    name: 'Индиго',
    note: 'Глубокий синий и серебро',
    effect: 'glow',
    strokeWidth: 2.2,
    light: { fill: '#e2e8ff', fill2: '#ffffff', stroke: '#1c2a5e', accent: '#4666ff', rim: rimLight },
    dark: { fill: '#1e2c66', fill2: '#3c53a8', stroke: '#0a1233', accent: '#b7c8ff', rim: 'rgba(160, 190, 255, 0.5)' },
  },
];

export function getPieceSet(id: string): PieceSet {
  return PIECE_SETS.find((s) => s.id === id) ?? PIECE_SETS[0];
}
