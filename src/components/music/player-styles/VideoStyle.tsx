import React, { useEffect, useRef } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { MiniVisualizer } from '../MiniVisualizer';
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
  Tv,
  Image as ImageIcon,
  Loader2
} from 'lucide-react';

export const VideoStyle: React.FC<PlayerStyleProps> = ({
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
  isDirectAudio,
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
  setIsVideoOpen,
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
  const videoBoxRef = useRef<HTMLDivElement | null>(null);
  const autoOpenedForStyleRef = useRef(false);

  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  // Automatically bring up Video View when switching into Video player style (unless direct audio)
  useEffect(() => {
    if (!autoOpenedForStyleRef.current) {
      autoOpenedForStyleRef.current = true;
      if (!isDirectAudio && !isVideoOpen) {
        setIsVideoOpen(true);
      }
    }
  }, [isDirectAudio, isVideoOpen, setIsVideoOpen]);

  useEffect(() => {
    if (videoBoxRef.current) {
      setVideoSlotElement(videoBoxRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between w-full max-w-3xl mx-auto px-4 sm:px-8 pt-3 pb-4 gap-3.5 overflow-hidden">
      {/* Landscape 16:9 Video Stage */}
      <div
        data-drag-handle="video-stage-wrap"
        style={{ touchAction: 'none' }}
        className={cn('w-full flex items-center justify-center shrink-0', dragCursorClass)}
      >
        <div
          ref={videoBoxRef}
          data-drag-handle="album-art"
          onDragStart={(e) => e.preventDefault()}
          {...gestures}
          style={{ touchAction: 'none' }}
          className={cn(
            'relative w-full aspect-video max-h-[42dvh] rounded-3xl overflow-hidden shadow-2xl bg-black border border-[var(--border-color)] select-none',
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

          {!showEmbeddedVideo && (
            <>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none" />
              <button
                type="button"
                onClick={toggleVideo}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-xs font-semibold text-white hover:bg-[var(--accent)] hover:text-[var(--on-accent)] flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                <span>{isDirectAudio ? 'Audio Stream Only' : 'Enable Video'}</span>
              </button>
              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 pointer-events-none">
                <span className="text-[10px] font-mono text-white/80">
                  16:9 Stage · Double-tap Video / Hold Styles
                </span>
              </div>
              <div className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md pointer-events-none">
                <MiniVisualizer isPlaying={isPlaying} barCount={5} />
              </div>
            </>
          )}

          {isDirectAudio && isVideoOpen && (
            <button
              type="button"
              onClick={toggleVideo}
              className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Photo View</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Below Video */}
      <div className="flex-1 min-h-0 flex flex-col justify-end gap-3">
        <div className="text-center sm:text-left">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[var(--text-primary)] truncate">
            {currentSong.title}
          </h2>
          <div className="mt-0.5 truncate">
            <ArtistLinks
              artist={currentSong.artist}
              className="text-sm text-[var(--text-secondary)] truncate block"
            />
          </div>
        </div>

        <div className="w-full">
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
          <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] mt-1 tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="hidden sm:flex items-center gap-2 w-32">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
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

          <div className="flex items-center justify-center gap-3 sm:gap-4 flex-1 sm:flex-none">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={cn(
                'p-2 rounded-full transition-colors cursor-pointer',
                isShuffled
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
              className="w-13 h-13 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all glow-accent-sm cursor-pointer"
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

          <div className="hidden sm:block w-32" />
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
        />
      </div>
    </div>
  );
};
