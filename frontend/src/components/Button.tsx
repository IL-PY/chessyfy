import {
  useCallback,
  useRef,
  type ButtonHTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Icon } from './Icon';

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: string;
  iconAfter?: string;
  /** Enables the pointer-following stretch effect (Material 3 Expressive). */
  magnetic?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

let rippleId = 0;

function useRipples() {
  const ref = useRef<HTMLButtonElement>(null);
  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const button = ref.current;
    if (!button) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const ripple: Ripple = {
      id: (rippleId += 1),
      x: event.clientX - rect.left - size / 2,
      y: event.clientY - rect.top - size / 2,
      size,
    };
    const span = document.createElement('span');
    span.className = 'btn-ripple';
    span.style.left = `${ripple.x}px`;
    span.style.top = `${ripple.y}px`;
    span.style.width = `${ripple.size}px`;
    span.style.height = `${ripple.size}px`;
    button.appendChild(span);
    window.setTimeout(() => span.remove(), 620);
    void ripple.id;
  }, []);
  return { ref, onPointerDown };
}

function useMagnetic(enabled: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  const state = useRef({
    tx: 0,
    ty: 0,
    sx: 1,
    sy: 1,
    ttx: 0,
    tty: 0,
    tsx: 1,
    tsy: 1,
    active: false,
    raf: 0,
  });

  const reduced = () => {
    if (!enabled || typeof window === 'undefined') return true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return document.documentElement.dataset.reduceMotion === 'true';
  };

  const tick = useCallback(() => {
    const button = ref.current;
    const s = state.current;
    if (!button) return;
    s.tx += (s.ttx - s.tx) * 0.2;
    s.ty += (s.tty - s.ty) * 0.2;
    s.sx += (s.tsx - s.sx) * 0.2;
    s.sy += (s.tsy - s.sy) * 0.2;
    button.style.transform = `translate3d(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px, 0) scale(${s.sx.toFixed(4)}, ${s.sy.toFixed(4)})`;
    const settled =
      Math.abs(s.ttx - s.tx) < 0.03 &&
      Math.abs(s.tty - s.ty) < 0.03 &&
      Math.abs(s.tsx - s.sx) < 0.0008 &&
      Math.abs(s.tsy - s.sy) < 0.0008;
    if (!settled) {
      s.raf = requestAnimationFrame(tick);
    } else {
      s.raf = 0;
    }
  }, []);

  const kick = useCallback(() => {
    const s = state.current;
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  }, [tick]);

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (reduced()) return;
      const button = ref.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const s = state.current;
      const nx = Math.max(-1, Math.min(1, dx / (rect.width / 2)));
      const ny = Math.max(-1, Math.min(1, dy / (rect.height / 2)));
      s.ttx = nx * Math.min(14, rect.width * 0.1);
      s.tty = ny * Math.min(10, rect.height * 0.24);
      s.tsx = 1 + Math.abs(nx) * 0.085 + (s.active ? 0.07 : 0);
      s.tsy = 1 + Math.abs(ny) * 0.075 + (s.active ? 0.05 : 0);
      kick();
    },
    [kick],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (reduced()) return;
      const button = ref.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const s = state.current;
      const nx = Math.max(-1, Math.min(1, dx / (rect.width / 2)));
      const ny = Math.max(-1, Math.min(1, dy / (rect.height / 2)));
      s.active = true;
      s.ttx = nx * Math.min(18, rect.width * 0.12);
      s.tty = ny * Math.min(12, rect.height * 0.28);
      s.tsx = 1 + Math.abs(nx) * 0.08 + 0.09;
      s.tsy = 1 + Math.abs(ny) * 0.06 + 0.07;
      kick();
    },
    [kick],
  );

  const onPointerUp = useCallback(() => {
    const s = state.current;
    s.active = false;
    s.ttx = 0;
    s.tty = 0;
    s.tsx = 1;
    s.tsy = 1;
    kick();
  }, [kick]);

  const onPointerLeave = useCallback(() => {
    const s = state.current;
    if (!s.active) {
      s.ttx = 0;
      s.tty = 0;
      s.tsx = 1;
      s.tsy = 1;
      kick();
    }
  }, [kick]);

  return { ref, onPointerMove, onPointerDown, onPointerUp, onPointerLeave };
}

export function Button({
  variant = 'filled',
  size = 'md',
  icon,
  iconAfter,
  magnetic = false,
  fullWidth = false,
  className = '',
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  type = 'button',
  ...rest
}: ButtonProps) {
  const ripples = useRipples();
  const magnet = useMagnetic(magnetic);
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 21 : 18;

  return (
    <button
      {...rest}
      type={type}
      ref={(node) => {
        ripples.ref.current = node;
        magnet.ref.current = node;
      }}
      className={`btn btn--${variant} btn--${size} ${fullWidth ? 'btn--full' : ''} ${magnetic ? 'btn--magnetic' : ''} ${className}`}
      onPointerDown={(event) => {
        ripples.onPointerDown(event);
        if (magnetic) magnet.onPointerDown(event);
        onPointerDown?.(event);
      }}
      onPointerMove={(event) => {
        if (magnetic) magnet.onPointerMove(event);
        onPointerMove?.(event);
      }}
      onPointerUp={(event) => {
        if (magnetic) magnet.onPointerUp();
        onPointerUp?.(event);
      }}
      onPointerLeave={(event) => {
        if (magnetic) magnet.onPointerLeave();
        onPointerLeave?.(event);
      }}
      onPointerCancel={(event) => {
        if (magnetic) magnet.onPointerLeave();
        onPointerCancel?.(event);
      }}
    >
      {icon && <Icon name={icon} size={iconSize} />}
      {children !== undefined && <span className="btn__label">{children}</span>}
      {iconAfter && <Icon name={iconAfter} size={iconSize} />}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  label: string;
  variant?: 'standard' | 'filled' | 'tonal' | 'outlined';
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
}

export function IconButton({
  icon,
  label,
  variant = 'standard',
  size = 'md',
  selected = false,
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 21;
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={rest['aria-pressed'] ?? (selected || undefined)}
      className={`icon-btn icon-btn--${variant} icon-btn--${size} ${selected ? 'is-selected' : ''} ${className}`}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}
