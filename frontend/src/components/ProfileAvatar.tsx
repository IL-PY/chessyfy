import type { CSSProperties } from 'react';
import { avatarStyle, sanitizeLook } from '../data/profileLooks';
import type { ProfileLook } from '../types';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'C'
  );
}

interface ProfileAvatarProps {
  name: string;
  look?: Partial<ProfileLook> | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showStatus?: boolean;
  statusTitle?: string;
}

/** User avatar with the selected glyph, gradient and frame from profile looks. */
export function ProfileAvatar({
  name,
  look,
  size = 'md',
  className = '',
  showStatus = false,
  statusTitle = 'Онлайн',
}: ProfileAvatarProps) {
  const clean = sanitizeLook(look);
  const glyph = clean.avatarGlyph || initials(name);
  return (
    <div
      className={`profile-avatar profile-avatar--${size} profile-avatar--frame-${clean.avatarFrame} ${className}`}
      style={avatarStyle(clean) as CSSProperties}
    >
      <span className={`profile-avatar__glyph ${clean.avatarGlyph ? 'is-symbol' : ''}`}>{glyph}</span>
      {showStatus && <i className="profile-avatar__status" title={statusTitle} />}
    </div>
  );
}
