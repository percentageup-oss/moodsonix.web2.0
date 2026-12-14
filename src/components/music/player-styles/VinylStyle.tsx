import React, { useEffect, useRef } from 'react';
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
  Loader2
} from 'lucide-react';

export const VinylStyle: React.FC<PlayerStyleProps> = ({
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
  onOpenQueue,
  onOpenSleepTimer,
  onOpenStylePicker,
  sleepTimerLabel,
  isSleepTimerActive,
  setVideoSlotElement,
  dragCursorClass
}) => {
  const discSlotRef = useRef<HTMLDivElement | null>(null);
  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (discSlotRef.current) {
      setVideoSlotElement(discSlotRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-center w-full max-w-4xl mx-auto px-5 sm:px-8 py-3 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-10 max-w-md lg:max-w-none mx-auto w-full">
        {/* Turntable / Vinyl Disc Area */}
        <div
          data-drag-handle="top-area"
          style={{ touchAction: 'none', containerType: 'size' }}
          className={cn(
            'flex-1 min-h-[190px] lg:h-full w-full flex items-center justify-center relative mb-3 lg:mb-0',
            dragCursorClass
          )}
        >
          {/* Ambient radial glow beneath disc */}
          <div
            className="absolute w-64 h-64 rounded-full blur-3xl opacity-35 pointer-events-none transition-opacity duration-500"
            style={{ background: 'radial-gradient(circle, var(--accent-glow), transparent 70%)' }}
          />

          <div
            ref={discSlotRef}
            data-drag-handle="album-art"
            onDragStart={(e) => e.preventDefault()}
            {...gestures}
            style={{
              touchAction: 'none',
              width: 'min(100cqw, 100cqh, 52vh, 360px)',
              height: 'min(100cqw, 100cqh, 52vh, 360px)',
              aspectRatio: '1 / 1'
            }}
            className={cn(
              'relative rounded-full flex items-center justify-center shadow-2xl border border-white/10 select-none overflow-hidden',
              dragCursorClass
            )}
          >
            {/* Spinning Vinyl Platter */}
            <div
              style={{
                animationPlayState: isPlaying ? 'running' : 'paused',
                background:
                  'radial-gradient(circle at center, #1b221e 0%, #0a0d0b 36%, #141916 44%, #090c0a 56%, #141916 68%, #070908 82%, #111613 100%)'
              }}
              className={cn(
                'w-full h-full rounded-full flex items-center justify-center relative animate-vinyl-spin transition-opacity duration-200 pointer-events-none',
                showEmbeddedVideo && 'opacity-0'
              )}
            >
              {/* Subtle vinyl highlight sheen */}
              <div
                className="absolute inset-0 rounded-full opacity-30 pointer-events-none"
                style={{
                  background:
                    'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.22) 32deg, transparent 70deg, transparent 180deg, rgba(255,255,255,0.16) 212deg, transparent 250deg)'
                }}
              />
              {/* Concentric groove rings */}
              <div className="absolute inset-[9%] rounded-full border border-white/[0.06]" />
              <div className="absolute inset-[18%] rounded-full border border-white/[0.05]" />
              <div className="absolute inset-[27%] rounded-full border border-white/[0.05]" />

              {/* Center Album Art Label */}
              <div className="relative w-[44%] h-[44%] rounded-full overflow-hidden border-[3px] border-[var(--accent)]/65 shadow-xl">
                <img
                  src={currentSong.thumbnail}
                  alt={currentSong.title}
                  draggable={false}
                  className="w-full h-full object-cover"
                />
                {/* Spindle Hole */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full bg-[#070A08] border-2 border-white/35 shadow-inner" />
                </div>
              </div>
            </div>

            {/* Subtle tonearm accent dot when not in video view */}
            {!showEmbeddedVideo && (
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 pointer-events-none">
                <span className="text-[10px] font-mono text-[var(--accent)] uppercase tracking-wider">
                  {isPlaying ? '33 RPM · Spinning' : 'Paused'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Info + Transport + Utility */}
        <div className="flex flex-col justify-center shrink-0">
          <div className="text-center lg:text-left mb-3.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[10px] uppercase tracking-wider mb-1.5">
              Wax Pressing · Hold Art For Styles
            </span>
            <h2 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold truncate text-[var(--text-primary)]">
              {currentSong.title}
            </h2>
            <div className="mt-1 truncate">
              <ArtistLinks
                artist={currentSong.artist}
                className="text-sm sm:text-base text-[var(--text-secondary)] truncate block"
              />
            </div>
          </div>

          <div className="w-full mb-3.5">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              aria-label="Seek track position"
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPercent}%, var(--surface-elevated) ${progressPercent}%)`
              }}
            />
            <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] mt-1.5 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between max-w-sm mx-auto lg:mx-0 w-full mb-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={cn(
                'p-2.5 rounded-full hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer',
                isShuffled ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              )}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous"
              className="p-3 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all glow-accent cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="p-3 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              aria-label="Repeat"
              className={cn(
                'p-2.5 rounded-full hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer',
                repeatMode !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              )}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
            </button>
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
            className="justify-center lg:justify-start"
          />
        </div>
      </div>
    </div>
  );
};
