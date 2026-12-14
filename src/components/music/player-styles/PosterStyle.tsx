import React, { useEffect, useRef } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { formatTime, cn } from '../../../lib/utils';
import { Play, Pause, SkipBack, SkipForward, Loader2 } from 'lucide-react';

export const PosterStyle: React.FC<PlayerStyleProps> = ({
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (stageRef.current) {
      setVideoSlotElement(stageRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 relative w-full h-full flex flex-col justify-between overflow-hidden">
      {/* Full-bleed poster artwork stage */}
      <div
        ref={stageRef}
        data-drag-handle="album-art"
        onDragStart={(e) => e.preventDefault()}
        {...gestures}
        style={{ touchAction: 'none' }}
        className={cn('absolute inset-0 overflow-hidden select-none', dragCursorClass)}
      >
        <img
          src={currentSong.thumbnail}
          alt={currentSong.title}
          draggable={false}
          className={cn(
            'w-full h-full object-cover scale-105 transition-opacity duration-300 pointer-events-none',
            showEmbeddedVideo && 'opacity-0'
          )}
        />
        {/* Cinematic dark gradient for gig-poster typography contrast */}
        <div
          className={cn(
            'absolute inset-0 pointer-events-none transition-opacity duration-300',
            showEmbeddedVideo
              ? 'bg-gradient-to-t from-black/95 via-black/35 to-black/45'
              : 'bg-gradient-to-t from-[#070A08] via-[#070A08]/55 to-black/35'
          )}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, var(--accent-soft), transparent 55%)'
          }}
        />
      </div>

      {/* Top Gig Poster Stamp */}
      <div
        data-drag-handle="poster-top"
        style={{ touchAction: 'none' }}
        className={cn(
          'relative z-10 px-6 pt-4 flex items-center justify-between pointer-events-none',
          dragCursorClass
        )}
      >
        <span className="px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 font-mono text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
          Live Session Poster
        </span>
        <span className="font-mono text-[11px] text-white/75 tabular-nums bg-black/45 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      {/* Bottom Editorial Gig Poster Typography + Minimal Controls */}
      <div className="relative z-10 px-5 sm:px-8 pb-6 pt-10 flex flex-col gap-4 max-w-3xl mx-auto w-full">
        <div>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold leading-[1.05] tracking-tight text-white drop-shadow-lg line-clamp-2">
            {currentSong.title}
          </h2>
          <div className="mt-2">
            <ArtistLinks
              artist={currentSong.artist}
              className="text-base sm:text-lg font-medium text-[var(--accent)] hover:underline"
            />
          </div>
        </div>

        {/* Sleek Seek Line */}
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={(e) => seekTo(parseFloat(e.target.value))}
          aria-label="Seek track position"
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
          style={{
            background: `linear-gradient(to right, var(--accent) ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%)`
          }}
        />

        {/* Minimal Floating Glass Control Pill */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center justify-center gap-4 px-5 py-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 self-center sm:self-auto">
            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous"
              className="p-1.5 rounded-full text-white/85 hover:text-white transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-11 h-11 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center hover:scale-105 active:scale-95 transition-all glow-accent-sm cursor-pointer"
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
              className="p-1.5 rounded-full text-white/85 hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5 fill-current" />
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
            variant="minimal"
          />
        </div>
      </div>
    </div>
  );
};
