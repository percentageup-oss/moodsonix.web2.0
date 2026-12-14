import React from 'react';
import { cn } from '../../lib/utils';

interface MoodsonixLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showVersion?: boolean;
  subtitle?: string;
  animated?: boolean;
  className?: string;
}

export const MoodsonixLogo: React.FC<MoodsonixLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showVersion = false,
  subtitle,
  animated = false,
  className
}) => {
  const boxSizes = {
    sm: 'w-8 h-8 rounded-xl',
    md: 'w-10 h-10 rounded-2xl',
    lg: 'w-20 h-20 rounded-3xl'
  }[size];

  const svgSizes = {
    sm: 'w-5 h-5',
    md: 'w-6 h-6',
    lg: 'w-12 h-12'
  }[size];

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      {/* Fixed Moodsonix Neon Green Icon Mark (always preserves brand green) */}
      <div
        className={cn(
          'relative flex items-center justify-center shrink-0 bg-[#0B120E] border border-[#3DFF8F]/25 shadow-md overflow-hidden',
          boxSizes
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(61,255,143,0.16),transparent_70%)] pointer-events-none" />
        <svg
          className={cn('relative z-10', svgSizes)}
          viewBox="0 0 512 512"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="moodsonixBrandGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3DFF8F" />
              <stop offset="100%" stopColor="#9EFF75" />
            </linearGradient>
          </defs>
          {/* Sound-wave wings + M monogram */}
          <rect
            x="104"
            y="216"
            width="28"
            height="80"
            rx="14"
            fill="url(#moodsonixBrandGrad)"
            className={animated ? 'bar-anim-1' : undefined}
          />
          <path
            d="M164 368V154c0-15.5 18.8-23.2 29.7-12.2l62.3 62.3 62.3-62.3C329.2 130.8 348 138.5 348 154v214c0 9.9-8.1 18-18 18s-18-8.1-18-18V201.5l-43.3 43.3c-7 7-18.4 7-25.4 0L200 201.5V368c0 9.9-8.1 18-18 18s-18-8.1-18-18z"
            fill="url(#moodsonixBrandGrad)"
          />
          <rect
            x="380"
            y="216"
            width="28"
            height="80"
            rx="14"
            fill="url(#moodsonixBrandGrad)"
            className={animated ? 'bar-anim-4' : undefined}
          />
        </svg>
      </div>

      {showWordmark && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'font-serif font-semibold tracking-tight lowercase text-[var(--text-primary)]',
                size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg'
              )}
            >
              moodsonix
            </span>
            {showVersion && (
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#3DFF8F]/15 text-[#3DFF8F] border border-[#3DFF8F]/30 font-semibold">
                2.0
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
