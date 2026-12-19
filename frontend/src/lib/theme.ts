import {
  argbFromHex,
  hexFromArgb,
  themeFromSourceColor,
  type Scheme,
} from '@material/material-color-utilities';

const SCHEME_KEYS = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'secondary',
  'onSecondary',
  'secondaryContainer',
  'onSecondaryContainer',
  'tertiary',
  'onTertiary',
  'tertiaryContainer',
  'onTertiaryContainer',
  'error',
  'onError',
  'errorContainer',
  'onErrorContainer',
  'background',
  'onBackground',
  'surface',
  'onSurface',
  'surfaceVariant',
  'onSurfaceVariant',
  'outline',
  'outlineVariant',
  'shadow',
  'scrim',
  'inverseSurface',
  'inverseOnSurface',
  'inversePrimary',
] as const;

const kebab = (value: string) => value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function hexToRgbChannels(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return '124, 92, 255';
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export interface AppliedScheme {
  mode: 'light' | 'dark';
  primary: string;
  tertiary: string;
  surface: string;
}

/**
 * Generates a full Google Material 3 scheme from a seed color using the
 * official material-color-utilities package and writes it to CSS variables.
 */
export function applyMaterialScheme(seedHex: string, mode: 'light' | 'dark'): AppliedScheme {
  const root = document.documentElement;
  let theme: ReturnType<typeof themeFromSourceColor>;
  try {
    theme = themeFromSourceColor(argbFromHex(seedHex));
  } catch {
    theme = themeFromSourceColor(argbFromHex('#7C5CFF'));
  }
  const scheme: Scheme = mode === 'dark' ? theme.schemes.dark : theme.schemes.light;
  const json = scheme.toJSON() as unknown as Record<string, number>;

  for (const key of SCHEME_KEYS) {
    const argb = json[key];
    if (typeof argb === 'number') {
      root.style.setProperty(`--md-sys-color-${kebab(key)}`, hexFromArgb(argb));
    }
  }

  // Surface containers (Material 3 tonal elevation).
  const neutral = theme.palettes.neutral;
  const containers = mode === 'dark' ? [4, 10, 12, 17, 22, 6, 24] : [100, 96, 94, 92, 90, 98, 87];
  const names = [
    'surface-container-lowest',
    'surface-container-low',
    'surface-container',
    'surface-container-high',
    'surface-container-highest',
    'surface',
    'surface-bright',
  ];
  names.forEach((name, index) => {
    root.style.setProperty(`--md-sys-color-${name}`, hexFromArgb(neutral.tone(containers[index])));
  });

  // Slightly deepen the page background for a richer, more premium look.
  const pageTone = mode === 'dark' ? 4 : 97;
  root.style.setProperty('--color-page', hexFromArgb(neutral.tone(pageTone)));
  const primaryHex = hexFromArgb(json.primary ?? argbFromHex(seedHex));
  const tertiaryHex = hexFromArgb(json.tertiary ?? argbFromHex(seedHex));
  const surfaceHex = hexFromArgb(json.surface ?? neutral.tone(mode === 'dark' ? 6 : 98));

  root.style.setProperty('--color-primary-rgb', hexToRgbChannels(primaryHex));
  root.style.setProperty('--color-tertiary-rgb', hexToRgbChannels(tertiaryHex));
  root.style.setProperty('--color-scrim-rgb', mode === 'dark' ? '4, 3, 10' : '20, 18, 28');
  root.dataset.mode = mode;
  root.style.colorScheme = mode;

  return { mode, primary: primaryHex, tertiary: tertiaryHex, surface: surfaceHex };
}
