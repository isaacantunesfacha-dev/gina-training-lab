import React from 'react';
import { GinaMood } from '../types/crm';

interface GinaCharacterProps {
  mood?: GinaMood;
  size?: 'hero' | 'large' | 'medium' | 'small' | 'avatar' | 'mini';
  className?: string;
  animate?: boolean;
}

// Cada humor usa uma das poses oficiais da Gina (showcase-public/gina).
const ART: Record<GinaMood, { src: string; label: string }> = {
  listening: { src: '/gina/gina.svg', label: 'Gina, ouvindo' },
  reading_rhythm: { src: '/gina/gina-review.svg', label: 'Gina, analisando o ritmo' },
  heads_up: { src: '/gina/gina-waiting.svg', label: 'Gina, avisando' },
  drafting: { src: '/gina/gina-review.svg', label: 'Gina, escrevendo' },
  win_back: { src: '/gina/gina-approved.svg', label: 'Gina, comemorando' },
  quiet_hours: { src: '/gina/gina-closed.svg', label: 'Gina, em silêncio' },
};

const SIZES = {
  hero: { width: 280, height: 350 },
  large: { width: 200, height: 250 },
  medium: { width: 150, height: 188 },
  small: { width: 80, height: 100 },
  avatar: { width: 44, height: 44 },
  mini: { width: 28, height: 28 },
};

export const GinaCharacter: React.FC<GinaCharacterProps> = ({
  mood = 'listening',
  size = 'medium',
  className = '',
  animate = true,
}) => {
  const { width, height } = SIZES[size];
  const isAvatar = size === 'avatar' || size === 'mini';
  const { src, label } = ART[mood];
  return (
    <img
      src={src}
      alt={label}
      width={width}
      height={height}
      className={`${isAvatar ? 'object-cover object-top' : 'object-contain'} ${animate && !isAvatar ? 'float' : ''} ${className}`}
    />
  );
};
