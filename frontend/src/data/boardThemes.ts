export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  glow: string;
  mood: 'classic' | 'cool' | 'warm' | 'neon';
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: 'amethyst', name: 'Аметист', light: '#e9e2ff', dark: '#7a5fd3', glow: '#9b7bff', mood: 'cool' },
  { id: 'classic', name: 'Классика', light: '#f0d9b5', dark: '#b58863', glow: '#d9a066', mood: 'classic' },
  { id: 'emerald', name: 'Изумруд', light: '#e8f0e4', dark: '#5b8a72', glow: '#6fc49a', mood: 'cool' },
  { id: 'ocean', name: 'Океан', light: '#dcebf5', dark: '#4f7fa6', glow: '#62b6e8', mood: 'cool' },
  { id: 'midnight', name: 'Полночь', light: '#b9b4e0', dark: '#3f3a66', glow: '#8f86ff', mood: 'cool' },
  { id: 'sakura', name: 'Сакура', light: '#fbe7ee', dark: '#d98ca6', glow: '#ff9cc0', mood: 'warm' },
  { id: 'sand', name: 'Песок', light: '#f5e6c8', dark: '#c2a06b', glow: '#e3bd7f', mood: 'warm' },
  { id: 'neon', name: 'Неон', light: '#d7fff6', dark: '#2e7d7a', glow: '#3ef5d0', mood: 'neon' },
  { id: 'graphite', name: 'Графит', light: '#e6e6ea', dark: '#6e6e7a', glow: '#a5a5b8', mood: 'classic' },
  { id: 'forest', name: 'Лес', light: '#dfe8cf', dark: '#4f6f52', glow: '#7fb383', mood: 'cool' },
  { id: 'coral', name: 'Коралл', light: '#ffe5dc', dark: '#d97764', glow: '#ff9a80', mood: 'warm' },
  { id: 'ice', name: 'Лёд', light: '#eaf6ff', dark: '#7aa7c7', glow: '#8fd0ff', mood: 'cool' },
  { id: 'royal', name: 'Королевский', light: '#efe6d2', dark: '#5b4b8a', glow: '#9a7fe0', mood: 'cool' },
  { id: 'mocha', name: 'Мокко', light: '#ecdccb', dark: '#7b5b4a', glow: '#c08b6e', mood: 'warm' },
  { id: 'matcha', name: 'Матча', light: '#eef2d0', dark: '#7d9b4e', glow: '#a8c96a', mood: 'cool' },
  { id: 'lava', name: 'Лава', light: '#f6d7c3', dark: '#8f3b2c', glow: '#ff7a45', mood: 'warm' },
];

export function getBoardTheme(id: string): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}
