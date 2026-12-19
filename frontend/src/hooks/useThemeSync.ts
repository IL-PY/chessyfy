import { useEffect, useState } from 'react';
import { getPalette } from '../data/palettes';
import { applyMaterialScheme } from '../lib/theme';
import { useSettings } from '../store/useSettings';

/** Resolves light/dark/system and syncs all Material 3 tokens + UI settings to the DOM. */
export function useThemeSync(): { effectiveMode: 'light' | 'dark' } {
  const mode = useSettings((s) => s.mode);
  const accentId = useSettings((s) => s.accentId);
  const customAccent = useSettings((s) => s.customAccent);
  const background = useSettings((s) => s.background);
  const animationMs = useSettings((s) => s.animationMs);
  const reduceMotion = useSettings((s) => s.reduceMotion);
  const pieceScale = useSettings((s) => s.pieceScale);

  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const effectiveMode: 'light' | 'dark' = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  const seed = customAccent ?? getPalette(accentId).seed;

  useEffect(() => {
    applyMaterialScheme(seed, effectiveMode);
  }, [seed, effectiveMode]);

  useEffect(() => {
    const root = document.documentElement;
    const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.dataset.background = background;
    root.dataset.reduceMotion = String(reduceMotion);
    root.style.setProperty('--anim-ms', `${reduceMotion || osReduced ? 0 : animationMs}ms`);
    root.style.setProperty('--piece-scale', String(pieceScale));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', effectiveMode === 'dark' ? '#120f1c' : '#f8f5fd');
  }, [background, animationMs, reduceMotion, pieceScale, effectiveMode]);

  return { effectiveMode };
}
