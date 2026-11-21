import { Song } from '../types/music';
import { FollowedArtist } from '../types/artist';
import { searchMusic } from './musicApi';
import { getUserScope, readUserJson, writeUserJson, removeUserKey } from '../lib/userStorage';

interface CachedFeed {
  userScope: string;
  signature: string;
  tracks: Song[];
  fetchedAt: number;
}

const FEED_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Per-user in-memory feed cache keyed strictly by userScope + signal signature
const userFeedCache = new Map<string, CachedFeed>();

function buildSignalSignature(
  followedArtists: FollowedArtist[],
  likedSongs: Song[],
  history: Song[]
): string {
  const followSig = followedArtists
    .slice(0, 3)
    .map((a) => `${a.id}:${a.name.toLowerCase()}`)
    .join('|');
  const likeSig = likedSongs
    .slice(0, 3)
    .map((s) => s.id)
    .join('|');
  const histSig = history
    .slice(0, 3)
    .map((s) => s.id)
    .join('|');
  return `f=[${followSig}];l=[${likeSig}];h=[${histSig}]`;
}

function buildSeedQueries(
  followedArtists: FollowedArtist[],
  likedSongs: Song[],
  history: Song[]
): string[] {
  const queries: string[] = [];
  const seenArtists = new Set<string>();

  for (const artist of followedArtists.slice(0, 2)) {
    const clean = artist.name?.trim();
    if (clean && !seenArtists.has(clean.toLowerCase())) {
      seenArtists.add(clean.toLowerCase());
      queries.push(`${clean} songs`);
    }
  }

  for (const song of likedSongs.slice(0, 2)) {
    const clean = song.artist?.trim();
    if (clean && clean !== 'Unknown Artist' && !seenArtists.has(clean.toLowerCase())) {
      seenArtists.add(clean.toLowerCase());
      queries.push(`${clean} music`);
    }
  }

  for (const song of history.slice(0, 2)) {
    const clean = song.artist?.trim();
    if (clean && clean !== 'Unknown Artist' && !seenArtists.has(clean.toLowerCase())) {
      seenArtists.add(clean.toLowerCase());
      queries.push(`${clean} music`);
    }
  }

  if (queries.length === 0) {
    queries.push('top hits music chill');
  }

  return queries.slice(0, 3);
}

export function clearUserFeedCache(userIdOrScope?: string | null): void {
  if (!userIdOrScope) {
    userFeedCache.clear();
    return;
  }
  const scope = getUserScope(userIdOrScope);
  userFeedCache.delete(scope);
  removeUserKey(scope, 'feed');
}

export function clearAllFeedCaches(): void {
  userFeedCache.clear();
}

export function getCachedUserFeed(
  userIdOrScope: string | null | undefined,
  followedArtists: FollowedArtist[],
  likedSongs: Song[],
  history: Song[]
): Song[] | null {
  const scope = getUserScope(userIdOrScope);
  const signature = buildSignalSignature(followedArtists, likedSongs, history);

  const mem = userFeedCache.get(scope);
  if (
    mem &&
    mem.userScope === scope &&
    mem.signature === signature &&
    Date.now() - mem.fetchedAt < FEED_CACHE_TTL_MS
  ) {
    return mem.tracks;
  }

  const stored = readUserJson<CachedFeed | null>(scope, 'feed', null);
  if (
    stored &&
    stored.userScope === scope &&
    stored.signature === signature &&
    Array.isArray(stored.tracks) &&
    Date.now() - stored.fetchedAt < FEED_CACHE_TTL_MS
  ) {
    userFeedCache.set(scope, stored);
    return stored.tracks;
  }

  return null;
}

/**
 * Builds a personalized discovery feed strictly scoped to the given userId/guest scope,
 * combining that user's followed artists, liked songs, and listening history.
 */
export async function fetchUserFeed(
  userIdOrScope: string | null | undefined,
  followedArtists: FollowedArtist[],
  likedSongs: Song[],
  history: Song[],
  signal?: AbortSignal
): Promise<Song[]> {
  const scope = getUserScope(userIdOrScope);
  const signature = buildSignalSignature(followedArtists, likedSongs, history);

  const cached = getCachedUserFeed(scope, followedArtists, likedSongs, history);
  if (cached && cached.length > 0) {
    return cached;
  }

  const queries = buildSeedQueries(followedArtists, likedSongs, history);
  const responses = await Promise.all(
    queries.map((q) =>
      searchMusic(q, false, signal).catch((err) => {
        if (err?.name === 'AbortError') throw err;
        return { results: [] as Song[] };
      })
    )
  );

  const seenIds = new Set<string>();
  const combined: Song[] = [];

  for (const res of responses) {
    for (const song of res.results || []) {
      if (!song?.id || seenIds.has(song.id)) continue;
      seenIds.add(song.id);
      combined.push(song);
    }
  }

  const tracks = combined.slice(0, 10);

  if (tracks.length > 0) {
    const entry: CachedFeed = {
      userScope: scope,
      signature,
      tracks,
      fetchedAt: Date.now()
    };
    userFeedCache.set(scope, entry);
    writeUserJson(scope, 'feed', entry);
  }

  return tracks;
}
