import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { GUEST_SCOPE, readUserString, writeUserString } from '../lib/userStorage';

export type PlayerStyleId =
  | 'flagship'
  | 'classic'
  | 'vinyl'
  | 'ipod'
  | 'poster'
  | 'timeline'
  | 'lyrics'
  | 'bedside'
  | 'video';

export const VALID_PLAYER_STYLES: PlayerStyleId[] = [
  'flagship',
  'classic',
  'vinyl',
  'ipod',
  'poster',
  'timeline',
  'lyrics',
  'bedside',
  'video'
];

const PLAYER_STYLE_STORAGE_KEY = 'moodsonix_player_style';

function normalizeStyle(raw?: string | null): PlayerStyleId {
  if (raw && (VALID_PLAYER_STYLES as string[]).includes(raw)) {
    return raw as PlayerStyleId;
  }
  return 'flagship';
}

interface PlayerStyleContextType {
  playerStyle: PlayerStyleId;
  setPlayerStyle: (style: PlayerStyleId) => void;
  isStylePickerOpen: boolean;
  setIsStylePickerOpen: (open: boolean) => void;
  hydrateStyleFromUser: (scope: string, cloudStyle?: string | null) => void;
}

const PlayerStyleContext = createContext<PlayerStyleContextType | undefined>(undefined);

export const PlayerStyleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [playerStyle, setPlayerStyleState] = useState<PlayerStyleId>(() => {
    try {
      const globalSaved = localStorage.getItem(PLAYER_STYLE_STORAGE_KEY);
      if (globalSaved) return normalizeStyle(globalSaved);
      const guestSaved = readUserString(GUEST_SCOPE, 'player_style');
      return normalizeStyle(guestSaved);
    } catch {
      return 'flagship';
    }
  });

  const [isStylePickerOpen, setIsStylePickerOpen] = useState(false);
  const scopeRef = useRef<string>(GUEST_SCOPE);

  const setPlayerStyle = useCallback((style: PlayerStyleId) => {
    const next = normalizeStyle(style);
    setPlayerStyleState(next);
    try {
      localStorage.setItem(PLAYER_STYLE_STORAGE_KEY, next);
      writeUserString(scopeRef.current, 'player_style', next);
    } catch {}

    if (supabase) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (data?.session?.user) {
            return supabase!.auth.updateUser({
              data: { player_style: next }
            });
          }
          return undefined;
        })
        .catch(() => {});
    }
  }, []);

  const hydrateStyleFromUser = useCallback((scope: string, cloudStyle?: string | null) => {
    scopeRef.current = scope || GUEST_SCOPE;
    if (cloudStyle && (VALID_PLAYER_STYLES as string[]).includes(cloudStyle)) {
      const next = cloudStyle as PlayerStyleId;
      setPlayerStyleState(next);
      try {
        localStorage.setItem(PLAYER_STYLE_STORAGE_KEY, next);
        writeUserString(scopeRef.current, 'player_style', next);
      } catch {}
      return;
    }

    const userSaved = readUserString(scopeRef.current, 'player_style');
    if (userSaved && (VALID_PLAYER_STYLES as string[]).includes(userSaved)) {
      const next = userSaved as PlayerStyleId;
      setPlayerStyleState(next);
      try {
        localStorage.setItem(PLAYER_STYLE_STORAGE_KEY, next);
      } catch {}
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYER_STYLE_STORAGE_KEY, playerStyle);
    } catch {}
  }, [playerStyle]);

  return (
    <PlayerStyleContext.Provider
      value={{
        playerStyle,
        setPlayerStyle,
        isStylePickerOpen,
        setIsStylePickerOpen,
        hydrateStyleFromUser
      }}
    >
      {children}
    </PlayerStyleContext.Provider>
  );
};

export const usePlayerStyle = () => {
  const ctx = useContext(PlayerStyleContext);
  if (!ctx) throw new Error('usePlayerStyle must be used within PlayerStyleProvider');
  return ctx;
};
