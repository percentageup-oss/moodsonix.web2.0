import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppTheme } from '../types/music';
import {
  DEFAULT_ACCENT_HEX,
  DerivedAccentTokens,
  applyAccentTokensToDocument,
  deriveAccentTokens,
  extractAccentFromImage,
  normalizeHex
} from '../lib/accentColor';
import { supabase } from '../lib/supabase';

const ACCENT_STORAGE_KEY = 'moodsonix_accent_color';
const MATCH_ART_STORAGE_KEY = 'moodsonix_match_album_art';

interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  accentColor: string;
  setAccentColor: (hex: string) => void;
  matchAlbumArt: boolean;
  setMatchAlbumArt: (enabled: boolean) => void;
  resetAccentToDefault: () => void;
  effectiveTokens: DerivedAccentTokens;
  artworkAccentHex: string | null;
  setActiveArtworkUrl: (url: string | null) => void;
  hydrateFromCloud: (cloudAccent?: string | null, cloudMatchArt?: boolean | null) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    try {
      const saved = localStorage.getItem('moodsonix_theme') as AppTheme;
      if (saved && ['theme-midnight', 'theme-neon', 'theme-slate'].includes(saved)) {
        return saved;
      }
    } catch {}
    return 'theme-midnight';
  });

  const [accentColor, setAccentColorState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACCENT_STORAGE_KEY);
      return normalizeHex(saved || '') || DEFAULT_ACCENT_HEX;
    } catch {
      return DEFAULT_ACCENT_HEX;
    }
  });

  const [matchAlbumArt, setMatchAlbumArtState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MATCH_ART_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeArtworkUrl, setActiveArtworkUrl] = useState<string | null>(null);
  const [artworkAccentHex, setArtworkAccentHex] = useState<string | null>(null);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncToCloudProfile = useCallback((nextAccent: string, nextMatch: boolean) => {
    if (!supabase) return;
    if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = setTimeout(async () => {
      try {
        const { data } = await supabase!.auth.getSession();
        if (!data?.session?.user) return;
        await supabase!.auth.updateUser({
          data: {
            accent_color: nextAccent,
            match_album_art: nextMatch
          }
        });
      } catch {
        // Ignore transient network errors during background preference sync
      }
    }, 450);
  }, []);

  const setTheme = useCallback((newTheme: AppTheme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem('moodsonix_theme', newTheme);
    } catch {}
  }, []);

  const setAccentColor = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      if (!normalized) return;
      setAccentColorState(normalized);
      try {
        localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
      } catch {}
      syncToCloudProfile(normalized, matchAlbumArt);
    },
    [matchAlbumArt, syncToCloudProfile]
  );

  const setMatchAlbumArt = useCallback(
    (enabled: boolean) => {
      setMatchAlbumArtState(enabled);
      try {
        localStorage.setItem(MATCH_ART_STORAGE_KEY, String(enabled));
      } catch {}
      syncToCloudProfile(accentColor, enabled);
    },
    [accentColor, syncToCloudProfile]
  );

  const resetAccentToDefault = useCallback(() => {
    setAccentColorState(DEFAULT_ACCENT_HEX);
    setMatchAlbumArtState(false);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, DEFAULT_ACCENT_HEX);
      localStorage.setItem(MATCH_ART_STORAGE_KEY, 'false');
    } catch {}
    syncToCloudProfile(DEFAULT_ACCENT_HEX, false);
  }, [syncToCloudProfile]);

  const hydrateFromCloud = useCallback(
    (cloudAccent?: string | null, cloudMatchArt?: boolean | null) => {
      const normalized = cloudAccent ? normalizeHex(cloudAccent) : null;
      if (normalized) {
        setAccentColorState(normalized);
        try {
          localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
        } catch {}
      }
      if (typeof cloudMatchArt === 'boolean') {
        setMatchAlbumArtState(cloudMatchArt);
        try {
          localStorage.setItem(MATCH_ART_STORAGE_KEY, String(cloudMatchArt));
        } catch {}
      }
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-midnight', 'theme-neon', 'theme-slate');
    root.classList.add(theme);
  }, [theme]);

  // Extract artwork color when "Match album art" is enabled
  useEffect(() => {
    if (!matchAlbumArt || !activeArtworkUrl) {
      setArtworkAccentHex(null);
      return;
    }

    let cancelled = false;
    extractAccentFromImage(activeArtworkUrl).then((hex) => {
      if (!cancelled) {
        setArtworkAccentHex(hex);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [matchAlbumArt, activeArtworkUrl]);

  const effectiveHexSource =
    matchAlbumArt && artworkAccentHex ? artworkAccentHex : accentColor;

  const effectiveTokens = useMemo(
    () => deriveAccentTokens(effectiveHexSource, theme === 'theme-slate'),
    [effectiveHexSource, theme]
  );

  useEffect(() => {
    applyAccentTokensToDocument(effectiveTokens);
  }, [effectiveTokens]);

  useEffect(() => {
    return () => {
      if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
    };
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        accentColor,
        setAccentColor,
        matchAlbumArt,
        setMatchAlbumArt,
        resetAccentToDefault,
        effectiveTokens,
        artworkAccentHex,
        setActiveArtworkUrl,
        hydrateFromCloud
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
