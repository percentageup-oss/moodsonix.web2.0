import React, { useState } from 'react';
import { cn } from '../../../lib/utils';
import { QualityMenu } from '../QualityMenu';
import {
  Tv,
  Heart,
  FolderPlus,
  ListMusic,
  Moon,
  Sliders,
  Download,
  Share2,
  Loader2
} from 'lucide-react';

interface PlayerUtilityBarProps {
  isVideoOpen: boolean;
  toggleVideo: () => void;
  liked: boolean;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onOpenQueue: () => void;
  queueCount: number;
  onOpenSleepTimer: () => void;
  isSleepTimerActive: boolean;
  sleepTimerLabel: string | null;
  onDownload: () => void;
  isDownloading: boolean;
  onShare?: () => void;
  variant?: 'default' | 'minimal' | 'bedside';
  className?: string;
}

export const PlayerUtilityBar: React.FC<PlayerUtilityBarProps> = ({
  isVideoOpen,
  toggleVideo,
  liked,
  onToggleLike,
  onAddToPlaylist,
  onOpenQueue,
  queueCount,
  onOpenSleepTimer,
  isSleepTimerActive,
  sleepTimerLabel,
  onDownload,
  isDownloading,
  onShare,
  variant = 'default',
  className
}) => {
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  const btnBase = cn(
    'relative min-h-[38px] px-2.5 py-1.5 rounded-full flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer shrink-0',
    variant === 'bedside'
      ? 'text-[#738078] hover:text-[#B4C2B9] hover:bg-white/[0.04]'
      : variant === 'minimal'
      ? 'bg-black/45 backdrop-blur-md border border-white/10 text-white/85 hover:text-white hover:border-[var(--accent)]/50'
      : 'bg-[var(--surface-secondary)]/85 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]/40'
  );

  return (
    <div
      className={cn(
        'flex items-center justify-center flex-wrap gap-1.5',
        className
      )}
    >
      {/* Video Toggle */}
      <button
        type="button"
        onClick={toggleVideo}
        aria-pressed={isVideoOpen}
        title={isVideoOpen ? 'Switch to photo view' : 'Switch to video view'}
        className={cn(
          btnBase,
          isVideoOpen &&
            (variant === 'bedside'
              ? 'text-[var(--accent)] opacity-80'
              : 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold glow-accent-sm')
        )}
      >
        <Tv className="w-3.5 h-3.5" />
        <span>Video</span>
      </button>

      {/* Like */}
      <button
        type="button"
        onClick={onToggleLike}
        aria-label={liked ? 'Unlike track' : 'Like track'}
        title={liked ? 'Liked' : 'Like track'}
        className={cn(btnBase, liked && 'text-red-400 border-red-400/35')}
      >
        <Heart className={cn('w-3.5 h-3.5', liked && 'fill-current')} />
      </button>

      {/* Add to Playlist */}
      <button
        type="button"
        onClick={onAddToPlaylist}
        title="Add to playlist"
        aria-label="Add to playlist"
        className={btnBase}
      >
        <FolderPlus className="w-3.5 h-3.5" />
      </button>

      {/* Queue */}
      <button
        type="button"
        onClick={onOpenQueue}
        title="Open queue"
        aria-label="Open queue"
        className={btnBase}
      >
        <ListMusic className="w-3.5 h-3.5" />
        <span className="font-mono text-[10px] tabular-nums">{queueCount}</span>
      </button>

      {/* Sleep Timer */}
      <button
        type="button"
        onClick={onOpenSleepTimer}
        title="Sleep timer"
        aria-label="Sleep timer"
        className={cn(
          btnBase,
          isSleepTimerActive &&
            'bg-[var(--accent-soft)] border-[var(--accent)]/50 text-[var(--accent)]'
        )}
      >
        <Moon className="w-3.5 h-3.5" />
        {sleepTimerLabel && (
          <span className="font-mono text-[10px] tabular-nums">{sleepTimerLabel}</span>
        )}
      </button>

      {/* Stream Quality */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowQualityMenu(!showQualityMenu)}
          title="Stream quality"
          aria-label="Stream quality"
          className={btnBase}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Quality</span>
        </button>

        {showQualityMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowQualityMenu(false)}
            />
            <div className="absolute bottom-full right-0 mb-2 z-50">
              <QualityMenu onClose={() => setShowQualityMenu(false)} />
            </div>
          </>
        )}
      </div>

      {/* Download */}
      <button
        type="button"
        onClick={onDownload}
        disabled={isDownloading}
        title="Download audio"
        aria-label="Download audio"
        className={cn(btnBase, 'disabled:opacity-50')}
      >
        {isDownloading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
      </button>

      {/* Share */}
      {onShare && (
        <button
          type="button"
          onClick={onShare}
          title="Share song"
          aria-label="Share song"
          className={btnBase}
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
