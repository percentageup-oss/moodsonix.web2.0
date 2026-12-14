import React, { useEffect, useRef, useState } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { formatTime, cn } from '../../../lib/utils';
import { Play, Pause, SkipBack, SkipForward, Moon, Loader2 } from 'lucide-react';

export const BedsideStyle: React.FC<PlayerStyleProps> = ({
  currentSong,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  isVideoOpen,
  showEmbeddedVideo,
  togglePlay,
  seekTo,
  nextTrack,
  previousTrack,
  toggleVideo,
  liked,
  onToggleLike,
  onAddToPlaylist,
  onShare,
  onDownload,
  isDownloading,
  queue,
  onOpenQueue,
  onOpenSleepTimer,
  onOpenStylePicker,
  sleepTimerLabel,
  isSleepTimerActive,
  setVideoSlotElement,
  dragCursorClass
}) => {
  const miniCircleRef = useRef<HTMLDivElement | null>(null);
  const [now, setNow] = useState(() => new Date());

  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (miniCircleRef.current) {
      setVideoSlotElement(miniCircleRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  });

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between w-full bg-[#040605] text-[#B7C4BC] px-6 py-6 sm:py-8 overflow-hidden">
      {/* Large Low-Contrast Night Clock & Date */}
      <div
        data-drag-handle="bedside-clock"
        style={{ touchAction: 'none' }}
        className={cn('flex-1 flex flex-col items-center justify-center text-center', dragCursorClass)}
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#5F6D65] mb-3">
          {dateLabel}
        </p>

        <div className="font-mono text-[72px] sm:text-[104px] font-semibold leading-none tracking-tight text-[#DCE6DF]/85 tabular-nums select-none">
          <span>{hours}</span>
          <span className="opacity-45 mx-1">:</span>
          <span>{minutes}</span>
        </div>

        {/* Dim Sleep Timer Pill */}
        <button
          type="button"
          onClick={onOpenSleepTimer}
          className={cn(
            'mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-mono transition-colors cursor-pointer',
            isSleepTimerActive
              ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
              : 'bg-white/[0.03] border-white/[0.07] text-[#6D7B72] hover:text-[#B7C4BC]'
          )}
        >
          <Moon className="w-3.5 h-3.5" />
          <span>{sleepTimerLabel ? `Sleep in ${sleepTimerLabel}` : 'Set sleep timer'}</span>
        </button>
      </div>

      {/* Small Round Cover + Quiet Night Controls */}
      <div className="w-full max-w-md mx-auto rounded-3xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-3.5 shrink-0">
        <div className="flex items-center gap-3.5">
          <div
            ref={miniCircleRef}
            data-drag-handle="album-art"
            onDragStart={(e) => e.preventDefault()}
            {...gestures}
            style={{ touchAction: 'none' }}
            className="relative w-14 h-14 rounded-full overflow-hidden border border-white/10 bg-black/50 shrink-0 select-none opacity-80"
          >
            <img
              src={currentSong.thumbnail}
              alt={currentSong.title}
              draggable={false}
              className={cn(
                'w-full h-full object-cover transition-opacity duration-200 pointer-events-none',
                showEmbeddedVideo && 'opacity-0'
              )}
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="font-serif text-base font-medium text-[#CDD8D1]/90 truncate">
              {currentSong.title}
            </h2>
            <div className="truncate mt-0.5">
              <ArtistLinks
                artist={currentSong.artist}
                className="text-xs text-[#6E7C74] truncate block"
              />
            </div>
          </div>

          {/* Tiny Low-Contrast Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous"
              className="p-2 rounded-full text-[#7C8B82] hover:text-[#C5D1CA] hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-white/[0.08] border border-white/10 text-[#DCE6DF] flex items-center justify-center hover:bg-white/[0.14] transition-colors cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="p-2 rounded-full text-[#7C8B82] hover:text-[#C5D1CA] hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>

        {/* Dim Thin Scrubber */}
        <div className="space-y-1">
          <input
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
            aria-label="Seek track position"
            className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[var(--accent)] opacity-75"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progressPercent}%, rgba(255,255,255,0.08) ${progressPercent}%)`
            }}
          />
          <div className="flex justify-between font-mono text-[10px] text-[#5B6860] tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <PlayerUtilityBar
          isVideoOpen={isVideoOpen}
          toggleVideo={toggleVideo}
          liked={liked}
          onToggleLike={onToggleLike}
          onAddToPlaylist={onAddToPlaylist}
          onOpenQueue={onOpenQueue}
          queueCount={queue.length}
          onOpenSleepTimer={onOpenSleepTimer}
          isSleepTimerActive={isSleepTimerActive}
          sleepTimerLabel={sleepTimerLabel}
          onDownload={onDownload}
          isDownloading={isDownloading}
          onShare={onShare}
          variant="bedside"
        />
      </div>
    </div>
  );
};
