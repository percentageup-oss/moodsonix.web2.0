import React, { useEffect } from 'react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UserProvider } from './context/UserContext';
import { QueueProvider } from './context/QueueContext';
import { PlaylistProvider } from './context/PlaylistContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { DataUsageProvider } from './context/DataUsageContext';
import { PlayerStyleProvider, usePlayerStyle } from './context/PlayerStyleContext';
import { SleepTimerProvider } from './context/SleepTimerContext';
import { AppShell } from './components/layout/AppShell';

const ThemeAndStyleBridge: React.FC = () => {
  const { authUser, userScope } = useAuth();
  const { currentSong } = usePlayer();
  const { setActiveArtworkUrl, hydrateFromCloud } = useTheme();
  const { hydrateStyleFromUser } = usePlayerStyle();

  useEffect(() => {
    setActiveArtworkUrl(currentSong?.thumbnail || null);
  }, [currentSong?.thumbnail, setActiveArtworkUrl]);

  useEffect(() => {
    const meta = authUser?.user_metadata || {};
    hydrateFromCloud(
      typeof meta.accent_color === 'string' ? meta.accent_color : null,
      typeof meta.match_album_art === 'boolean' ? meta.match_album_art : null
    );
    hydrateStyleFromUser(
      userScope,
      typeof meta.player_style === 'string' ? meta.player_style : null
    );
  }, [authUser, userScope, hydrateFromCloud, hydrateStyleFromUser]);

  return null;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <UserProvider>
            <QueueProvider>
              <PlaylistProvider>
                <PlayerProvider>
                  <PlayerStyleProvider>
                    <SleepTimerProvider>
                      <DataUsageProvider>
                        <ThemeAndStyleBridge />
                        <AppShell />
                      </DataUsageProvider>
                    </SleepTimerProvider>
                  </PlayerStyleProvider>
                </PlayerProvider>
              </PlaylistProvider>
            </QueueProvider>
          </UserProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
