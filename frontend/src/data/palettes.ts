export interface AccentPalette {
  id: string;
  name: string;
  seed: string;
  preview: [string, string];
}

/** Seeds for Google Material 3 dynamic color schemes. */
export const ACCENT_PALETTES: AccentPalette[] = [
  { id: 'amethyst', name: 'Аметист', seed: '#7C5CFF', preview: ['#B9A2FF', '#FFB4A2'] },
  { id: 'ocean', name: 'Океан', seed: '#0B6BCB', preview: ['#A9C7FF', '#7FE0D4'] },
  { id: 'emerald', name: 'Изумруд', seed: '#12805C', preview: ['#7FDDB8', '#F6D37A'] },
  { id: 'sunset', name: 'Закат', seed: '#E8590C', preview: ['#FFB68F', '#FFD08A'] },
  { id: 'rose', name: 'Роза', seed: '#D6336C', preview: ['#FFB1C9', '#FFD1B8'] },
  { id: 'gold', name: 'Золото', seed: '#B8860B', preview: ['#F2CE7B', '#D6C4FF'] },
  { id: 'teal', name: 'Бирюза', seed: '#0E8F8F', preview: ['#7FDAD8', '#C9E7A8'] },
  { id: 'berry', name: 'Ягода', seed: '#9C36B5', preview: ['#E6B3FF', '#FFC2D4'] },
  { id: 'slate', name: 'Графит', seed: '#5C6B8A', preview: ['#B9C7E6', '#E7D6B8'] },
  { id: 'lime', name: 'Лайм', seed: '#4C8C12', preview: ['#B5E48C', '#FFE08A'] },
];

export function getPalette(id: string): AccentPalette {
  return ACCENT_PALETTES.find((p) => p.id === id) ?? ACCENT_PALETTES[0];
}
