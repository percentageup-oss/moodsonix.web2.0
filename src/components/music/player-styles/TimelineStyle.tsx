import React, { useEffect, useMemo, useRef } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { formatTime, cn } from '../../../lib/utils';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Loader2,
  X
} from 'lucide-react';

export const TimelineStyle: React.FC<PlayerStyleProps> = ({
  currentSong,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  repeatMode,
  isShuffled,
  isVideoOpen,
  showEmbeddedVideo,
  togglePlay,
  seekTo,
  cycleRepeatMode,
  toggleShuffle,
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
  onPlayFromQueue,
  onRemoveFromQueue,
  onOpenQueue,
  onOpenSleepTimer,
  onOpenStylePicker,
  sleepTimerLabel,
  isSleepTimerActive,
  setVideoSlotElement,
  dragCursorClass
}) => {
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (thumbRef.current) {
      setVideoSlotElement(thumbRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const waveformBars = useMemo(
    () => [28, 52, 42, 76, 60, 88, 48, 70, 92, 54, 65, 80, 38, 74, 58, 86, 46, 68, 50, 34, 62, 44, 72, 40],
    []
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto px-5 sm:px-8 py-4 gap-4 overflow-hidden">
      {/* Compact Header Card */}
      <div
        data-drag-handle="timeline-top"
        style={{ touchAction: 'none' }}
        className={cn(
          'flex items-center gap-4 p-3.5 rounded-3xl bg-[var(--surface-secondary)]/85 border border-[var(--border-color)] shrink-0',
          dragCursorClass
        )}
      >
        <div
          ref={thumbRef}
          data-drag-handle="album-art"
          onDragStart={(e) => e.preventDefault()}
          {...gestures}
          style={{ touchAction: 'none' }}
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[var(--surface-elevated)] border border-[var(--border-color)] shrink-0 shadow-lg select-none"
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
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent)]">
            Now Playing
          </span>
          <h2 className="font-serif text-lg sm:text-2xl font-semibold text-[var(--text-primary)] truncate">
            {currentSong.title}
          </h2>
          <div className="mt-0.5 truncate">
            <ArtistLinks
              artist={currentSong.artist}
              className="text-xs sm:text-sm text-[var(--text-secondary)] truncate block"
            />
          </div>
        </div>
      </div>

      {/* Prominent Seekable Timeline Scrub Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-[var(--surface)] border border-[var(--border-color)] shrink-0 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
          <span className="text-[var(--accent)] font-semibold">{formatTime(currentTime)}</span>
          <span className="text-[10px] uppercase tracking-wider">Drag Timeline To Scrub</span>
          <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
        </div>

        {/* Visual Tick Strip + Interactive Range Scrub */}
        <div className="relative h-14 flex items-center select-none">
          <div className="absolute inset-x-0 flex items-center justify-between gap-1 h-10 pointer-events-none px-0.5">
            {waveformBars.map((heightPct, idx) => {
              const barPct = (idx / (waveformBars.length - 1)) * 100;
              const isPassed = barPct <= progressPercent;
              return (
                <span
                  key={idx}
                  style={{ height: `${heightPct}%` }}
                  className={cn(
                    'flex-1 rounded-full transition-colors duration-150',
                    isPassed ? 'bg-[var(--accent)]' : 'bg-[var(--surface-elevated)]'
                  )}
                />
              );
            })}
          </div>
          <input
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
            aria-label="Timeline scrubber"
            className="relative z-10 w-full h-12 opacity-0 cursor-pointer"
          />
        </div>

        {/* Compact Transport Controls */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Shuffle"
            className={cn(
              'p-2 rounded-full hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer',
              isShuffled ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            )}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous"
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-12 h-12 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all glow-accent-sm cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="p-2.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
          </div>

          <button
            type="button"
            onClick={cycleRepeatMode}
            aria-label="Repeat"
            className={cn(
              'p-2 rounded-full hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer',
              repeatMode !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            )}
          >
            {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Upcoming Queue Preview Underneath */}
      <div className="flex-1 min-h-0 flex flex-col rounded-3xl bg-[var(--surface-secondary)]/70 border border-[var(--border-color)] p-3.5 overflow-hidden">
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[var(--accent)]" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
              Up Next ({queue.length})
            </span>
          </div>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={onOpenQueue}
              className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              Manage all
            </button>
          )}
        </div>

        <div data-scroll-container="true" className="flex-1 overflow-y-auto overscroll-y-contain space-y-1.5 pr-1">
          {queue.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-6 text-[var(--text-muted)]">
              <p className="text-xs font-medium">Nothing queued after this track</p>
            </div>
          ) : (
            queue.slice(0, 8).map((song, idx) => (
              <div
                key={`${song.id}-${idx}`}
                className="flex items-center gap-3 p-2 rounded-2xl bg-[var(--surface)]/75 hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--border-color)] transition-all group"
              >
                <span className="font-mono text-[11px] text-[var(--text-muted)] w-5 text-center tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => onPlayFromQueue(song, idx)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <img
                    src={song.thumbnail}
                    alt={song.title}
                    className="w-10 h-10 rounded-xl object-cover shrink-0 bg-[var(--surface-elevated)]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                      {song.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{song.artist}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveFromQueue(idx)}
                  aria-label="Remove from queue"
                  className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-red-400 opacity-75 group-hover:opacity-100 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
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
        className="shrink-0"
      />
    </div>
  );
};
