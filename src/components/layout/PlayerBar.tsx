import React, { useCallback, useRef, useState } from 'react';
import { usePlayer } from '../../context/PlayerContext';
import { useQueue } from '../../context/QueueContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { formatTime, cn } from '../../lib/utils';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  VolumeX,
  Heart,
  Sliders,
  FileText,
  ListMusic,
  Maximize2,
  AlertCircle,
  Tv,
  X,
  Loader2,
  RotateCcw,
  FolderPlus
} from 'lucide-react';
import { QualityMenu } from '../music/QualityMenu';
import { MiniVisualizer } from '../music/MiniVisualizer';
import { ArtistLinks } from '../music/ArtistLinks';

export const PlayerBar: React.FC = () => {
  const {
    currentSong,
    isPlaying,
    isLoading,
    connectionError,
    retryCurrentSong,
    clearConnectionError,
    currentTime,
    duration,
    volume,
    isMuted,
    repeatMode,
    isShuffled,
    togglePlay,
    seekTo,
    setVolume,
    toggleMute,
    cycleRepeatMode,
    toggleShuffle,
    nextTrack,
    previousTrack,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    setIsNowPlayingDraggingOpen,
    nowPlayingDragUpPxRef,
    nowPlayingSheetControlsRef,
    isVideoOpen,
    toggleVideo,
    playerError,
    clearPlayerError
  } = usePlayer();

  const { toggleLike, isLiked } = useQueue();
  const { setAddToPlaylistTarget } = usePlaylists();
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  const footerRef = useRef<HTMLElement | null>(null);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number | null;
    eligible: boolean;
    active: boolean;
    captured: boolean;
    startX: number;
    startY: number;
    startTime: number;
    currentDragUpPx: number;
    samples: Array<{ y: number; t: number }>;
  }>({
    pointerId: null,
    eligible: false,
    active: false,
    captured: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    currentDragUpPx: 0,
    samples: []
  });

  const DRAG_SLOP_PX = 6;
  const OPEN_DISTANCE_PX = 80;
  const OPEN_VELOCITY_PX_MS = 0.5;

  const handleBarPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (isNowPlayingOpen) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Never start swipe if touch/pointer begins on interactive controls or sliders
      if (target.closest('button, a, input, select, textarea, [role="slider"], [data-no-drag]')) {
        dragRef.current.eligible = false;
        return;
      }

      const now = performance.now();
      dragRef.current = {
        pointerId: e.pointerId,
        eligible: true,
        active: false,
        captured: false,
        startX: e.clientX,
        startY: e.clientY,
        startTime: now,
        currentDragUpPx: 0,
        samples: [{ y: e.clientY, t: now }]
      };
    },
    [isNowPlayingOpen]
  );

  const handleBarPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = dragRef.current;
      if (!g.eligible || g.pointerId !== e.pointerId) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY; // Negative when dragging UP

      if (!g.active) {
        // Cancel if user drags down
        if (dy > DRAG_SLOP_PX) {
          g.eligible = false;
          return;
        }

        // Wait for minimal drag slop so taps still open normally
        if (Math.abs(dy) < DRAG_SLOP_PX && Math.abs(dx) < DRAG_SLOP_PX) {
          return;
        }

        // Reject horizontal gestures
        if (Math.abs(dx) > Math.abs(dy)) {
          g.eligible = false;
          return;
        }

        if (dy <= -DRAG_SLOP_PX) {
          g.active = true;
          const initialUpPx = Math.max(0, -dy);
          g.currentDragUpPx = initialUpPx;
          nowPlayingDragUpPxRef.current = initialUpPx;
          setIsNowPlayingDraggingOpen(true);

          try {
            footerRef.current?.setPointerCapture(e.pointerId);
            g.captured = true;
          } catch {}
        } else {
          return;
        }
      }

      const viewportH = Math.max(window.innerHeight || 800, 1);
      const dragUpPx = Math.max(0, Math.min(viewportH, g.startY - e.clientY));
      g.currentDragUpPx = dragUpPx;
      nowPlayingDragUpPxRef.current = dragUpPx;

      const now = performance.now();
      g.samples.push({ y: e.clientY, t: now });
      if (g.samples.length > 6) {
        g.samples.shift();
      }

      nowPlayingSheetControlsRef.current?.updateDrag(dragUpPx);
    },
    [nowPlayingDragUpPxRef, nowPlayingSheetControlsRef, setIsNowPlayingDraggingOpen]
  );

  const finishBarDrag = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const g = dragRef.current;
      if (g.pointerId !== e.pointerId) return;

      if (g.captured) {
        try {
          footerRef.current?.releasePointerCapture(e.pointerId);
        } catch {}
      }

      const wasActive = g.active;
      const finalDragUpPx = g.currentDragUpPx;
      const samples = g.samples;
      const startY = g.startY;
      const startTime = g.startTime;

      g.pointerId = null;
      g.eligible = false;
      g.active = false;
      g.captured = false;
      g.currentDragUpPx = 0;

      if (!wasActive) return;

      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 180);

      const now = performance.now();
      const recent = samples.filter((s) => now - s.t <= 100);
      const refSample = recent[0] ?? samples[0] ?? { y: startY, t: startTime };
      const latestSample = samples[samples.length - 1] ?? refSample;
      const dt = Math.max(1, latestSample.t - refSample.t);
      const velocityUp = (refSample.y - latestSample.y) / dt; // positive px/ms upward

      const shouldOpen =
        e.type !== 'pointercancel' &&
        (finalDragUpPx > OPEN_DISTANCE_PX || (finalDragUpPx > 12 && velocityUp > OPEN_VELOCITY_PX_MS));

      if (nowPlayingSheetControlsRef.current) {
        nowPlayingSheetControlsRef.current.finishDrag(shouldOpen, finalDragUpPx);
      } else {
        setIsNowPlayingDraggingOpen(false);
        if (shouldOpen) {
          setIsNowPlayingOpen(true);
        }
      }
    },
    [nowPlayingSheetControlsRef, setIsNowPlayingDraggingOpen, setIsNowPlayingOpen]
  );

  if (!currentSong) return null;

  const liked = isLiked(currentSong.id);
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <>
      {/* Connection Error Banner with Retry button */}
      {connectionError && (
        <div className="fixed bottom-24 md:bottom-28 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-4 py-2 rounded-full bg-[var(--surface-elevated)] border border-[var(--accent)] text-xs shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-[var(--accent)]" />
          <span className="font-medium text-[var(--text-primary)]">{connectionError}</span>
          <button
            onClick={retryCurrentSong}
            className="px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--on-accent)] font-semibold hover:bg-[var(--accent-hover)] transition-colors active:scale-95 flex items-center gap-1.5 cursor-pointer ml-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <button onClick={clearConnectionError} className="p-1 ml-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Player Error Banner if video blocked */}
      {playerError && (
        <div className="fixed bottom-24 md:bottom-28 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/90 text-white text-xs shadow-xl backdrop-blur-md">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{playerError}</span>
          <button onClick={clearPlayerError} className="p-0.5 ml-2 hover:opacity-80">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Floating Glass Player Bar */}
      <footer
        ref={footerRef}
        onPointerDown={handleBarPointerDown}
        onPointerMove={handleBarPointerMove}
        onPointerUp={finishBarDrag}
        onPointerCancel={finishBarDrag}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        style={{ touchAction: 'none' }}
        className="fixed bottom-[70px] left-2.5 right-2.5 md:bottom-3 md:left-[268px] md:right-4 z-30 rounded-[24px] bg-[var(--surface-glass)] backdrop-blur-2xl border border-[var(--border-color)] shadow-2xl px-4 py-2.5 md:py-3 select-none overflow-hidden"
      >
        {/* MOBILE MINI-PLAYER (compact row) */}
        <div
          onClick={() => {
            if (!suppressClickRef.current) {
              setIsNowPlayingOpen(true);
            }
          }}
          className="md:hidden flex items-center justify-between gap-3 cursor-pointer"
        >
          {/* Track info & Artwork */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[var(--surface-secondary)] border border-[var(--border-color)]">
              <img
                src={currentSong.thumbnail}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <MiniVisualizer isPlaying={isPlaying} barCount={3} />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-xs truncate text-[var(--text-primary)]">
                {currentSong.title}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                <ArtistLinks artist={currentSong.artist} className="truncate block" />
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={toggleVideo}
              className={cn(
                'p-2 rounded-full transition-colors',
                isVideoOpen
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
              title={isVideoOpen ? 'Hide video' : 'Show video'}
              aria-label="Toggle video preview"
            >
              <Tv className="w-4 h-4" />
            </button>

            <button
              onClick={() => setAddToPlaylistTarget(currentSong)}
              className="p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
              title="Add to playlist"
              aria-label="Add to playlist"
            >
              <FolderPlus className="w-4 h-4" />
            </button>

            <button
              onClick={() => toggleLike(currentSong)}
              className={cn(
                'p-2 rounded-full transition-colors',
                liked ? 'text-red-500' : 'text-[var(--text-muted)]'
              )}
            >
              <Heart className={cn('w-4 h-4', liked && 'fill-current')} />
            </button>

            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-md active:scale-95 glow-accent-sm"
              title={isLoading ? 'Loading...' : isPlaying ? 'Pause' : 'Play'}
              aria-label={isLoading ? 'Loading song' : isPlaying ? 'Pause song' : 'Play song'}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[var(--on-accent)]" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
          </div>

          {/* Mobile progress line along top */}
          <div
            className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--surface-secondary)] pointer-events-none"
          >
            <div
              className="h-full bg-[var(--accent)] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* DESKTOP FULL PLAYER (3 columns) */}
        <div className="hidden md:flex items-center justify-between gap-6 max-w-7xl mx-auto">
          {/* Left: Artwork, Title, Artist, Like */}
          <div className="flex items-center gap-3 w-1/4 min-w-[200px]">
            <div
              onClick={() => setIsNowPlayingOpen(true)}
              className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[var(--surface-secondary)] border border-[var(--border-color)] cursor-pointer group"
            >
              <img
                src={currentSong.thumbnail}
                alt={currentSong.title}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Maximize2 className="w-4 h-4 text-white" />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p
                onClick={() => setIsNowPlayingOpen(true)}
                className="font-medium text-xs truncate text-[var(--text-primary)] hover:underline cursor-pointer"
              >
                {currentSong.title}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                <ArtistLinks artist={currentSong.artist} className="truncate block" />
              </p>
            </div>

            <button
              onClick={() => toggleLike(currentSong)}
              className={cn(
                'p-2 rounded-lg transition-colors hover:bg-[var(--surface)] cursor-pointer',
                liked ? 'text-red-500' : 'text-[var(--text-muted)] hover:text-white'
              )}
            >
              <Heart className={cn('w-4 h-4', liked && 'fill-current')} />
            </button>

            <button
              onClick={() => setAddToPlaylistTarget(currentSong)}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
              title="Add to playlist"
              aria-label="Add to playlist"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          {/* Center: Controls & Seek Bar */}
          <div className="flex flex-col items-center flex-1 max-w-xl">
            {/* Buttons */}
            <div className="flex items-center gap-4 mb-1">
              <button
                onClick={toggleShuffle}
                className={cn(
                  'p-1.5 rounded-lg hover:bg-[var(--surface)] transition-colors',
                  isShuffled ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-white'
                )}
                title={isShuffled ? 'Shuffle on' : 'Shuffle off'}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                onClick={previousTrack}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface)] transition-colors"
                title="Previous track"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>

              <button
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all glow-accent-sm"
                title={isLoading ? 'Loading...' : isPlaying ? 'Pause' : 'Play'}
                aria-label={isLoading ? 'Loading song' : isPlaying ? 'Pause song' : 'Play song'}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--on-accent)]" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                onClick={nextTrack}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface)] transition-colors"
                title="Next track"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>

              <button
                onClick={cycleRepeatMode}
                className={cn(
                  'p-1.5 rounded-lg hover:bg-[var(--surface)] transition-colors',
                  repeatMode !== 'off' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-white'
                )}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            {/* Seek Bar */}
            <div className="w-full flex items-center gap-2">
              <span className="text-[10px] font-mono text-[var(--text-muted)] w-8 text-right">
                {formatTime(currentTime)}
              </span>
              <div className="flex-1 relative flex items-center group">
                <input
                  type="range"
                  min="0"
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  className="w-full h-1 bg-[var(--surface)] rounded appearance-none cursor-pointer accent-[var(--accent)]"
                  style={{
                    background: `linear-gradient(to right, var(--accent) ${progressPercent}%, var(--surface) ${progressPercent}%)`
                  }}
                />
              </div>
              <span className="text-[10px] font-mono text-[var(--text-muted)] w-8">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Right: Video Dock, Quality, Lyrics, Volume, Expand */}
          <div className="flex items-center justify-end gap-2.5 w-1/4 min-w-[200px]">
            {/* Video Player Toggle */}
            <button
              onClick={toggleVideo}
              className={cn(
                'px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 text-xs',
                isVideoOpen
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]'
              )}
              title={isVideoOpen ? 'Close video window' : 'Watch video stream'}
            >
              <Tv className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px]">Video</span>
            </button>

            {/* Lyrics opener */}
            <button
              onClick={() => setIsNowPlayingOpen(true)}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface)] transition-colors"
              title="View lyrics"
            >
              <FileText className="w-4 h-4" />
            </button>

            {/* Stream Quality Menu */}
            <div className="relative">
              <button
                onClick={() => setShowQualityMenu(!showQualityMenu)}
                className="p-2 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface)] transition-colors"
                title="Stream quality"
              >
                <Sliders className="w-4 h-4" />
              </button>

              {showQualityMenu && (
                <>
                  <div
                    data-no-drag="true"
                    className="fixed inset-0 z-40"
                    onClick={() => setShowQualityMenu(false)}
                  />
                  <div data-no-drag="true" className="absolute bottom-full right-0 mb-3 z-50">
                    <QualityMenu onClose={() => setShowQualityMenu(false)} />
                  </div>
                </>
              )}
            </div>

            {/* Volume */}
            <div className="flex items-center gap-1.5 w-28">
              <button
                onClick={toggleMute}
                className="text-[var(--text-muted)] hover:text-white p-1"
                title={isMuted ? 'Unmute' : 'Mute'}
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
                className="w-full h-1 bg-[var(--surface)] rounded appearance-none cursor-pointer accent-[var(--accent)]"
              />
            </div>

            {/* Fullscreen Expand */}
            <button
              onClick={() => setIsNowPlayingOpen(!isNowPlayingOpen)}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface)] transition-colors"
              title="Open full player"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
};
