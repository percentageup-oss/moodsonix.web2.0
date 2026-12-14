import React, { useEffect, useRef } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { LyricsPanel } from '../LyricsPanel';
import { SortableQueueList } from '../SortableQueueList';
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
  Heart,
  Volume2,
  VolumeX,
  Tv,
  Image as ImageIcon,
  FileText,
  ListMusic,
  Loader2,
  Disc3
} from 'lucide-react';

export const FlagshipStyle: React.FC<PlayerStyleProps> = ({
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
  liked,
  onToggleLike,
  onAddToPlaylist,
  onShare,
  onDownload,
  isDownloading,
  queue,
  onPlayFromQueue,
  onReorderQueue,
  onRemoveFromQueue,
  onQueueDragStateChange,
  onOpenQueue,
  onOpenSleepTimer,
  onOpenStylePicker,
  sleepTimerLabel,
  isSleepTimerActive,
  activeTab,
  setActiveTab,
  setVideoSlotElement,
  dragCursorClass
}) => {
  const artworkRef = useRef<HTMLDivElement | null>(null);
  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (activeTab === 'track' && artworkRef.current) {
      setVideoSlotElement(artworkRef.current);
      return () => setVideoSlotElement(null);
    }
    setVideoSlotElement(null);
    return undefined;
  }, [activeTab, setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 pt-2 overflow-hidden">
      {/* Track / Lyrics / Queue Sheet Pill Switcher */}
      <div className="flex justify-center mb-3 shrink-0" data-no-drag="true">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--surface-secondary)]/90 backdrop-blur-md border border-[var(--border-color)]">
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer',
              activeTab === 'track'
                ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold glow-accent-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <Disc3 className="w-3.5 h-3.5" />
            <span>Track</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lyrics')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer',
              activeTab === 'lyrics'
                ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold glow-accent-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Lyrics</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer',
              activeTab === 'queue'
                ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold glow-accent-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Queue ({queue.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'track' && (
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-8 max-w-md lg:max-w-none mx-auto w-full overflow-hidden">
          {/* Large Rounded Album Art */}
          <div
            data-drag-handle="top-area"
            style={{ touchAction: 'none', containerType: 'size' }}
            className={cn(
              'flex-1 min-h-[170px] lg:h-full w-full flex items-center justify-center mb-3 lg:mb-0',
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
                width: 'min(100cqw, 100cqh, 52vh, 390px)',
                height: 'min(100cqw, 100cqh, 52vh, 390px)',
                aspectRatio: '1 / 1'
              }}
              className={cn(
                'relative rounded-[28px] overflow-hidden shadow-2xl bg-[var(--surface-secondary)] border border-[var(--border-color)] group select-none',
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
                  <button
                    type="button"
                    onClick={toggleVideo}
                    className="absolute top-3 right-3 px-3 py-1.5 rounded-full backdrop-blur-md border border-white/15 text-xs font-semibold flex items-center gap-1.5 transition-all bg-black/65 text-white hover:bg-[var(--accent)] hover:text-[var(--on-accent)] cursor-pointer"
                    title="Switch to video view"
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>Video View</span>
                  </button>
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10 pointer-events-none">
                    <span className="text-[10px] font-mono text-white/75">
                      Double-tap video · Hold styles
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
                  className="absolute top-3 right-3 px-3 py-1.5 rounded-full backdrop-blur-md border border-white/15 text-xs font-semibold flex items-center gap-1.5 transition-all bg-[var(--accent)] text-[var(--on-accent)] cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photo View</span>
                </button>
              )}
            </div>
          </div>

          {/* Track Meta, Progress, Controls & Utilities */}
          <div className="flex flex-col justify-center shrink-0 w-full">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-xl sm:text-2xl lg:text-[28px] font-semibold leading-tight truncate text-[var(--text-primary)]">
                  {currentSong.title}
                </h2>
                <div className="mt-1 truncate">
                  <ArtistLinks
                    artist={currentSong.artist}
                    className="text-sm sm:text-base text-[var(--text-secondary)] truncate block"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                aria-label={liked ? 'Unlike track' : 'Like track'}
                className={cn(
                  'w-11 h-11 rounded-full flex items-center justify-center border border-[var(--border-color)] bg-[var(--surface-secondary)] hover:border-[var(--accent)]/45 transition-all cursor-pointer shrink-0',
                  liked ? 'text-red-400 border-red-400/35' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                <Heart className={cn('w-5 h-5', liked && 'fill-current')} />
              </button>
            </div>

            {/* Neon Progress Bar */}
            <div className="w-full space-y-1.5 mb-3">
              <div className="relative flex items-center py-1.5">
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
              </div>
              <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Primary Controls */}
            <div className="flex items-center justify-between w-full mb-3.5">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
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
                aria-label="Previous track"
                className="p-3 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
              >
                <SkipBack className="w-6 h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
                className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all glow-accent cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-7 h-7 fill-current" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                aria-label="Next track"
                className="p-3 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
              >
                <SkipForward className="w-6 h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={cycleRepeatMode}
                aria-label={`Repeat mode: ${repeatMode}`}
                className={cn(
                  'p-2.5 rounded-full hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer',
                  repeatMode !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                )}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
              </button>
            </div>

            {/* Volume + Full Utility Strip */}
            <div className="space-y-3 pt-3 border-t border-[var(--border-color)]">
              <div className="flex items-center gap-2.5 max-w-[200px] mx-auto lg:mx-0">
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
      )}

      {activeTab === 'lyrics' && (
        <div className="flex-1 min-h-0 max-w-2xl mx-auto w-full">
          <LyricsPanel currentSong={currentSong} />
        </div>
      )}

      {activeTab === 'queue' && (
        <div className="flex-1 min-h-0 flex flex-col max-w-2xl mx-auto w-full overflow-hidden">
          <div
            data-drag-handle="queue-header"
            style={{ touchAction: 'none' }}
            className={cn('pb-3 border-b border-[var(--border-color)] mb-3', dragCursorClass)}
          >
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
              // UP NEXT ({queue.length} TRACKS)
            </span>
          </div>
          <div
            data-scroll-container="true"
            className="flex-1 overflow-y-auto overscroll-y-contain space-y-1 pr-1"
          >
            {queue.length === 0 ? (
              <div className="py-16 text-center text-[var(--text-muted)]">
                <ListMusic className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">Your queue is empty</p>
                <p className="text-xs mt-1">Search songs or explore mood playlists to add tracks</p>
              </div>
            ) : (
              <SortableQueueList
                queue={queue}
                onPlayFromQueue={onPlayFromQueue}
                onReorder={onReorderQueue}
                onRemove={onRemoveFromQueue}
                onDragStateChange={onQueueDragStateChange}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
