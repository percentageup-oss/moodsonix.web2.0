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
  Volume2,
  VolumeX,
  Loader2
} from 'lucide-react';

export const ClassicStyle: React.FC<PlayerStyleProps> = ({
  currentSong,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  volume,
  isMuted,
  repeatMode,
  isShuffled,
  isVideoOpen,
  showEmbeddedVideo,
  togglePlay,
  seekTo,
  setVolume,
  toggleMute,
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
  const artworkRef = useRef<HTMLDivElement | null>(null);
  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (artworkRef.current) {
      setVideoSlotElement(artworkRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-center w-full max-w-3xl mx-auto px-5 sm:px-8 py-4 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col md:flex-row md:items-center gap-5 md:gap-8 w-full max-w-md md:max-w-none mx-auto">
        {/* Square Familiar Artwork */}
        <div
          data-drag-handle="top-area"
          style={{ touchAction: 'none', containerType: 'size' }}
          className={cn(
            'flex-1 min-h-[160px] md:flex-none md:w-[300px] lg:w-[340px] md:h-[300px] lg:h-[340px] flex items-center justify-center',
            dragCursorClass
          )}
        >
          <div
            ref={artworkRef}
            data-drag-handle="album-art"
            onDragStart={(e) => e.preventDefault()}
            {...gestures}
            style={{
              touchAction: 'none',
              width: 'min(100cqw, 100cqh, 48vh, 340px)',
              height: 'min(100cqw, 100cqh, 48vh, 340px)',
              aspectRatio: '1 / 1'
            }}
            className={cn(
              'relative rounded-xl overflow-hidden shadow-xl bg-[var(--surface-secondary)] border border-[var(--border-color)] select-none',
              dragCursorClass
            )}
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
        </div>

        {/* Classic Controls Column */}
        <div className="flex-1 min-w-0 flex flex-col justify-center shrink-0">
          <div className="mb-4 text-center md:text-left">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] truncate">
              {currentSong.title}
            </h2>
            <div className="mt-1 truncate">
              <ArtistLinks
                artist={currentSong.artist}
                className="text-sm text-[var(--text-secondary)] truncate block"
              />
            </div>
          </div>

          {/* Thin Progress Bar */}
          <div className="w-full mb-4">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              aria-label="Seek track position"
              className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPercent}%, var(--surface-elevated) ${progressPercent}%)`
              }}
            />
            <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] mt-1.5 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Standard Transport Row */}
          <div className="flex items-center justify-between max-w-xs mx-auto md:mx-0 w-full mb-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={cn(
                'p-2 rounded-full transition-colors cursor-pointer',
                isShuffled ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              <Shuffle className="w-4 h-4" />
            </button>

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
              className="w-13 h-13 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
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

            <button
              type="button"
              onClick={cycleRepeatMode}
              aria-label="Repeat"
              className={cn(
                'p-2 rounded-full transition-colors cursor-pointer',
                repeatMode !== 'off'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          {/* Volume Slider */}
          <div className="flex items-center gap-2 max-w-[180px] mx-auto md:mx-0 w-full mb-4">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseInt(e.target.value, 10))}
              aria-label="Volume"
              className="w-full h-1 bg-[var(--surface-elevated)] rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
            />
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
            className="justify-center md:justify-start"
          />
        </div>
      </div>
    </div>
  );
};
