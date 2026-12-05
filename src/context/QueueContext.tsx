import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Song } from '../types/music';
import { FollowedArtist } from '../types/artist';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { supabase } from '../lib/supabase';
import { GUEST_SCOPE, readUserJson, writeUserJson } from '../lib/userStorage';

interface QueueContextType {
  queue: Song[];
  history: Song[];
  likedSongs: Song[];
  likedLoading: boolean;
  followedArtists: FollowedArtist[];
  followedLoading: boolean;
  historyLoading: boolean;
  addToQueue: (song: Song) => void;
  playNext: (song: Song) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  setQueueList: (songs: Song[]) => void;
  toggleLike: (song: Song) => Promise<void>;
  isLiked: (songId: string) => boolean;
  refreshLikedSongs: () => Promise<void>;
  toggleFollowArtist: (artist: FollowedArtist) => Promise<void>;
  isArtistFollowed: (artistIdOrName: string | number) => boolean;
  refreshFollowedArtists: () => Promise<void>;
  addToHistory: (song: Song) => void;
  refreshHistory: () => Promise<void>;
  getNextTrack: () => Song | null;
  consumeNextTrack: () => Song | null;
  getPreviousTrack: () => Song | null;
}

interface ScopedQueueState {
  scope: string;
  queue: Song[];
  history: Song[];
  likedSongs: Song[];
  followedArtists: FollowedArtist[];
}

let queueUidCounter = 0;

function createQueueUid(): string {
  queueUidCounter += 1;
  return `q_${Date.now().toString(36)}_${queueUidCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeQueueItems(items: Song[]): Song[] {
  const seen = new Set<string>();
  return items.map((song) => {
    let uid = song.queueUid;
    if (!uid || seen.has(uid)) {
      uid = createQueueUid();
    }
    seen.add(uid);
    return song.queueUid === uid ? song : { ...song, queueUid: uid };
  });
}

function loadScopedState(scope: string): ScopedQueueState {
  return {
    scope,
    queue: normalizeQueueItems(readUserJson<Song[]>(scope, 'queue', [])),
    history: readUserJson<Song[]>(scope, 'history', []),
    likedSongs: readUserJson<Song[]>(scope, 'liked_songs', []),
    followedArtists: readUserJson<FollowedArtist[]>(scope, 'followed_artists', [])
  };
}

const QueueContext = createContext<QueueContextType | undefined>(undefined);

export const QueueProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authUser, userScope, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [state, setState] = useState<ScopedQueueState>(() => loadScopedState(userScope));
  const [likedLoading, setLikedLoading] = useState<boolean>(false);
  const [followedLoading, setFollowedLoading] = useState<boolean>(false);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  const activeScopeRef = useRef<string>(userScope);
  activeScopeRef.current = userScope;

  // Synchronously guarantee zero stale-user leak even on the first render after user change
  const isScopeSynced = state.scope === userScope;
  const queue = isScopeSynced ? state.queue : [];
  const history = isScopeSynced ? state.history : [];
  const likedSongs = isScopeSynced ? state.likedSongs : [];
  const followedArtists = isScopeSynced ? state.followedArtists : [];

  // Persist scoped state changes only when scope matches active userScope
  useEffect(() => {
    if (state.scope !== userScope) return;
    writeUserJson(userScope, 'queue', state.queue);
  }, [state.scope, state.queue, userScope]);

  useEffect(() => {
    if (state.scope !== userScope) return;
    writeUserJson(userScope, 'history', state.history.slice(0, 100));
  }, [state.scope, state.history, userScope]);

  useEffect(() => {
    if (state.scope !== userScope) return;
    writeUserJson(userScope, 'liked_songs', state.likedSongs);
  }, [state.scope, state.likedSongs, userScope]);

  useEffect(() => {
    if (state.scope !== userScope) return;
    writeUserJson(userScope, 'followed_artists', state.followedArtists);
  }, [state.scope, state.followedArtists, userScope]);

  const refreshLikedSongs = useCallback(async () => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;

    if (!requestUserId || !supabase) {
      const localLiked = readUserJson<Song[]>(GUEST_SCOPE, 'liked_songs', []);
      if (activeScopeRef.current === requestScope) {
        setState((prev) => ({
          ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
          scope: requestScope,
          likedSongs: localLiked
        }));
        setLikedLoading(false);
      }
      return;
    }

    setLikedLoading(true);
    try {
      const { data, error } = await supabase
        .from('liked_songs')
        .select('user_id, video_id, title, artist, thumbnail, liked_at')
        .eq('user_id', requestUserId)
        .order('liked_at', { ascending: false });

      if (error) throw error;
      if (activeScopeRef.current !== requestScope) return;

      const mapped: Song[] = (data || []).map((row: any) => ({
        id: row.video_id,
        source: 'youtube',
        title: row.title || 'Unknown Title',
        artist: row.artist || 'Unknown Artist',
        channel: row.artist || 'YouTube',
        album: null,
        thumbnail:
          row.thumbnail ||
          `https://i.ytimg.com/vi/${row.video_id}/hqdefault.jpg`,
        duration: 180,
        url: `https://www.youtube.com/watch?v=${row.video_id}`,
        isPlayable: true
      }));

      setState((prev) => ({
        ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
        scope: requestScope,
        likedSongs: mapped
      }));
    } catch (err: any) {
      if (activeScopeRef.current !== requestScope) return;
      console.error('[Moodsonix] Failed to load cloud liked songs:', err);
      showToast('Failed to load liked songs from cloud', 'error');
    } finally {
      if (activeScopeRef.current === requestScope) {
        setLikedLoading(false);
      }
    }
  }, [authUser?.id, userScope, showToast]);

  const refreshFollowedArtists = useCallback(async () => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;

    if (!requestUserId || !supabase) {
      const localFollowed = readUserJson<FollowedArtist[]>(GUEST_SCOPE, 'followed_artists', []);
      if (activeScopeRef.current === requestScope) {
        setState((prev) => ({
          ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
          scope: requestScope,
          followedArtists: localFollowed
        }));
        setFollowedLoading(false);
      }
      return;
    }

    setFollowedLoading(true);
    try {
      const { data, error } = await supabase
        .from('followed_artists')
        .select('user_id, artist_id, artist_name, avatar_url, genre, monthly_listeners, followed_at')
        .eq('user_id', requestUserId)
        .order('followed_at', { ascending: false });

      if (error) throw error;
      if (activeScopeRef.current !== requestScope) return;

      const mapped: FollowedArtist[] = (data || []).map((row: any) => ({
        id: String(row.artist_id),
        name: row.artist_name || 'Unknown Artist',
        avatarUrl: row.avatar_url || undefined,
        genre: row.genre || undefined,
        monthlyListeners: row.monthly_listeners || undefined,
        followedAt: row.followed_at ? new Date(row.followed_at).getTime() : Date.now()
      }));

      setState((prev) => ({
        ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
        scope: requestScope,
        followedArtists: mapped
      }));
    } catch (err: any) {
      if (activeScopeRef.current !== requestScope) return;
      console.error('[Moodsonix] Failed to load followed artists:', err);
      showToast('Failed to load followed artists from cloud', 'error');
    } finally {
      if (activeScopeRef.current === requestScope) {
        setFollowedLoading(false);
      }
    }
  }, [authUser?.id, userScope, showToast]);

  const refreshHistory = useCallback(async () => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;

    if (!requestUserId || !supabase) {
      const localHistory = readUserJson<Song[]>(GUEST_SCOPE, 'history', []);
      if (activeScopeRef.current === requestScope) {
        setState((prev) => ({
          ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
          scope: requestScope,
          history: localHistory
        }));
        setHistoryLoading(false);
      }
      return;
    }

    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('listening_history')
        .select('user_id, video_id, title, artist, thumbnail, duration, played_at')
        .eq('user_id', requestUserId)
        .order('played_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      if (activeScopeRef.current !== requestScope) return;

      const seen = new Set<string>();
      const mapped: Song[] = [];
      for (const row of data || []) {
        if (!row.video_id || seen.has(row.video_id)) continue;
        seen.add(row.video_id);
        mapped.push({
          id: row.video_id,
          source: 'youtube',
          title: row.title || 'Unknown Title',
          artist: row.artist || 'Unknown Artist',
          channel: row.artist || 'YouTube',
          album: null,
          thumbnail:
            row.thumbnail ||
            `https://i.ytimg.com/vi/${row.video_id}/hqdefault.jpg`,
          duration: typeof row.duration === 'number' && row.duration > 0 ? row.duration : 180,
          url: `https://www.youtube.com/watch?v=${row.video_id}`,
          isPlayable: true
        });
        if (mapped.length >= 50) break;
      }

      setState((prev) => ({
        ...(prev.scope === requestScope ? prev : loadScopedState(requestScope)),
        scope: requestScope,
        history: mapped
      }));
    } catch (err: any) {
      if (activeScopeRef.current !== requestScope) return;
      console.error('[Moodsonix] Failed to load listening history:', err);
    } finally {
      if (activeScopeRef.current === requestScope) {
        setHistoryLoading(false);
      }
    }
  }, [authUser?.id, userScope]);

  // Reset all per-user state immediately on userScope change, then refetch for the new user
  useEffect(() => {
    if (authLoading) return;

    if (!authUser) {
      setState(loadScopedState(GUEST_SCOPE));
      setLikedLoading(false);
      setFollowedLoading(false);
      setHistoryLoading(false);
      return;
    }

    // Authenticated user: clear previous user's in-memory lists immediately,
    // keeping only this user's own scoped queue (if any) while refetching cloud library
    setState({
      scope: userScope,
      queue: normalizeQueueItems(readUserJson<Song[]>(userScope, 'queue', [])),
      history: readUserJson<Song[]>(userScope, 'history', []),
      likedSongs: [],
      followedArtists: []
    });

    void Promise.all([
      refreshLikedSongs(),
      refreshFollowedArtists(),
      refreshHistory()
    ]);
  }, [authLoading, authUser?.id, userScope, refreshLikedSongs, refreshFollowedArtists, refreshHistory]);

  const addToQueue = (song: Song) => {
    setState((prev) => ({
      ...prev,
      scope: userScope,
      queue: [
        ...(prev.scope === userScope ? prev.queue : []),
        { ...song, queueUid: createQueueUid() }
      ]
    }));
  };

  const playNext = (song: Song) => {
    setState((prev) => ({
      ...prev,
      scope: userScope,
      queue: [
        { ...song, queueUid: createQueueUid() },
        ...(prev.scope === userScope ? prev.queue : [])
      ]
    }));
  };

  const removeFromQueue = (index: number) => {
    setState((prev) => ({
      ...prev,
      scope: userScope,
      queue: (prev.scope === userScope ? prev.queue : []).filter((_, i) => i !== index)
    }));
  };

  const reorderQueue = (fromIndex: number, toIndex: number) => {
    setState((prev) => {
      const base = prev.scope === userScope ? prev.queue : [];
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= base.length ||
        toIndex >= base.length
      ) {
        return prev;
      }
      const next = [...base];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, scope: userScope, queue: next };
    });
  };

  const clearQueue = () => {
    setState((prev) => ({ ...prev, scope: userScope, queue: [] }));
  };

  const setQueueList = (songs: Song[]) => {
    setState((prev) => ({ ...prev, scope: userScope, queue: normalizeQueueItems(songs) }));
  };

  const toggleLike = async (song: Song) => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;
    const previous = likedSongs;
    const exists = previous.some((s) => s.id === song.id);
    const optimistic = exists
      ? previous.filter((s) => s.id !== song.id)
      : [song, ...previous];

    // Optimistic UI update
    setState((prev) => ({
      ...prev,
      scope: requestScope,
      likedSongs: optimistic
    }));

    if (!requestUserId || !supabase) {
      return;
    }

    try {
      if (exists) {
        const { error } = await supabase
          .from('liked_songs')
          .delete()
          .eq('user_id', requestUserId)
          .eq('video_id', song.id);

        if (error) throw error;
      } else {
        const payload = {
          user_id: requestUserId,
          video_id: song.id,
          title: song.title,
          artist: song.artist,
          thumbnail: song.thumbnail
        };

        const { error } = await supabase
          .from('liked_songs')
          .upsert(payload, { onConflict: 'user_id,video_id' });

        if (error) throw error;
      }
    } catch (err: any) {
      console.error('[Moodsonix] Liked song sync failed:', err);
      if (activeScopeRef.current === requestScope) {
        setState((prev) => ({
          ...prev,
          scope: requestScope,
          likedSongs: previous
        }));
      }
      showToast(
        err?.message
          ? `Could not save liked song: ${err.message}`
          : 'Could not sync liked song. Change reverted.',
        'error'
      );
    }
  };

  const isLiked = (songId: string): boolean => {
    return likedSongs.some((s) => s.id === songId);
  };

  const toggleFollowArtist = async (artist: FollowedArtist) => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;
    const previous = followedArtists;

    const normId = String(artist.id).toLowerCase().trim();
    const normName = artist.name.toLowerCase().trim();

    const matched = previous.find(
      (a) =>
        String(a.id).toLowerCase().trim() === normId ||
        a.name.toLowerCase().trim() === normName
    );
    const exists = Boolean(matched);

    const optimistic = exists
      ? previous.filter(
          (a) =>
            String(a.id).toLowerCase().trim() !== normId &&
            a.name.toLowerCase().trim() !== normName
        )
      : [{ ...artist, id: String(artist.id), followedAt: Date.now() }, ...previous];

    // Optimistic UI update
    setState((prev) => ({
      ...prev,
      scope: requestScope,
      followedArtists: optimistic
    }));

    if (!requestUserId || !supabase) {
      return;
    }

    try {
      if (exists && matched) {
        const { error } = await supabase
          .from('followed_artists')
          .delete()
          .eq('user_id', requestUserId)
          .eq('artist_id', String(matched.id));

        if (error) throw error;
      } else {
        const payload = {
          user_id: requestUserId,
          artist_id: String(artist.id),
          artist_name: artist.name,
          avatar_url: artist.avatarUrl || null,
          genre: artist.genre || null,
          monthly_listeners: artist.monthlyListeners || null
        };

        const { error } = await supabase
          .from('followed_artists')
          .upsert(payload, { onConflict: 'user_id,artist_id' });

        if (error) throw error;
      }
    } catch (err: any) {
      console.error('[Moodsonix] Follow artist sync failed:', err);
      if (activeScopeRef.current === requestScope) {
        setState((prev) => ({
          ...prev,
          scope: requestScope,
          followedArtists: previous
        }));
      }
      showToast(
        err?.message
          ? `Could not update artist follow: ${err.message}`
          : 'Could not sync followed artist. Change reverted.',
        'error'
      );
    }
  };

  const isArtistFollowed = (artistIdOrName: string | number): boolean => {
    const target = String(artistIdOrName).toLowerCase().trim();
    return followedArtists.some(
      (a) =>
        String(a.id).toLowerCase().trim() === target ||
        a.name.toLowerCase().trim() === target
    );
  };

  const addToHistory = (song: Song) => {
    const requestScope = userScope;
    const requestUserId = authUser?.id;

    setState((prev) => {
      const currentHist = prev.scope === requestScope ? prev.history : [];
      const filtered = currentHist.filter((s) => s.id !== song.id);
      return {
        ...prev,
        scope: requestScope,
        history: [song, ...filtered].slice(0, 50)
      };
    });

    if (requestUserId && supabase && song.id) {
      void supabase
        .from('listening_history')
        .insert({
          user_id: requestUserId,
          video_id: song.id,
          title: song.title,
          artist: song.artist,
          thumbnail: song.thumbnail,
          duration: Math.round(song.duration || 180)
        })
        .then(({ error }) => {
          if (error) {
            console.warn('[Moodsonix] Failed to persist listening history:', error.message);
          }
        });
    }
  };

  const getNextTrack = (): Song | null => {
    return queue.length > 0 ? queue[0] : null;
  };

  const consumeNextTrack = (): Song | null => {
    if (queue.length === 0) return null;
    const nextSong = queue[0];
    setState((prev) => ({
      ...prev,
      scope: userScope,
      queue: (prev.scope === userScope ? prev.queue : []).slice(1)
    }));
    return nextSong;
  };

  const getPreviousTrack = (): Song | null => {
    return history.length > 1 ? history[1] : history[0] || null;
  };

  return (
    <QueueContext.Provider
      value={{
        queue,
        history,
        likedSongs,
        likedLoading,
        followedArtists,
        followedLoading,
        historyLoading,
        addToQueue,
        playNext,
        removeFromQueue,
        reorderQueue,
        clearQueue,
        setQueueList,
        toggleLike,
        isLiked,
        refreshLikedSongs,
        toggleFollowArtist,
        isArtistFollowed,
        refreshFollowedArtists,
        addToHistory,
        refreshHistory,
        getNextTrack,
        consumeNextTrack,
        getPreviousTrack
      }}
    >
      {children}
    </QueueContext.Provider>
  );
};

export const useQueue = () => {
  const context = useContext(QueueContext);
  if (!context) throw new Error('useQueue must be used within QueueProvider');
  return context;
};
