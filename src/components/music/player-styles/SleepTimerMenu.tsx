import React, { useState } from 'react';
import { useSleepTimer } from '../../../context/SleepTimerContext';
import { formatTime, cn } from '../../../lib/utils';
import { Moon, Check, X } from 'lucide-react';

interface SleepTimerMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_MINUTES = [15, 30, 45, 60];

export const SleepTimerMenu: React.FC<SleepTimerMenuProps> = ({ isOpen, onClose }) => {
  const {
    mode,
    remainingSeconds,
    isFading,
    isActive,
    startMinutes,
    startEndOfTrack,
    cancelTimer
  } = useSleepTimer();

  const [customMinutes, setCustomMinutes] = useState('20');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[56] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        data-no-drag="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[var(--surface-elevated)] border border-[var(--border-color)] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                Sleep Timer
              </h3>
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                {isActive
                  ? mode === 'end_of_track'
                    ? 'Stops at end of track'
                    : isFading
                    ? `Fading out (${formatTime(remainingSeconds)})`
                    : `${formatTime(remainingSeconds)} remaining`
                  : 'Fades volume out over last 10s'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sleep timer"
            className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {PRESET_MINUTES.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => {
                startMinutes(mins);
                onClose();
              }}
              className="px-3.5 py-2.5 rounded-2xl bg-[var(--surface)] hover:bg-[var(--surface-secondary)] border border-[var(--border-color)] hover:border-[var(--accent)]/50 text-xs font-medium text-[var(--text-primary)] transition-all text-left flex items-center justify-between cursor-pointer"
            >
              <span>{mins} minutes</span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">{mins}m</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            startEndOfTrack();
            onClose();
          }}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-2xl border text-xs font-medium flex items-center justify-between transition-all cursor-pointer',
            mode === 'end_of_track'
              ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
              : 'bg-[var(--surface)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--accent)]/50'
          )}
        >
          <span>End of current track</span>
          {mode === 'end_of_track' && <Check className="w-4 h-4" />}
        </button>

        {/* Custom Minutes */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = parseInt(customMinutes, 10);
            if (Number.isFinite(parsed) && parsed > 0) {
              startMinutes(parsed);
              onClose();
            }
          }}
          className="flex items-center gap-2 pt-1"
        >
          <input
            type="number"
            min={1}
            max={360}
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            placeholder="Minutes"
            className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-color)] focus:border-[var(--accent)] focus:outline-none text-xs font-mono text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            Set
          </button>
        </form>

        {isActive && (
          <button
            type="button"
            onClick={() => {
              cancelTimer();
              onClose();
            }}
            className="w-full py-2.5 rounded-full bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-semibold text-red-400 transition-colors cursor-pointer"
          >
            Turn Off Sleep Timer
          </button>
        )}
      </div>
    </div>
  );
};
