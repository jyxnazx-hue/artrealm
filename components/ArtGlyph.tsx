import React from 'react';

export type GlyphName =
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'search'
  | 'pin-target'
  | 'close';

interface ArtGlyphProps {
  name: GlyphName;
  size?: number;
  className?: string;
}

export const ArtGlyph: React.FC<ArtGlyphProps> = ({
  name,
  size = 14,
  className,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.35,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'chevron-left':
      return (
        <svg {...common}>
          <path d="M10 3.5L5.5 8L10 12.5" />
        </svg>
      );
    case 'chevron-right':
      return (
        <svg {...common}>
          <path d="M6 3.5L10.5 8L6 12.5" />
        </svg>
      );
    case 'chevron-down':
      return (
        <svg {...common}>
          <path d="M4 6.5L8 10.5L12 6.5" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="7.25" cy="7.25" r="4.5" />
          <path d="M10.75 10.75L13.75 13.75" />
        </svg>
      );
    case 'pin-target':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="4.25" />
          <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" />
          <path d="M8 1.75V3.5M8 12.5V14.25M1.75 8H3.5M12.5 8H14.25" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" />
        </svg>
      );
  }
};

export default ArtGlyph;