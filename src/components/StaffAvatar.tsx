import React from 'react';
import { resolveBusinessLogoSrc } from '../utils/marqeiUtils';

interface StaffAvatarProps {
  name?: string;
  photoBase64?: string | null;
  colorHex?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ringColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StaffAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[11px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm'
};

export const StaffAvatar: React.FC<StaffAvatarProps> = ({
  name = 'Profissional',
  photoBase64,
  colorHex = '#FF6B00',
  size = 'md',
  ringColor,
  className = ''
}) => {
  const src = resolveBusinessLogoSrc(photoBase64);
  const safeColor = (colorHex || '#FF6B00').trim() || '#FF6B00';
  const initial = (name.trim()[0] || 'P').toUpperCase();

  return (
    <span
      className={`${SIZE_CLASSES[size]} rounded-full inline-flex items-center justify-center font-extrabold shrink-0 overflow-hidden border-2 select-none ${className}`}
      style={{
        borderColor: ringColor || safeColor,
        color: safeColor,
        backgroundColor: src ? '#FFFFFF' : `${safeColor}22`
      }}
      title={name}
    >
      {src ? (
        <img
          src={src}
          alt={name}
          className="w-full h-full object-cover block"
          draggable={false}
        />
      ) : (
        initial
      )}
    </span>
  );
};
