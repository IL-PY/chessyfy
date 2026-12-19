interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  shape: 'rect' | 'circle' | 'strip';
  life: number;
  maxLife: number;
}

function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** Lightweight canvas confetti burst — no dependencies, auto-cleans up. */
export function fireConfetti(options: { count?: number; originX?: number; originY?: number; spread?: number } = {}): void {
  if (typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { count = 130, originX = 0.5, originY = 0.42, spread = 1 } = options;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.scale(dpr, dpr);

  const colors = [
    cssVar('--md-sys-color-primary', '#b9a2ff'),
    cssVar('--md-sys-color-tertiary', '#ffb4a2'),
    cssVar('--md-sys-color-secondary', '#9fd8ff'),
    '#ffd166',
    '#ff6b9d',
    '#7ef0d0',
  ];

  const startX = width * originX;
  const startY = height * originY;
  const particles: Particle[] = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15 * spread;
    const speed = 6 + Math.random() * 12;
    const maxLife = 70 + Math.random() * 50;
    return {
      x: startX + (Math.random() - 0.5) * 40,
      y: startY + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
      vy: Math.sin(angle) * speed - Math.random() * 3,
      size: 5 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.35,
      shape: Math.random() < 0.4 ? 'rect' : Math.random() < 0.7 ? 'strip' : 'circle',
      life: 0,
      maxLife,
    };
  });

  let raf = 0;
  const tick = () => {
    ctx.clearRect(0, 0, width, height);
    let alive = 0;
    for (const p of particles) {
      p.life += 1;
      if (p.life > p.maxLife) continue;
      alive += 1;
      p.vy += 0.28;
      p.vx *= 0.992;
      p.vy *= 0.992;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.spin;
      const fade = 1 - Math.max(0, (p.life - p.maxLife * 0.65) / (p.maxLife * 0.35));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'strip') {
        ctx.fillRect(-p.size * 0.25, -p.size * 0.9, p.size * 0.5, p.size * 1.8);
      } else {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8);
      }
      ctx.restore();
    }
    if (alive > 0) {
      raf = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(raf);
      canvas.remove();
    }
  };
  raf = requestAnimationFrame(tick);
  window.setTimeout(() => {
    if (canvas.isConnected) {
      cancelAnimationFrame(raf);
      canvas.remove();
    }
  }, 6000);
}
