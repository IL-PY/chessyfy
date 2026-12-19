import { Piece } from './Piece';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function Logo({ compact = false, className = '' }: LogoProps) {
  return (
    <span className={`logo ${compact ? 'logo--compact' : ''} ${className}`}>
      <span className="logo__mark" aria-hidden="true">
        <Piece type="n" color="w" setId="neo" plain />
      </span>
      <span className="logo__word">
        Chessy<span>fy</span>
      </span>
    </span>
  );
}
