export interface SoundPack {
  id: string;
  name: string;
  description: string;
}

export const SOUND_PACKS: SoundPack[] = [
  { id: 'classic', name: 'Классика', description: 'Мягкие деревянные щелчки и благородные аккорды' },
  { id: 'wood', name: 'Дерево', description: 'Тёплый стук по доске и приглушённые удары' },
  { id: 'synth', name: 'Синт', description: 'Плавные электронные волны и фильтры' },
  { id: 'crystal', name: 'Кристалл', description: 'Звенящие колокольчики и хрустальные переливы' },
  { id: 'retro', name: 'Ретро 8-бит', description: 'Квадратные волны из аркадных автоматов' },
];

export function getSoundPack(id: string): SoundPack {
  return SOUND_PACKS.find((p) => p.id === id) ?? SOUND_PACKS[0];
}
