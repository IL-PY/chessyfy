import type { BotLevel, BotLevelConfig, BotProfile, TimeControl } from '../types';

export const BOT_LEVELS: BotLevelConfig[] = [
  {
    id: 'novice',
    name: 'Новичок',
    elo: '~600',
    description: 'Ошибается, зевает фигуры и радуется каждой возможности атаковать.',
    depth: 1,
    randomness: 0.8,
    blunderChance: 0.34,
    timeMs: 120,
  },
  {
    id: 'amateur',
    name: 'Любитель',
    elo: '~1100',
    description: 'Замечает простые тактики, но иногда увлекается и теряет концентрацию.',
    depth: 2,
    randomness: 0.4,
    blunderChance: 0.12,
    timeMs: 350,
  },
  {
    id: 'club',
    name: 'Клубный игрок',
    elo: '~1600',
    description: 'Уверенно считает короткие варианты и наказывает за грубые ошибки.',
    depth: 3,
    randomness: 0.12,
    blunderChance: 0.02,
    timeMs: 850,
  },
  {
    id: 'master',
    name: 'Мастер',
    elo: '~2000',
    description: 'Глубокий расчёт, жёсткая тактика и никаких подарков.',
    depth: 4,
    randomness: 0,
    blunderChance: 0,
    timeMs: 1700,
  },
];

export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'maestro',
    name: 'Маэстро Тишины',
    title: 'Позиционный стратег',
    avatar: '🧙',
    color: '#7C5CFF',
    description: 'Не спешит, любит гармонию и наказывает за слабые поля.',
    aggression: 0.25,
    noise: 0.05,
  },
  {
    id: 'victoria',
    name: 'Виктория',
    title: 'Королева атаки',
    avatar: '👑',
    color: '#E8590C',
    description: 'Бросает ферзя в атаку и обожает открытые линии к вашему королю.',
    aggression: 0.9,
    noise: 0.12,
  },
  {
    id: 'fox',
    name: 'Рыжий Лис',
    title: 'Хитрый тактик',
    avatar: '🦊',
    color: '#D97706',
    description: 'Расставляет ловушки, любит вилки и неожиданные жертвы.',
    aggression: 0.65,
    noise: 0.22,
  },
  {
    id: 'robik',
    name: 'Робик 3000',
    title: 'Хладнокровный расчёт',
    avatar: '🤖',
    color: '#0891B2',
    description: 'Без эмоций считает варианты и ждёт вашей первой неточности.',
    aggression: 0.4,
    noise: 0.02,
  },
  {
    id: 'zina',
    name: 'Баба Зина',
    title: 'Бабушка-чемпионка',
    avatar: '👵',
    color: '#D6336C',
    description: 'Играет с огоньком, внезапно жертвует и оставляет вас в цейтноте.',
    aggression: 0.55,
    noise: 0.28,
  },
  {
    id: 'rook',
    name: 'Капитан Ладья',
    title: 'Дерзкий романтик',
    avatar: '🏴‍☠️',
    color: '#12805C',
    description: 'Атакует ферзевый фланг, играет на инициативу и не боится осложнений.',
    aggression: 0.82,
    noise: 0.18,
  },
];

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'unlimited', label: 'Без часов', description: 'Думайте сколько угодно', initialMs: null, incrementMs: 0 },
  { id: '3+2', label: '3 + 2', description: 'Блиц: 3 минуты + 2 секунды', initialMs: 180_000, incrementMs: 2_000 },
  { id: '5+0', label: '5 + 0', description: 'Блиц: 5 минут', initialMs: 300_000, incrementMs: 0 },
  { id: '10+0', label: '10 + 0', description: 'Рапид: 10 минут', initialMs: 600_000, incrementMs: 0 },
  { id: '15+10', label: '15 + 10', description: 'Рапид: 15 минут + 10 секунд', initialMs: 900_000, incrementMs: 10_000 },
];

export function getBotLevel(id: BotLevel): BotLevelConfig {
  return BOT_LEVELS.find((l) => l.id === id) ?? BOT_LEVELS[1];
}

export function getBotProfile(id: string): BotProfile {
  return BOT_PROFILES.find((p) => p.id === id) ?? BOT_PROFILES[0];
}
