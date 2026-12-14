import React, { useEffect, useRef, useState } from 'react';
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
  Loader2,
  ListMusic
} from 'lucide-react';

export const IpodStyle: React.FC<PlayerStyleProps> = ({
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
  onOpenQueue,
  onOpenSleepTimer,
  onOpenStylePicker,
  sleepTimerLabel,
  isSleepTimerActive,
  setVideoSlotElement,
  dragCursorClass
}) => {
  const lcdArtRef = useRef<HTMLDivElement | null>(null);
  const [lcdMode, setLcdMode] = useState<'now' | 'menu'>('now');

  const gestures = useArtworkGestures({
    onLongPress: onOpenStylePicker,
    onDoubleActivate: toggleVideo
  });

  useEffect(() => {
    if (lcdMode === 'now' && lcdArtRef.current) {
      setVideoSlotElement(lcdArtRef.current);
      return () => setVideoSlotElement(null);
    }
    setVideoSlotElement(null);
    return undefined;
  }, [lcdMode, setVideoSlotElement]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col items-center justify-center w-full px-4 py-3 gap-3.5 overflow-hidden">
      {/* Classic Portable Player Shell */}
      <div className="w-full max-w-[330px] sm:max-w-[350px] rounded-[34px] bg-gradient-to-b from-[#1B231E] to-[#0D1310] border border-white/15 shadow-2xl p-4 sm:p-5 flex flex-col items-center gap-4 shrink-0">
        {/* Retro Backlit Screen */}
        <div className="w-full rounded-2xl bg-[#080C0A] border-2 border-black/80 shadow-inner p-3 space-y-2.5">
          {/* LCD Status Bar */}
          <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.08] font-mono text-[10px] text-[var(--text-muted)]">
            <span className="text-[var(--accent)] font-semibold uppercase tracking-wider">
              {lcdMode === 'now' ? (isPlaying ? '▶ Playing' : '❚❚ Paused') : 'Menu / Queue'}
            </span>
            <div className="flex items-center gap-2">
              {isShuffled && <Shuffle className="w-3 h-3 text-[var(--accent)]" />}
              {repeatMode !== 'off' && (
                repeatMode === 'one' ? (
                  <Repeat1 className="w-3 h-3 text-[var(--accent)]" />
                ) : (
                  <Repeat className="w-3 h-3 text-[var(--accent)]" />
                )
              )}
              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px]">
                {queue.length} Q
              </span>
            </div>
          </div>

          {lcdMode === 'now' ? (
            <>
              <div className="flex items-center gap-3">
                <div
                  ref={lcdArtRef}
                  data-drag-handle="album-art"
                  onDragStart={(e) => e.preventDefault()}
                  {...gestures}
                  style={{ touchAction: 'none' }}
                  className={cn(
                    'relative w-20 h-20 rounded-xl overflow-hidden bg-[var(--surface-elevated)] border border-white/10 shrink-0 select-none',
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

                <div className="flex-1 min-w-0 space-y-0.5">
                  <p className="font-serif text-sm font-semibold text-white truncate">
                    {currentSong.title}
                  </p>
                  <div className="truncate">
                    <ArtistLinks
                      artist={currentSong.artist}
                      className="text-xs text-[var(--text-secondary)] truncate block"
                    />
                  </div>
                  <p className="font-mono text-[10px] text-[var(--text-muted)] pt-1">
                    {currentSong.album || 'Moodsonix Hi-Fi'}
                  </p>
                </div>
              </div>

              {/* LCD Seek Bar */}
              <div className="space-y-1 pt-0.5">
                <input
                  type="range"
                  min="0"
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  aria-label="Seek track position"
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
                  style={{
                    background: `linear-gradient(to right, var(--accent) ${progressPercent}%, #1A241E ${progressPercent}%)`
                  }}
                />
                <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="h-[118px] overflow-y-auto overscroll-y-contain space-y-1 pr-0.5 text-left">
              <button
                type="button"
                onClick={() => {
                  setLcdMode('now');
                  onOpenStylePicker();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>Switch Player Style</span>
                <span className="font-mono text-[10px]">&gt;</span>
              </button>
              <button
                type="button"
                onClick={toggleShuffle}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs text-white flex items-center justify-between cursor-pointer"
              >
                <span>Shuffle</span>
                <span className="font-mono text-[10px] text-[var(--accent)]">
                  {isShuffled ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={cycleRepeatMode}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs text-white flex items-center justify-between cursor-pointer"
              >
                <span>Repeat</span>
                <span className="font-mono text-[10px] text-[var(--accent)] uppercase">
                  {repeatMode}
                </span>
              </button>
              {queue.slice(0, 4).map((track, idx) => (
                <button
                  key={`${track.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    onPlayFromQueue(track, idx);
                    setLcdMode('now');
                  }}
                  className="w-full px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5 truncate cursor-pointer"
                >
                  <ListMusic className="w-3 h-3 text-[var(--accent)] shrink-0" />
                  <span className="truncate">{track.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Circular Tactile Click Wheel */}
        <div
          data-no-drag="true"
          className="relative w-48 h-48 sm:w-52 sm:h-52 rounded-full bg-gradient-to-b from-[#232D27] to-[#131915] border border-white/15 shadow-[inset_0_2px_10px_rgba(255,255,255,0.06),0_12px_28px_rgba(0,0,0,0.65)] flex items-center justify-center"
        >
          {/* MENU (Top) */}
          <button
            type="button"
            onClick={() => setLcdMode((prev) => (prev === 'now' ? 'menu' : 'now'))}
            aria-label="Menu"
            className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full font-mono text-[11px] font-bold tracking-widest text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
          >
            MENU
          </button>

          {/* PREV (Left) */}
          <button
            type="button"
            onClick={previousTrack}
            aria-label="Previous track"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-3 rounded-full text-[var(--text-secondary)] hover:text-white active:scale-90 transition-all cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          {/* NEXT (Right) */}
          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next track"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-3 rounded-full text-[var(--text-secondary)] hover:text-white active:scale-90 transition-all cursor-pointer"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          {/* PLAY / PAUSE (Bottom) */}
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent)] active:scale-90 transition-all flex items-center gap-0.5 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <Pause className="w-3.5 h-3.5 fill-current" />
              </>
            )}
          </button>

          {/* Center Tactile Select / Play Button */}
          <button
            type="button"
            onClick={() => {
              if (lcdMode === 'menu') {
                setLcdMode('now');
              } else {
                togglePlay();
              }
            }}
            aria-label={lcdMode === 'menu' ? 'Back to Now Playing' : isPlaying ? 'Pause' : 'Play'}
            className="w-18 h-18 rounded-full bg-gradient-to-b from-[#131915] to-[#0A0E0C] border border-white/15 shadow-inner flex items-center justify-center hover:border-[var(--accent)]/60 active:scale-95 transition-all cursor-pointer"
          >
            <div className="w-3 h-3 rounded-full bg-[var(--accent)]/80 glow-accent-sm" />
          </button>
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
