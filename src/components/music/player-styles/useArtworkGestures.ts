import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

interface UseArtworkGesturesOptions {
  onLongPress: () => void;
  onDoubleActivate: () => void;
  longPressMs?: number;
}

const MOVE_CANCEL_PX = 6;
const DOUBLE_TAP_WINDOW_MS = 320;

/**
 * Provides 500ms long-press (for style picker) and double-tap/double-click
 * (for Photo <-> Video view toggle) without interfering with swipe-down drag.
 */
export function useArtworkGestures({
  onLongPress,
  onDoubleActivate,
  longPressMs = 500
}: UseArtworkGesturesOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<{ x: number; y: number; pointerType: string } | null>(null);
  const longPressFiredRef = useRef(false);
  const lastTouchTapRef = useRef(0);
  const lastActivatedRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const fireDoubleActivate = useCallback(() => {
    const now = performance.now();
    if (now - lastActivatedRef.current < 350) return;
    lastActivatedRef.current = now;
    onDoubleActivate();
  }, [onDoubleActivate]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input')) return;

      clearTimer();
      longPressFiredRef.current = false;
      startRef.current = { x: e.clientX, y: e.clientY, pointerType: e.pointerType };

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        longPressFiredRef.current = true;
        onLongPress();
      }, longPressMs);
    },
    [clearTimer, longPressMs, onLongPress]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startRef.current || !timerRef.current) return;
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
        clearTimer();
      }
    },
    [clearTimer]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      clearTimer();
      const info = startRef.current;
      startRef.current = null;

      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input')) return;

      if (info && info.pointerType !== 'mouse') {
        const now = performance.now();
        if (now - lastTouchTapRef.current <= DOUBLE_TAP_WINDOW_MS) {
          lastTouchTapRef.current = 0;
          fireDoubleActivate();
        } else {
          lastTouchTapRef.current = now;
        }
      }
    },
    [clearTimer, fireDoubleActivate]
  );

  const onPointerCancel = useCallback(() => {
    clearTimer();
    startRef.current = null;
    longPressFiredRef.current = false;
  }, [clearTimer]);

  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input')) return;
      fireDoubleActivate();
    },
    [fireDoubleActivate]
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onDoubleClick
  };
}
