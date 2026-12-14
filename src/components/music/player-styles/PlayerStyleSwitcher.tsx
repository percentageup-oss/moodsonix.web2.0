import React, { useEffect } from 'react';
import { PLAYER_STYLES } from './types';
import type { PlayerStyleId } from '../../../context/PlayerStyleContext';
import { cn } from '../../../lib/utils';
import { X } from 'lucide-react';

interface PlayerStyleSwitcherProps {
  isOpen: boolean;
  onClose: () => void;
  selectedStyle: PlayerStyleId;
  onSelectStyle: (style: PlayerStyleId) => void;
}

const MiniStylePreview: React.FC<{ id: PlayerStyleId; active: boolean }> = ({ id, active }) => {
  const accentFill = active ? 'var(--on-accent)' : 'var(--accent)';
  const mutedFill = active ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.22)';

  switch (id) {
    case 'flagship':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-between shrink-0">
          <div className="w-full h-3 rounded-sm" style={{ backgroundColor: accentFill, opacity: 0.85 }} />
          <div className="w-3/4 h-0.5 rounded-full" style={{ backgroundColor: mutedFill }} />
          <div className="w-full h-0.5 rounded-full" style={{ backgroundColor: accentFill }} />
        </div>
      );
    case 'classic':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-between shrink-0">
          <div className="w-3.5 h-3.5 mx-auto rounded-[2px]" style={{ backgroundColor: mutedFill }} />
          <div className="w-full h-0.5 rounded-full" style={{ backgroundColor: accentFill }} />
        </div>
      );
    case 'vinyl':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 flex items-center justify-center shrink-0">
          <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center" style={{ borderColor: mutedFill }}>
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: accentFill }} />
          </div>
        </div>
      );
    case 'ipod':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-0.5 flex flex-col items-center justify-between shrink-0">
          <div className="w-4 h-2 rounded-[2px]" style={{ backgroundColor: mutedFill }} />
          <div className="w-3.5 h-3.5 rounded-full border flex items-center justify-center" style={{ borderColor: accentFill }}>
            <div className="w-1 h-1 rounded-full" style={{ backgroundColor: accentFill }} />
          </div>
        </div>
      );
    case 'poster':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-end shrink-0 relative overflow-hidden">
          <div className="absolute inset-0 opacity-30" style={{ backgroundColor: accentFill }} />
          <div className="relative w-full h-1 rounded-sm" style={{ backgroundColor: accentFill }} />
          <div className="relative w-2/3 h-0.5 rounded-sm mt-0.5" style={{ backgroundColor: mutedFill }} />
        </div>
      );
    case 'timeline':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-between shrink-0">
          <div className="w-full h-1 rounded-full" style={{ backgroundColor: accentFill }} />
          <div className="space-y-0.5">
            <div className="w-full h-0.5 rounded-full" style={{ backgroundColor: mutedFill }} />
            <div className="w-4/5 h-0.5 rounded-full" style={{ backgroundColor: mutedFill }} />
          </div>
        </div>
      );
    case 'lyrics':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-center gap-0.5 shrink-0">
          <div className="w-4 h-0.5 rounded-full mx-auto" style={{ backgroundColor: mutedFill }} />
          <div className="w-5 h-1 rounded-full mx-auto" style={{ backgroundColor: accentFill }} />
          <div className="w-3.5 h-0.5 rounded-full mx-auto" style={{ backgroundColor: mutedFill }} />
        </div>
      );
    case 'bedside':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/40 border border-white/10 p-1 flex flex-col items-center justify-center shrink-0">
          <span className="text-[7px] font-mono leading-none font-bold" style={{ color: accentFill }}>
            23:40
          </span>
        </div>
      );
    case 'video':
      return (
        <div className="w-7 h-7 rounded-lg bg-black/25 border border-white/15 p-1 flex flex-col justify-between shrink-0">
          <div className="w-full h-3 rounded-[2px] border flex items-center justify-center" style={{ borderColor: accentFill }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accentFill }} />
          </div>
          <div className="w-full h-0.5 rounded-full" style={{ backgroundColor: mutedFill }} />
        </div>
      );
  }
};

export const PlayerStyleSwitcher: React.FC<PlayerStyleSwitcherProps> = ({
  isOpen,
  onClose,
  selectedStyle,
  onSelectStyle
}) => {
  const activeIndex = Math.max(
    0,
    PLAYER_STYLES.findIndex((s) => s.id === selectedStyle)
  );
  const counterLabel = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
    PLAYER_STYLES.length
  ).padStart(2, '0')}`;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        const next = PLAYER_STYLES[(activeIndex + 1) % PLAYER_STYLES.length];
        onSelectStyle(next.id);
      } else if (e.key === 'ArrowLeft') {
        const prev =
          PLAYER_STYLES[(activeIndex - 1 + PLAYER_STYLES.length) % PLAYER_STYLES.length];
        onSelectStyle(prev.id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, onClose, onSelectStyle]);

  if (!isOpen) return null;

  return (
    <div
      data-no-drag="true"
      className="fixed inset-x-0 bottom-0 sm:inset-0 z-[58] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[var(--surface-glass)] backdrop-blur-2xl border border-[var(--border-color)] shadow-2xl p-4 sm:p-5 space-y-3.5"
      >
        {/* Header with mono counter */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--accent)] font-semibold">
              Player Style
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {counterLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
              Tip: Long-press artwork anytime
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close style picker"
              className="p-1.5 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal row of pill chips with mini preview */}
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x">
          {PLAYER_STYLES.map((style, idx) => {
            const isSelected = style.id === selectedStyle;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => {
                  onSelectStyle(style.id);
                }}
                className={cn(
                  'snap-start shrink-0 flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-full border transition-all duration-200 cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold glow-accent-sm scale-[1.02]'
                    : 'bg-[var(--surface-secondary)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--accent)]/45 hover:bg-[var(--surface-elevated)]'
                )}
              >
                <MiniStylePreview id={style.id} active={isSelected} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'font-mono text-[10px] tabular-nums',
                        isSelected ? 'opacity-75' : 'text-[var(--text-muted)]'
                      )}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-semibold leading-none">{style.name}</span>
                  </div>
                  <p
                    className={cn(
                      'text-[10px] leading-tight mt-0.5',
                      isSelected ? 'opacity-80' : 'text-[var(--text-muted)]'
                    )}
                  >
                    {style.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
