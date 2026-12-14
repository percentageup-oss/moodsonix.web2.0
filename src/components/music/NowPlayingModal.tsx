import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePlayer } from '../../context/PlayerContext';
import { useQueue } from '../../context/QueueContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { usePlayerStyle } from '../../context/PlayerStyleContext';
import { useSleepTimer } from '../../context/SleepTimerContext';
import { useToast } from '../../context/ToastContext';
import { downloadTrackAudio } from '../../lib/downloadTrack';
import { formatTime, cn } from '../../lib/utils';
import { ChevronDown, Share2, Sparkles } from 'lucide-react';
import { PLAYER_STYLES, PlayerStyleProps } from './player-styles/types';
import { PlayerStyleSwitcher } from './player-styles/PlayerStyleSwitcher';
import { PlayerQueueDrawer } from './player-styles/PlayerQueueDrawer';
import { SleepTimerMenu } from './player-styles/SleepTimerMenu';
import { FlagshipStyle } from './player-styles/FlagshipStyle';
import { ClassicStyle } from './player-styles/ClassicStyle';
import { VinylStyle } from './player-styles/VinylStyle';
import { PosterStyle } from './player-styles/PosterStyle';
import { TimelineStyle } from './player-styles/TimelineStyle';
import { LyricsStyle } from './player-styles/LyricsStyle';
import { VideoStyle } from './player-styles/VideoStyle';
import { BedsideStyle } from './player-styles/BedsideStyle';
import { IpodStyle } from './player-styles/IpodStyle';

interface NowPlayingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShare?: () => void;
}

interface PointerSample {
  y: number;
  t: number;
}

const DRAG_SLOP_PX = 6;
const DISMISS_SCREEN_RATIO = 0.25;
const DISMISS_VELOCITY_PX_MS = 0.5;
const SNAP_BACK_MS = 250;
const CLOSE_ANIM_MS = 240;

export const NowPlayingModal: React.FC<NowPlayingModalProps> = ({ isOpen, onClose, onShare }) => {
  const {
    currentSong,
    isPlaying,
    isLoading,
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
    playSong,
    nextTrack,
    previousTrack,
    isVideoOpen,
    setIsVideoOpen,
    toggleVideo,
    setVideoSlotElement,
    setIsVideoMotionActive,
    setIsNowPlayingOpen,
    isNowPlayingDraggingOpen,
    setIsNowPlayingDraggingOpen,
    nowPlayingDragUpPxRef,
    nowPlayingOpenFromDragRef,
    nowPlayingSheetControlsRef
  } = usePlayer();

  const { queue, removeFromQueue, reorderQueue, toggleLike, isLiked } = useQueue();
  const { setAddToPlaylistTarget } = usePlaylists();
  const { playerStyle, setPlayerStyle, isStylePickerOpen, setIsStylePickerOpen } = usePlayerStyle();
  const { mode: sleepMode, remainingSeconds, isActive: isSleepTimerActive } = useSleepTimer();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'track' | 'lyrics' | 'queue'>('track');
  const [isQueueDrawerOpen, setIsQueueDrawerOpen] = useState(false);
  const [isSleepTimerOpen, setIsSleepTimerOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isOpeningAnim, setIsOpeningAnim] = useState(false);

  const slotElementRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasRecentlyDraggingRef = useRef<boolean>(false);
  const isQueueReorderingRef = useRef<boolean>(false);
  const prevIsOpenRef = useRef<boolean>(isOpen);

  const gestureRef = useRef<{
    pointerId: number | null;
    eligible: boolean;
    active: boolean;
    captured: boolean;
    fromScrollContainer: boolean;
    startX: number;
    startY: number;
    startTime: number;
    baseOffsetY: number;
    currentDragY: number;
    samples: PointerSample[];
  }>({
    pointerId: null,
    eligible: false,
    active: false,
    captured: false,
    fromScrollContainer: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    baseOffsetY: 0,
    currentDragY: 0,
    samples: []
  });

  const handleSetVideoSlotElement = useCallback(
    (el: HTMLElement | null) => {
      slotElementRef.current = el;
      if (isOpen && !isOpeningAnim && el) {
        setVideoSlotElement(el);
      } else {
        setVideoSlotElement(null);
      }
    },
    [isOpen, isOpeningAnim, setVideoSlotElement]
  );

  useEffect(() => {
    if (isOpen && !isOpeningAnim && slotElementRef.current) {
      setVideoSlotElement(slotElementRef.current);
      return () => setVideoSlotElement(null);
    }
    setVideoSlotElement(null);
    return undefined;
  }, [isOpen, isOpeningAnim, setVideoSlotElement]);

  const clearAnimTimer = useCallback(() => {
    if (animTimerRef.current) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  const applyDragVisuals = useCallback((dragY: number) => {
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    const viewportH = Math.max(window.innerHeight || 800, 1);
    const clampedY = Math.max(0, dragY);
    const progress = Math.min(1, clampedY / viewportH);
    const scale = 1 - progress * 0.05;

    if (sheet) {
      sheet.style.transition = 'none';
      sheet.style.transform = `translate3d(0, ${clampedY}px, 0) scale(${scale})`;
    }
    if (backdrop) {
      backdrop.style.transition = 'none';
      backdrop.style.opacity = String(Math.max(0, 1 - progress));
    }
  }, []);

  const requestAnimatedClose = useCallback(() => {
    clearAnimTimer();
    setIsStylePickerOpen(false);
    setIsQueueDrawerOpen(false);
    setIsSleepTimerOpen(false);

    const viewportH = Math.max(window.innerHeight || 800, 1);
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (!sheet && !backdrop) {
      setIsVideoMotionActive(false);
      onClose();
      return;
    }

    setIsVideoMotionActive(true);
    if (sheet) {
      sheet.style.transition = `transform ${CLOSE_ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      sheet.style.transform = `translate3d(0, ${viewportH}px, 0) scale(0.95)`;
    }
    if (backdrop) {
      backdrop.style.transition = `opacity ${CLOSE_ANIM_MS}ms ease-out`;
      backdrop.style.opacity = '0';
    }
    animTimerRef.current = setTimeout(() => {
      animTimerRef.current = null;
      setIsVideoMotionActive(false);
      onClose();
    }, CLOSE_ANIM_MS);
  }, [clearAnimTimer, onClose, setIsStylePickerOpen, setIsVideoMotionActive]);

  // Close on Escape key (sub-modals first, then sheet)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isStylePickerOpen) {
          setIsStylePickerOpen(false);
        } else if (isQueueDrawerOpen) {
          setIsQueueDrawerOpen(false);
        } else if (isSleepTimerOpen) {
          setIsSleepTimerOpen(false);
        } else {
          requestAnimatedClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    isStylePickerOpen,
    isQueueDrawerOpen,
    isSleepTimerOpen,
    setIsStylePickerOpen,
    requestAnimatedClose
  ]);

  // Register live swipe-up controls so PlayerBar can drive the sheet at 60fps
  useEffect(() => {
    nowPlayingSheetControlsRef.current = {
      updateDrag: (dragUpPx: number) => {
        const viewportH = Math.max(window.innerHeight || 800, 1);
        const offsetY = Math.max(0, viewportH - Math.max(0, dragUpPx));
        applyDragVisuals(offsetY);
      },
      finishDrag: (shouldOpen: boolean) => {
        clearAnimTimer();
        const viewportH = Math.max(window.innerHeight || 800, 1);
        const sheet = sheetRef.current;
        const backdrop = backdropRef.current;

        if (shouldOpen) {
          nowPlayingOpenFromDragRef.current = true;
          setIsOpeningAnim(true);
          setIsNowPlayingOpen(true);

          if (sheet) {
            sheet.style.transition = `transform ${CLOSE_ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
            sheet.style.transform = 'translate3d(0, 0, 0) scale(1)';
          }
          if (backdrop) {
            backdrop.style.transition = `opacity ${CLOSE_ANIM_MS}ms ease-out`;
            backdrop.style.opacity = '1';
          }

          animTimerRef.current = setTimeout(() => {
            animTimerRef.current = null;
            if (sheetRef.current) {
              sheetRef.current.style.transition = '';
              sheetRef.current.style.transform = '';
            }
            if (backdropRef.current) {
              backdropRef.current.style.transition = '';
              backdropRef.current.style.opacity = '';
            }
            nowPlayingOpenFromDragRef.current = false;
            setIsNowPlayingDraggingOpen(false);
            setIsOpeningAnim(false);
          }, CLOSE_ANIM_MS);
        } else {
          if (sheet) {
            sheet.style.transition = `transform ${CLOSE_ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
            sheet.style.transform = `translate3d(0, ${viewportH}px, 0) scale(0.95)`;
          }
          if (backdrop) {
            backdrop.style.transition = `opacity ${CLOSE_ANIM_MS}ms ease-out`;
            backdrop.style.opacity = '0';
          }

          animTimerRef.current = setTimeout(() => {
            animTimerRef.current = null;
            if (sheetRef.current) {
              sheetRef.current.style.transition = '';
              sheetRef.current.style.transform = '';
            }
            if (backdropRef.current) {
              backdropRef.current.style.transition = '';
              backdropRef.current.style.opacity = '';
            }
            setIsNowPlayingDraggingOpen(false);
          }, CLOSE_ANIM_MS);
        }
      }
    };

    return () => {
      nowPlayingSheetControlsRef.current = null;
    };
  }, [
    applyDragVisuals,
    clearAnimTimer,
    nowPlayingOpenFromDragRef,
    nowPlayingSheetControlsRef,
    setIsNowPlayingDraggingOpen,
    setIsNowPlayingOpen
  ]);

  // Synchronize opening/closing/drag-open initial positions cleanly before paint
  useLayoutEffect(() => {
    const wasOpen = prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (!isOpen && isNowPlayingDraggingOpen) {
      const viewportH = Math.max(window.innerHeight || 800, 1);
      const offsetY = Math.max(0, viewportH - Math.max(0, nowPlayingDragUpPxRef.current));
      applyDragVisuals(offsetY);
      return;
    }

    if (isOpen && !wasOpen && !nowPlayingOpenFromDragRef.current) {
      clearAnimTimer();
      gestureRef.current.pointerId = null;
      gestureRef.current.eligible = false;
      gestureRef.current.active = false;
      gestureRef.current.captured = false;
      gestureRef.current.currentDragY = 0;
      setIsDragging(false);
      setIsVideoMotionActive(false);

      const viewportH = Math.max(window.innerHeight || 800, 1);
      const sheet = sheetRef.current;
      const backdrop = backdropRef.current;

      if (sheet) {
        sheet.style.transition = 'none';
        sheet.style.transform = `translate3d(0, ${viewportH}px, 0) scale(0.95)`;
      }
      if (backdrop) {
        backdrop.style.transition = 'none';
        backdrop.style.opacity = '0';
      }

      setIsOpeningAnim(true);
      if (sheet) void sheet.offsetHeight;

      if (sheet) {
        sheet.style.transition = `transform ${CLOSE_ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        sheet.style.transform = 'translate3d(0, 0, 0) scale(1)';
      }
      if (backdrop) {
        backdrop.style.transition = `opacity ${CLOSE_ANIM_MS}ms ease-out`;
        backdrop.style.opacity = '1';
      }

      animTimerRef.current = setTimeout(() => {
        animTimerRef.current = null;
        if (sheetRef.current) {
          sheetRef.current.style.transition = '';
          sheetRef.current.style.transform = '';
        }
        if (backdropRef.current) {
          backdropRef.current.style.transition = '';
          backdropRef.current.style.opacity = '';
        }
        setIsOpeningAnim(false);
      }, CLOSE_ANIM_MS);
      return;
    }

    if (!isOpen && !isNowPlayingDraggingOpen) {
      clearAnimTimer();
      gestureRef.current.pointerId = null;
      gestureRef.current.eligible = false;
      gestureRef.current.active = false;
      gestureRef.current.captured = false;
      gestureRef.current.currentDragY = 0;
      setIsDragging(false);
      setIsOpeningAnim(false);
      setIsVideoMotionActive(false);
      if (sheetRef.current) {
        sheetRef.current.style.transition = '';
        sheetRef.current.style.transform = '';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = '';
        backdropRef.current.style.opacity = '';
      }
    }
  }, [
    isOpen,
    isNowPlayingDraggingOpen,
    applyDragVisuals,
    clearAnimTimer,
    nowPlayingDragUpPxRef,
    nowPlayingOpenFromDragRef,
    setIsVideoMotionActive
  ]);

  useEffect(() => {
    return () => {
      clearAnimTimer();
      setIsVideoMotionActive(false);
    };
  }, [clearAnimTimer, setIsVideoMotionActive]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isQueueReorderingRef.current) {
        gestureRef.current.eligible = false;
        return;
      }
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      if (
        target.closest(
          'button, a, input, select, textarea, [role="slider"], [data-no-drag], [data-dnd-handle]'
        )
      ) {
        gestureRef.current.eligible = false;
        return;
      }

      const dragHandle = target.closest('[data-drag-handle]');
      const scrollContainer = target.closest('[data-scroll-container="true"]') as HTMLElement | null;

      let canStart = false;
      let fromScrollContainer = false;

      if (dragHandle) {
        canStart = true;
      } else if (scrollContainer && scrollContainer.scrollTop <= 0) {
        canStart = true;
        fromScrollContainer = true;
      }

      if (!canStart) {
        gestureRef.current.eligible = false;
        return;
      }

      let baseOffsetY = 0;
      if (animTimerRef.current && sheetRef.current) {
        clearAnimTimer();
        const computed = window.getComputedStyle(sheetRef.current).transform;
        if (computed && computed !== 'none') {
          const match = computed.match(/matrix\(([^)]+)\)/);
          if (match) {
            const parts = match[1].split(',').map((v) => parseFloat(v.trim()));
            if (parts.length >= 6 && Number.isFinite(parts[5])) {
              baseOffsetY = Math.max(0, parts[5]);
            }
          }
        }
        sheetRef.current.style.transition = 'none';
        if (backdropRef.current) backdropRef.current.style.transition = 'none';
      }

      const now = performance.now();
      gestureRef.current = {
        pointerId: e.pointerId,
        eligible: true,
        active: baseOffsetY > 0,
        captured: false,
        fromScrollContainer,
        startX: e.clientX,
        startY: e.clientY,
        startTime: now,
        baseOffsetY,
        currentDragY: baseOffsetY,
        samples: [{ y: e.clientY, t: now }]
      };

      if (baseOffsetY > 0) {
        setIsDragging(true);
        try {
          sheetRef.current?.setPointerCapture(e.pointerId);
          gestureRef.current.captured = true;
        } catch {}
      }
    },
    [clearAnimTimer]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (isQueueReorderingRef.current) {
        g.eligible = false;
        g.active = false;
        return;
      }
      if (!g.eligible || g.pointerId !== e.pointerId) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;

      if (!g.active) {
        if (dy < -DRAG_SLOP_PX) {
          g.eligible = false;
          return;
        }
        if (Math.abs(dy) < DRAG_SLOP_PX) {
          return;
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          g.eligible = false;
          return;
        }
        if (dy > 0) {
          g.active = true;
          g.startY = e.clientY;
          setIsDragging(true);
          setIsVideoMotionActive(true);
          try {
            sheetRef.current?.setPointerCapture(e.pointerId);
            g.captured = true;
          } catch {}
        } else {
          g.eligible = false;
          return;
        }
      }

      const rawDragY = g.baseOffsetY + (e.clientY - g.startY);
      const clampedY = Math.max(0, rawDragY);
      g.currentDragY = clampedY;

      const now = performance.now();
      g.samples.push({ y: e.clientY, t: now });
      if (g.samples.length > 6) {
        g.samples.shift();
      }

      applyDragVisuals(clampedY);
    },
    [applyDragVisuals, setIsVideoMotionActive]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const g = gestureRef.current;
      if (g.pointerId !== e.pointerId) return;

      if (g.captured) {
        try {
          sheetRef.current?.releasePointerCapture(e.pointerId);
        } catch {}
      }

      const wasActive = g.active;
      g.pointerId = null;
      g.eligible = false;
      g.active = false;
      g.captured = false;
      setIsDragging(false);

      if (!wasActive) return;

      wasRecentlyDraggingRef.current = true;
      setTimeout(() => {
        wasRecentlyDraggingRef.current = false;
      }, 150);

      const now = performance.now();
      const recent = g.samples.filter((s) => now - s.t <= 100);
      const refSample = recent[0] ?? g.samples[0] ?? { y: g.startY, t: g.startTime };
      const latestSample = g.samples[g.samples.length - 1] ?? refSample;
      const dt = Math.max(1, latestSample.t - refSample.t);
      const velocity = (latestSample.y - refSample.y) / dt;

      const viewportH = Math.max(window.innerHeight || 800, 1);
      const shouldClose =
        g.currentDragY > viewportH * DISMISS_SCREEN_RATIO ||
        (g.currentDragY > 12 && velocity > DISMISS_VELOCITY_PX_MS);

      const sheet = sheetRef.current;
      const backdrop = backdropRef.current;

      if (shouldClose) {
        setIsStylePickerOpen(false);
        setIsQueueDrawerOpen(false);
        setIsSleepTimerOpen(false);

        if (sheet) {
          sheet.style.transition = `transform ${CLOSE_ANIM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
          sheet.style.transform = `translate3d(0, ${viewportH}px, 0) scale(0.95)`;
        }
        if (backdrop) {
          backdrop.style.transition = `opacity ${CLOSE_ANIM_MS}ms ease-out`;
          backdrop.style.opacity = '0';
        }
        animTimerRef.current = setTimeout(() => {
          animTimerRef.current = null;
          setIsVideoMotionActive(false);
          onClose();
        }, CLOSE_ANIM_MS);
      } else {
        if (sheet) {
          sheet.style.transition = `transform ${SNAP_BACK_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
          sheet.style.transform = 'translate3d(0, 0, 0) scale(1)';
        }
        if (backdrop) {
          backdrop.style.transition = `opacity ${SNAP_BACK_MS}ms ease-out`;
          backdrop.style.opacity = '1';
        }
        animTimerRef.current = setTimeout(() => {
          animTimerRef.current = null;
          if (sheetRef.current) {
            sheetRef.current.style.transition = '';
            sheetRef.current.style.transform = '';
          }
          if (backdropRef.current) {
            backdropRef.current.style.transition = '';
            backdropRef.current.style.opacity = '';
          }
          setIsVideoMotionActive(false);
        }, SNAP_BACK_MS);
      }
    },
    [onClose, setIsStylePickerOpen, setIsVideoMotionActive]
  );

  const handleDownload = useCallback(async () => {
    if (!currentSong || isDownloading) return;
    setIsDownloading(true);
    const result = await downloadTrackAudio(currentSong);
    setIsDownloading(false);
    showToast(result.message, result.ok ? 'success' : 'error');
  }, [currentSong, isDownloading, showToast]);

  const sleepTimerLabel = useMemo(() => {
    if (!isSleepTimerActive) return null;
    if (sleepMode === 'end_of_track') return 'Track end';
    return formatTime(remainingSeconds);
  }, [isSleepTimerActive, sleepMode, remainingSeconds]);

  const activeStyleMeta = useMemo(() => {
    const idx = PLAYER_STYLES.findIndex((s) => s.id === playerStyle);
    const resolvedIdx = idx >= 0 ? idx : 0;
    const meta = PLAYER_STYLES[resolvedIdx];
    const counter = `${String(resolvedIdx + 1).padStart(2, '0')} / ${String(
      PLAYER_STYLES.length
    ).padStart(2, '0')}`;
    return { meta, counter };
  }, [playerStyle]);

  if ((!isOpen && !isNowPlayingDraggingOpen) || !currentSong) return null;

  const liked = isLiked(currentSong.id);
  const isDirectAudio = Boolean(currentSong.source === 'audio' || currentSong.audioUrl);
  const showEmbeddedVideo = isVideoOpen && !isDirectAudio;
  const dragCursorClass = isDragging ? 'cursor-grabbing' : 'cursor-grab';

  const styleProps: PlayerStyleProps = {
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
    onToggleLike: () => toggleLike(currentSong),
    onAddToPlaylist: () => setAddToPlaylistTarget(currentSong),
    onShare,
    onDownload: handleDownload,
    isDownloading,
    queue,
    onPlayFromQueue: (song, idx) => {
      playSong(song);
      removeFromQueue(idx);
    },
    onReorderQueue: reorderQueue,
    onRemoveFromQueue: removeFromQueue,
    onQueueDragStateChange: (reordering) => {
      isQueueReorderingRef.current = reordering;
      if (reordering) {
        gestureRef.current.eligible = false;
        gestureRef.current.active = false;
      }
    },
    onOpenQueue: () => setIsQueueDrawerOpen(true),
    onOpenSleepTimer: () => setIsSleepTimerOpen(true),
    onOpenStylePicker: () => setIsStylePickerOpen(true),
    sleepTimerLabel,
    isSleepTimerActive,
    activeTab,
    setActiveTab,
    setVideoSlotElement: handleSetVideoSlotElement,
    dragCursorClass
  };

  const renderActiveStyle = () => {
    switch (playerStyle) {
      case 'classic':
        return <ClassicStyle {...styleProps} />;
      case 'vinyl':
        return <VinylStyle {...styleProps} />;
      case 'ipod':
        return <IpodStyle {...styleProps} />;
      case 'poster':
        return <PosterStyle {...styleProps} />;
      case 'timeline':
        return <TimelineStyle {...styleProps} />;
      case 'lyrics':
        return <LyricsStyle {...styleProps} />;
      case 'bedside':
        return <BedsideStyle {...styleProps} />;
      case 'video':
        return <VideoStyle {...styleProps} />;
      case 'flagship':
      default:
        return <FlagshipStyle {...styleProps} />;
    }
  };

  return (
    <div
      className={cn(
        'fixed inset-0 z-[42] flex items-center justify-center md:p-4 text-[var(--text-primary)] select-none',
        !isOpen && isNowPlayingDraggingOpen && 'pointer-events-none'
      )}
    >
      {/* Dimmed Backdrop */}
      <div
        ref={backdropRef}
        onClick={() => {
          if (isOpen && !wasRecentlyDraggingRef.current) {
            requestAnimatedClose();
          }
        }}
        className="absolute inset-0 bg-black/80 md:bg-black/75 backdrop-blur-2xl will-change-[opacity] cursor-pointer"
        aria-label="Close full-screen player"
      />

      {/* Sliding / Scaling Player Sheet */}
      <div
        ref={sheetRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={cn(
          'relative flex flex-col w-full h-[100dvh] max-h-[100dvh] md:max-w-4xl md:h-[min(94dvh,880px)] md:max-h-[94dvh] md:rounded-[32px] md:border md:border-[var(--border-color)] md:shadow-2xl bg-[var(--bg)] will-change-transform origin-center overflow-hidden select-none',
          isDragging && 'cursor-grabbing'
        )}
      >
        {/* Ambient blurred accent glow behind player */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[340px] rounded-full blur-3xl opacity-25 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)'
          }}
        />

        {/* Top Player Header Bar (Drag Handle) */}
        <div
          data-drag-handle="header"
          style={{ touchAction: 'none' }}
          className={cn(
            'relative z-20 flex flex-col border-b border-[var(--border-color)] bg-[var(--surface-glass)] backdrop-blur-xl shrink-0 select-none',
            dragCursorClass
          )}
        >
          <div className="flex justify-center pt-2 pb-0.5 pointer-events-none">
            <span className="w-9 h-1 rounded-full bg-white/20" />
          </div>

          <div className="flex items-center justify-between px-4 sm:px-6 py-2 md:py-3 gap-2">
            <button
              type="button"
              onClick={requestAnimatedClose}
              className="p-2 -ml-1 rounded-full hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Minimize player (Esc)"
              aria-label="Minimize player"
            >
              <ChevronDown className="w-6 h-6" />
            </button>

            {/* Styles Pill Button */}
            <button
              type="button"
              onClick={() => setIsStylePickerOpen(true)}
              aria-label="Switch player style"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--surface-secondary)] hover:bg-[var(--surface-elevated)] border border-[var(--border-color)] hover:border-[var(--accent)]/50 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Styles
              </span>
              <span className="text-[10px] font-mono text-[var(--text-muted)] border-l border-[var(--border-color)] pl-2 tabular-nums">
                {activeStyleMeta.meta.name} · {activeStyleMeta.counter}
              </span>
            </button>

            {/* Share Button */}
            <button
              type="button"
              onClick={onShare}
              className="p-2 -mr-1 rounded-full hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Share song"
              aria-label="Share song"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active Player Style Content */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
          {renderActiveStyle()}
        </div>
      </div>

      {/* Style Picker Sheet */}
      <PlayerStyleSwitcher
        isOpen={isStylePickerOpen}
        onClose={() => setIsStylePickerOpen(false)}
        selectedStyle={playerStyle}
        onSelectStyle={setPlayerStyle}
      />

      {/* Queue Drawer */}
      <PlayerQueueDrawer
        isOpen={isQueueDrawerOpen}
        onClose={() => setIsQueueDrawerOpen(false)}
        queue={queue}
        onPlayFromQueue={(song, idx) => {
          playSong(song);
          removeFromQueue(idx);
        }}
        onReorderQueue={reorderQueue}
        onRemoveFromQueue={removeFromQueue}
        onDragStateChange={(reordering) => {
          isQueueReorderingRef.current = reordering;
        }}
      />

      {/* Sleep Timer Menu */}
      <SleepTimerMenu
        isOpen={isSleepTimerOpen}
        onClose={() => setIsSleepTimerOpen(false)}
      />
    </div>
  );
};
