import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { IconButton } from './Button';

/* ---------------------------------- Card --------------------------------- */

interface CardProps {
  children: ReactNode;
  className?: string;
  variant?: 'elevated' | 'filled' | 'outlined' | 'tonal';
  as?: 'div' | 'section' | 'article' | 'aside';
  style?: CSSProperties;
  onClick?: () => void;
}

export function Card({ children, className = '', variant = 'filled', as: Tag = 'div', style, onClick }: CardProps) {
  return (
    <Tag className={`card card--${variant} ${className}`} style={style} onClick={onClick}>
      {children}
    </Tag>
  );
}

/* ---------------------------------- Chip --------------------------------- */

interface ChipProps {
  children: ReactNode;
  icon?: string;
  selected?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
  disabled?: boolean;
  tone?: 'default' | 'accent' | 'success' | 'warn';
}

export function Chip({ children, icon, selected = false, onClick, title, className = '', disabled, tone = 'default' }: ChipProps) {
  const classes = `chip chip--${tone} ${selected ? 'is-selected' : ''} ${onClick ? 'chip--interactive' : ''} ${className}`;
  const content = (
    <>
      {icon && <Icon name={icon} size={16} />}
      <span>{children}</span>
      {selected && onClick && <Icon name="Check" size={15} className="chip__check" />}
    </>
  );
  if (!onClick) {
    return (
      <span className={classes} title={title}>
        {content}
      </span>
    );
  }
  return (
    <button type="button" className={classes} onClick={onClick} title={title} disabled={disabled} aria-pressed={selected}>
      {content}
    </button>
  );
}

/* ------------------------------ Segmented bar ---------------------------- */

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, className = '', size = 'md' }: SegmentedProps<T>) {
  return (
    <div className={`segmented segmented--${size} ${className}`} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`segmented__item ${active ? 'is-selected' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.icon && <Icon name={option.icon} size={17} />}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Switch -------------------------------- */

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <div className={`setting-row ${disabled ? 'is-disabled' : ''}`}>
      <div className="setting-row__text">
        <span className="setting-row__label">{label}</span>
        {description && <span className="setting-row__desc">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={`switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb">{checked && <Icon name="Check" size={14} strokeWidth={3} />}</span>
      </button>
    </div>
  );
}

/* --------------------------------- Slider -------------------------------- */

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  icon?: string;
  disabled?: boolean;
}

export function Slider({ label, value, min, max, step, onChange, format, icon, disabled }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className={`slider-row ${disabled ? 'is-disabled' : ''}`}>
      <span className="slider-row__head">
        <span className="slider-row__label">
          {icon && <Icon name={icon} size={17} />}
          {label}
        </span>
        <span className="slider-row__value">{format ? format(value) : value}</span>
      </span>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      />
    </label>
  );
}

/* --------------------------------- Dialog -------------------------------- */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: string;
  iconTone?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  closable?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  icon,
  iconTone,
  children,
  footer,
  size = 'md',
  closable = true,
}: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && closable) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => panelRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
    };
  }, [open, onClose, closable]);

  if (!open) return null;

  return createPortal(
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && closable) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`dialog dialog--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="dialog__header">
          {icon && (
            <span className="dialog__icon" style={iconTone ? { background: iconTone, color: '#fff' } : undefined}>
              <Icon name={icon} size={26} />
            </span>
          )}
          <div className="dialog__titles">
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            {subtitle && <p className="dialog__subtitle">{subtitle}</p>}
          </div>
          {closable && <IconButton icon="X" label="Закрыть" onClick={onClose} />}
        </header>
        <div className="dialog__body">{children}</div>
        {footer && <footer className="dialog__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------ Progress ring ---------------------------- */

interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
  trackColor?: string;
}

export function ProgressRing({ value, size = 56, stroke = 6, label, color = 'var(--md-sys-color-primary)', trackColor = 'var(--md-sys-color-surface-container-highest)' }: ProgressRingProps) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      {label && <span className="progress-ring__label">{label}</span>}
    </div>
  );
}

/* --------------------------------- Badge --------------------------------- */

export function DifficultyDots({ level, label }: { level: 1 | 2 | 3; label?: string }) {
  return (
    <span className="difficulty-dots" title={label ?? `Сложность ${level} из 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={`difficulty-dots__dot ${n <= level ? 'is-on' : ''}`} />
      ))}
      {label && <span className="difficulty-dots__label">{label}</span>}
    </span>
  );
}
