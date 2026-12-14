import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePlayer } from './PlayerContext';
import { useToast } from './ToastContext';

export type SleepTimerMode = 'off' | 'timed' | 'end_of_track';

interface SleepTimerContextType {
  mode: SleepTimerMode;
  remainingSeconds: number;
  isFading: boolean;
  isActive: boolean;
  startMinutes: (minutes: number) => void;
  startEndOfTrack: () => void;
  cancelTimer: () => void;
}

const SleepTimerContext = createContext<SleepTimerContextType | undefined>(undefined);

export const SleepTimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentSong, isPlaying, playbackState, volume, setVolume, pause } = usePlayer();
  const { showToast } = useToast();

  const [mode, setMode] = useState<SleepTimerMode>('off');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isFading, setIsFading] = useState<boolean>(false);

  const originalVolumeRef = useRef<number | null>(null);
  const prevSongIdRef = useRef<string | null>(currentSong?.id || null);
  const volumeRef = useRef<number>(volume);
  volumeRef.current = volume;

  const restoreOriginalVolume = useCallback(() => {
    if (originalVolumeRef.current !== null) {
      setVolume(originalVolumeRef.current);
      originalVolumeRef.current = null;
    }
  }, [setVolume]);

  const cancelTimer = useCallback(() => {
    setMode('off');
    setRemainingSeconds(0);
    setIsFading(false);
    restoreOriginalVolume();
  }, [restoreOriginalVolume]);

  const startMinutes = useCallback(
    (minutes: number) => {
      const clamped = Math.max(1, Math.min(360, Math.round(minutes)));
      restoreOriginalVolume();
      setMode('timed');
      setRemainingSeconds(clamped * 60);
      setIsFading(false);
      showToast(`Sleep timer set for ${clamped} min`, 'info');
    },
    [restoreOriginalVolume, showToast]
  );

  const startEndOfTrack = useCallback(() => {
    restoreOriginalVolume();
    prevSongIdRef.current = currentSong?.id || null;
    setMode('end_of_track');
    setRemainingSeconds(0);
    setIsFading(false);
    showToast('Sleep timer: will pause at end of track', 'info');
  }, [currentSong?.id, restoreOriginalVolume, showToast]);

  // Countdown & smooth 10-second fade-out for timed mode
  useEffect(() => {
    if (mode !== 'timed') return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          pause();
          setMode('off');
          setIsFading(false);
          if (originalVolumeRef.current !== null) {
            setTimeout(() => restoreOriginalVolume(), 300);
          }
          showToast('Sleep timer ended — playback paused', 'info');
          return 0;
        }

        const next = prev - 1;
        if (next <= 10 && isPlaying) {
          if (originalVolumeRef.current === null) {
            originalVolumeRef.current = volumeRef.current;
          }
          setIsFading(true);
          const baseVol = originalVolumeRef.current;
          const fadedVol = Math.max(0, Math.round((baseVol * next) / 10));
          setVolume(fadedVol);
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, isPlaying, pause, setVolume, restoreOriginalVolume, showToast]);

  // End-of-track mode detection
  useEffect(() => {
    if (mode !== 'end_of_track') {
      prevSongIdRef.current = currentSong?.id || null;
      return;
    }

    const currId = currentSong?.id || null;
    if (playbackState === 'ended' || (prevSongIdRef.current && currId && currId !== prevSongIdRef.current)) {
      pause();
      setMode('off');
      setIsFading(false);
      showToast('Sleep timer paused at end of track', 'info');
    }
    prevSongIdRef.current = currId;
  }, [mode, currentSong?.id, playbackState, pause, showToast]);

  return (
    <SleepTimerContext.Provider
      value={{
        mode,
        remainingSeconds,
        isFading,
        isActive: mode !== 'off',
        startMinutes,
        startEndOfTrack,
        cancelTimer
      }}
    >
      {children}
    </SleepTimerContext.Provider>
  );
};

export const useSleepTimer = () => {
  const ctx = useContext(SleepTimerContext);
  if (!ctx) throw new Error('useSleepTimer must be used within SleepTimerProvider');
  return ctx;
};
