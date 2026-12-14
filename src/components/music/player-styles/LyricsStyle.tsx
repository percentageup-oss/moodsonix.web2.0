import React, { useEffect, useRef } from 'react';
import { PlayerStyleProps } from './types';
import { useArtworkGestures } from './useArtworkGestures';
import { PlayerUtilityBar } from './PlayerUtilityBar';
import { ArtistLinks } from '../ArtistLinks';
import { useLyrics } from '../../../hooks/useLyrics';
import { formatTime, cn } from '../../../lib/utils';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Loader2,
  Music2,
  WifiOff,
  RotateCcw,
  Sparkles
} from 'lucide-react';

export const LyricsStyle: React.FC<PlayerStyleProps> = ({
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
  const miniArtRef = useRef<HTMLDivElement | null>(null);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const { lyrics, lyricsState, retryLyrics, activeLineIndex } = useLyrics(
    currentSong,
    currentTime
  );

  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (miniArtRef.current) {
      setVideoSlotElement(miniArtRef.current);
      return () => setVideoSlotElement(null);
    }
    return undefined;
  }, [setVideoSlotElement]);

  // Smoothly keep active karaoke lyric centered
  useEffect(() => {
    if (activeLineRef.current && lyricsScrollRef.current) {
      const container = lyricsScrollRef.current;
      const activeEl = activeLineRef.current;
      const targetScroll =
        activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
      container.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: 'smooth'
      });
    }
  }, [activeLineIndex]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto px-4 sm:px-8 pt-3 pb-4 gap-3 overflow-hidden">
      {/* Shrunk Artwork + Song Header Strip */}
      <div
        data-drag-handle="lyrics-top"
        style={{ touchAction: 'none' }}
        className={cn(
          'flex items-center gap-3.5 p-2.5 sm:p-3 rounded-2xl bg-[var(--surface-secondary)]/85 border border-[var(--border-color)] shrink-0',
          dragCursorClass
        )}
      >
        <div
          ref={miniArtRef}
          data-drag-handle="album-art"
          onDragStart={(e) => e.preventDefault()}
          {...gestures}
          style={{ touchAction: 'none' }}
          className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[var(--surface-elevated)] border border-[var(--border-color)] shrink-0 select-none"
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
          <h2 className="font-serif text-base sm:text-lg font-semibold text-[var(--text-primary)] truncate">
            {currentSong.title}
          </h2>
          <div className="truncate mt-0.5">
            <ArtistLinks
              artist={currentSong.artist}
              className="text-xs sm:text-sm text-[var(--text-secondary)] truncate block"
            />
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-color)] shrink-0">
          <Sparkles className="w-3 h-3 text-[var(--accent)]" />
          <span className="font-mono text-[10px] text-[var(--text-muted)] uppercase">
            {lyrics?.syncedLyrics ? 'Synced' : 'Lyrics'}
          </span>
        </div>
      </div>

      {/* Karaoke Lyrics Stage */}
      <div className="flex-1 min-h-0 flex flex-col rounded-3xl bg-[var(--surface)]/75 border border-[var(--border-color)] overflow-hidden relative">
        {lyricsState === 'loading' && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="w-6 h-6 text-[var(--accent)] animate-spin mb-3" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              Fetching synced lyrics...
            </p>
          </div>
        )}

        {lyricsState === 'networkError' && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <WifiOff className="w-9 h-9 mb-3 text-amber-400 stroke-[1.5]" />
            <p className="text-sm font-medium text-[var(--text-secondary)] mb-4">
              Couldn&apos;t load lyrics right now. Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={retryLyrics}
              className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--on-accent)] font-semibold text-xs flex items-center gap-2 hover:bg-[var(--accent-hover)] transition-all cursor-pointer glow-accent-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Lyrics</span>
            </button>
          </div>
        )}

        {(lyricsState === 'notFound' || (lyricsState === 'success' && (!lyrics || lyrics.notFound))) && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--surface-secondary)] border border-[var(--border-color)] flex items-center justify-center mb-3 text-[var(--text-muted)]">
              <Music2 className="w-6 h-6 opacity-60" />
            </div>
            <p className="font-serif text-base font-semibold text-[var(--text-primary)]">
              No lyrics found for this track
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs">
              This song might be an instrumental, live cut, or not yet indexed in LRCLIB or fallback sources.
            </p>
          </div>
        )}

        {lyricsState === 'success' && lyrics && !lyrics.notFound && (
          <div
            ref={lyricsScrollRef}
            data-scroll-container="true"
            className="flex-1 overflow-y-auto overscroll-y-contain px-4 sm:px-8 py-10 space-y-3 text-center scroll-smooth"
          >
            {lyrics.syncedLyrics && lyrics.syncedLyrics.length > 0 ? (
              lyrics.syncedLyrics.map((line, idx) => {
                const isActive = idx === activeLineIndex;
                const isPast = idx < activeLineIndex;
                return (
                  <button
                    key={`${line.time}-${idx}`}
                    ref={isActive ? activeLineRef : null}
                    type="button"
                    onClick={() => seekTo(line.time)}
                    className={cn(
                      'block w-full py-1.5 px-3 rounded-2xl transition-all duration-200 cursor-pointer text-balance',
                      isActive
                        ? 'font-serif text-xl sm:text-2xl font-bold text-[var(--accent)] scale-[1.03] bg-[var(--accent-soft)]'
                        : isPast
                        ? 'text-sm sm:text-base font-medium text-[var(--text-muted)] opacity-55 hover:opacity-95 hover:text-[var(--text-primary)]'
                        : 'text-sm sm:text-base font-medium text-[var(--text-secondary)] opacity-75 hover:opacity-100 hover:text-[var(--text-primary)]'
                    )}
                  >
                    {line.text || '♪'}
                  </button>
                );
              })
            ) : lyrics.plainLyrics ? (
              <div className="text-left max-w-xl mx-auto whitespace-pre-line text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] py-2">
                {lyrics.plainLyrics}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No lyrics available</p>
            )}

            {(lyrics.attribution || lyrics.provider) && (
              <p className="pt-6 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] opacity-75">
                {lyrics.attribution ||
                  `Source: ${lyrics.provider === 'netease' ? 'Netease' : lyrics.provider}`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Compact Controls + Seek + Utilities */}
      <div className="shrink-0 space-y-2.5 pt-1">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums w-9">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
            aria-label="Seek track position"
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progressPercent}%, var(--surface-elevated) ${progressPercent}%)`
            }}
          />
          <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums w-9 text-right">
            {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-4">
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
            className="p-2 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-12 h-12 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center hover:scale-105 active:scale-95 transition-all glow-accent-sm cursor-pointer"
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
            className="p-2 rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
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
