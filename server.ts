import express from 'express';
import type { Request, Response } from 'express';
import { Innertube, UniversalCache, Log, Parser } from 'youtubei.js';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import type { Song, LyricsData, LyricLine, PlaylistInfo } from './src/types/music.ts';
import { PUBLIC_APP_URL } from './src/lib/appConfig.js';

// Silence YouTube.js decipher warnings and unmapped parser view errors (ListView, ListItemView, etc.)
try {
  Parser.setParserErrorHandler((context: any) => {
    if (context?.error_type === 'class_not_found' || context?.classname === 'ListView' || context?.classname === 'ListItemView') {
      return;
    }
  });
  Log.setLevel(Log.Level.ERROR);
} catch {}

const app = express();
const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : NaN;
const isProdEnv = process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';
const PORT = (Number.isFinite(cliPort) && cliPort > 0)
  ? cliPort
  : isProdEnv
    ? (Number(process.env.PORT) || 3000)
    : 3000;
const HOST = '0.0.0.0';

app.use(express.json());

// In-memory caches with expiration
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}
interface ArtistImageResult {
  imageUrl: string | null;
  channelId: string | null;
  channelName: string | null;
}

const searchCache = new Map<string, CacheEntry<Song[]>>();
const lyricsCache = new Map<string, CacheEntry<LyricsData>>();
const playlistCache = new Map<string, CacheEntry<PlaylistInfo>>();
const artistImageCache = new Map<string, CacheEntry<ArtistImageResult>>();

// Piped fallback instances
const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.privacydev.net',
  'https://piped-api.lunar.icu'
];
let preferredPipedInstance = PIPED_INSTANCES[0];

// YouTube.js client singleton (metadata/search)
let innertubeInstance: Innertube | null = null;
let innertubePromise: Promise<Innertube> | null = null;

async function getInnertube(): Promise<Innertube> {
  if (innertubeInstance) return innertubeInstance;
  if (innertubePromise) return innertubePromise;

  innertubePromise = (async () => {
    try {
      console.log('[Moodsonix] Initializing YouTube.js client...');
      const yt = await Innertube.create({
        cache: new UniversalCache(false),
        generate_session_locally: true,
        retrieve_player: false
      });
      innertubeInstance = yt;
      console.log('[Moodsonix] YouTube.js initialized successfully.');
      return yt;
    } catch (err) {
      console.error('[Moodsonix] Failed to initialize YouTube.js:', err);
      innertubePromise = null;
      throw err;
    }
  })();

  return innertubePromise;
}

// Player-enabled YouTube.js client singleton for deciphering direct audio stream URLs
let streamInnertubeInstance: Innertube | null = null;
let streamInnertubePromise: Promise<Innertube> | null = null;

async function getStreamInnertube(): Promise<Innertube> {
  if (streamInnertubeInstance) return streamInnertubeInstance;
  if (streamInnertubePromise) return streamInnertubePromise;

  streamInnertubePromise = (async () => {
    try {
      const yt = await Innertube.create({
        cache: new UniversalCache(false),
        generate_session_locally: true,
        retrieve_player: true
      });
      streamInnertubeInstance = yt;
      return yt;
    } catch (err) {
      streamInnertubePromise = null;
      throw err;
    }
  })();

  return streamInnertubePromise;
}

// Helper to clean YouTube title for lyrics searching
function cleanSongTitle(rawTitle: string): { title: string; artistHint?: string } {
  let cleaned = rawTitle || '';
  
  // Extract artist if in "Artist - Title" format
  let artistHint: string | undefined;
  if (cleaned.includes(' - ')) {
    const parts = cleaned.split(' - ');
    if (parts.length >= 2) {
      artistHint = parts[0].trim();
      cleaned = parts.slice(1).join(' - ').trim();
    }
  }

  // Remove common promotional and metadata decorations
  cleaned = cleaned.replace(/\s*[([{\u3010](official\s*(music\s*)?video|official\s*audio|lyrics?|lyric\s*video|audio|visualizer|video|hd|4k|mv|music\s*video)[)\]}\u3011]/gi, ' ');
  cleaned = cleaned.replace(/\s*-\s*topic$/gi, '');
  cleaned = cleaned.replace(/\s*ft\.?\s*[^()\[\]]+/gi, '');
  cleaned = cleaned.replace(/\s*feat\.?\s*[^()\[\]]+/gi, '');
  cleaned = cleaned.replace(/\|.*/g, ''); // Remove trailing channel tags like "| Artist Official"
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

  return { title: cleaned || rawTitle, artistHint };
}

// Parse LRC formatted string into structured timestamp lines
function parseLRC(lrcText: string): LyricLine[] {
  const lines = lrcText.split('\n');
  const result: LyricLine[] = [];
  const timeRegex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]/g;

  for (const line of lines) {
    const matches = Array.from(line.matchAll(timeRegex));
    if (matches.length > 0) {
      const text = line.replace(timeRegex, '').trim();
      for (const match of matches) {
        const mins = parseInt(match[1], 10);
        const secs = parseInt(match[2], 10);
        const frac = match[3] ? parseFloat('0.' + match[3]) : 0;
        const totalSeconds = mins * 60 + secs + frac;
        result.push({ time: totalSeconds, text });
      }
    }
  }

  return result.sort((a, b) => a.time - b.time);
}

// Fallback search via Piped
async function searchPiped(query: string): Promise<Song[]> {
  for (const instance of [preferredPipedInstance, ...PIPED_INSTANCES.filter(i => i !== preferredPipedInstance)]) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${instance}/search?q=${encodeURIComponent(query)}&filter=music_songs`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Moodsonix/2.0' }
      });
      clearTimeout(timeout);

      if (!res.ok) continue;
      const data = await res.json();
      if (!Array.isArray(data.items)) continue;

      preferredPipedInstance = instance;
      return data.items.slice(0, 25).map((item: any) => ({
        id: item.url ? item.url.replace('/watch?v=', '') : item.id || '',
        source: 'youtube' as const,
        title: item.title || 'Unknown Title',
        artist: item.uploaderName || item.channel || 'Unknown Artist',
        channel: item.uploaderName || 'Unknown Channel',
        album: null,
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.url ? item.url.replace('/watch?v=', '') : item.id}/hqdefault.jpg`,
        duration: item.duration || 0,
        url: `https://www.youtube.com/watch?v=${item.url ? item.url.replace('/watch?v=', '') : item.id}`,
        isPlayable: true
      }));
    } catch {
      // Continue to next fallback instance
    }
  }
  return [];
}

// Main Music Search Function
async function searchYouTubeMusic(query: string): Promise<Song[]> {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  // Check 24-hr cache
  const cached = searchCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let songs: Song[] = [];

  // 1. Try YouTube.js Innertube
  try {
    const yt = await getInnertube();
    // Try YouTube Music search first
    const searchRes = await yt.music.search(query, { type: 'song' });
    const contents: any[] = (searchRes as any).contents || [];

    for (const item of contents) {
      const itemId = item?.id || item?.video_id;
      if (!itemId) continue;
      
      const title = item.title?.toString() || item.name || 'Unknown Song';
      let artist = 'Unknown Artist';
      if (item.artists && Array.isArray(item.artists) && item.artists.length > 0) {
        artist = item.artists.map((a: any) => a.name).join(', ');
      } else if (item.author?.name) {
        artist = item.author.name;
      }

      let album: string | null = null;
      if (item.album?.name) {
        album = item.album.name;
      }

      let duration = 0;
      if (item.duration?.seconds) {
        duration = item.duration.seconds;
      } else if (typeof item.duration === 'number') {
        duration = item.duration;
      }

      let thumbnail = `https://i.ytimg.com/vi/${itemId}/hqdefault.jpg`;
      if (item.thumbnails && item.thumbnails.length > 0) {
        thumbnail = item.thumbnails[item.thumbnails.length - 1].url;
      }

      songs.push({
        id: itemId,
        source: 'youtube',
        title,
        artist,
        channel: artist,
        album,
        thumbnail,
        duration,
        url: `https://www.youtube.com/watch?v=${itemId}`,
        isPlayable: true
      });
    }

    // If music search returned very few results, fallback to standard YT video search with music filter
    if (songs.length < 3) {
      const generalSearch = await yt.search(query + ' audio', { type: 'video' });
      const videos: any[] = (generalSearch as any).videos || [];
      for (const v of videos) {
        const vidId = v?.id || v?.video_id;
        if (!vidId || songs.some(s => s.id === vidId)) continue;
        songs.push({
          id: vidId,
          source: 'youtube',
          title: v.title?.toString() || 'Unknown Title',
          artist: v.author?.name || 'Unknown Artist',
          channel: v.author?.name || 'YouTube',
          album: null,
          thumbnail: v.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`,
          duration: v.duration?.seconds || 180,
          url: `https://www.youtube.com/watch?v=${vidId}`,
          isPlayable: true
        });
      }
    }
  } catch (err) {
    console.warn('[Moodsonix] Innertube search failed, attempting Piped fallback...', err);
  }

  // 2. If YouTube.js failed or empty, try Piped instances
  if (songs.length === 0) {
    songs = await searchPiped(query);
  }

  // Deduplicate by ID
  const seen = new Set<string>();
  const uniqueSongs = songs.filter(s => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });

  // Save to cache (24 hours TTL)
  searchCache.set(normalized, {
    data: uniqueSongs,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000
  });

  return uniqueSongs;
}

// API Routes
app.get('/api/search', async (req: Request, res: Response) => {
  const query = (req.query.q as string || '').trim();
  if (!query) {
    return res.json({ results: [] });
  }

  try {
    const results = await searchYouTubeMusic(query);
    res.json({ query, results, count: results.length });
  } catch (err: any) {
    console.error('[Moodsonix] Search route error:', err);
    res.status(500).json({ error: 'Search failed', details: err?.message || 'Unknown error' });
  }
});

// Mood-to-Search Route (AI-Powered)
app.post('/api/mood-search', async (req: Request, res: Response) => {
  const mood = (req.body.mood as string || '').trim();
  if (!mood) {
    return res.status(400).json({ error: 'Mood is required' });
  }

  let generatedQuery = mood;

  // Attempt Gemini API if key is available
  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });
      const prompt = `You are a music curator for Moodsonix. Given the user's mood or vibe description: "${mood}", generate a concise, highly effective 3 to 6 word YouTube Music search query string that returns songs matching this mood.
Examples:
Mood: "rainy night study" -> "ambient rainy night study lofi instrumental"
Mood: "gym energy" -> "high energy workout motivation phonk edm"
Mood: "nostalgic drive" -> "synthwave retro 80s night drive"

Respond ONLY with the search query string. No quotes, no markdown, no punctuation.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt
      });

      const text = response.text?.trim();
      if (text) {
        generatedQuery = text.replace(/["'\n\r]/g, '');
      }
    } catch (err) {
      console.warn('[Moodsonix] Gemini mood query generation failed, falling back to rule-based...', err);
    }
  }

  // Rule-based fallback if unchanged
  if (generatedQuery === mood) {
    const moodLower = mood.toLowerCase();
    if (moodLower.includes('rain') || moodLower.includes('relax')) {
      generatedQuery = `${mood} ambient lofi chill`;
    } else if (moodLower.includes('focus') || moodLower.includes('study')) {
      generatedQuery = `${mood} instrumental deep focus electronic`;
    } else if (moodLower.includes('gym') || moodLower.includes('workout')) {
      generatedQuery = `${mood} workout motivation phonk bass`;
    } else if (moodLower.includes('drive') || moodLower.includes('night')) {
      generatedQuery = `${mood} synthwave night drive chill`;
    } else {
      generatedQuery = `${mood} music playlist`;
    }
  }

  try {
    const results = await searchYouTubeMusic(generatedQuery);
    res.json({
      mood,
      generatedQuery,
      results,
      count: results.length
    });
  } catch (err: any) {
    console.error('[Moodsonix] Mood search route error:', err);
    res.status(500).json({ error: 'Mood search failed', details: err?.message });
  }
});

// LRCLIB Lyrics Endpoint
app.get('/api/lyrics', async (req: Request, res: Response) => {
  const songId = (req.query.id as string || '').trim();
  const rawTitle = (req.query.title as string || '').trim();
  const rawArtist = (req.query.artist as string || '').trim();
  const duration = parseInt(req.query.duration as string || '0', 10);

  if (!songId && !rawTitle) {
    return res.status(400).json({ error: 'Song ID or Title is required' });
  }

  const cacheKey = songId || `${rawTitle}-${rawArtist}`;
  const cached = lyricsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.data);
  }

  const { title: cleanTitle, artistHint } = cleanSongTitle(rawTitle);
  const searchArtist = rawArtist || artistHint || '';

  // 1. Try LRCLIB exact lookup
  try {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: searchArtist
    });
    if (duration > 0) params.append('duration', duration.toString());

    const lrclibRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: {
        'User-Agent': 'Moodsonix/2.0 (github: percentageup-oss/moodsonix2.0; contact: moodsonix@example.com)'
      }
    });

    if (lrclibRes.ok) {
      const data = await lrclibRes.json();
      if (data.syncedLyrics || data.plainLyrics) {
        const payload: LyricsData = {
          songId,
          provider: 'lrclib',
          syncedLyrics: data.syncedLyrics ? parseLRC(data.syncedLyrics) : null,
          plainLyrics: data.plainLyrics || null,
          notFound: false,
          attribution: 'Lyrics from LRCLIB'
        };
        lyricsCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
        return res.json(payload);
      }
    }
  } catch {
    // Continue to search endpoint
  }

  // 2. Try LRCLIB search endpoint
  try {
    const searchQuery = `${cleanTitle} ${searchArtist}`.trim();
    const searchRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`, {
      headers: {
        'User-Agent': 'Moodsonix/2.0 (contact: moodsonix@example.com)'
      }
    });

    if (searchRes.ok) {
      const candidates = await searchRes.json();
      if (Array.isArray(candidates) && candidates.length > 0) {
        // Find best candidate by duration proximity and title match
        let bestCandidate = candidates[0];
        let minDiff = Infinity;

        for (const cand of candidates) {
          const diff = duration > 0 ? Math.abs((cand.duration || 0) - duration) : 0;
          if (diff < minDiff) {
            minDiff = diff;
            bestCandidate = cand;
          }
        }

        if (bestCandidate && (bestCandidate.syncedLyrics || bestCandidate.plainLyrics)) {
          const payload: LyricsData = {
            songId,
            provider: 'lrclib',
            syncedLyrics: bestCandidate.syncedLyrics ? parseLRC(bestCandidate.syncedLyrics) : null,
            plainLyrics: bestCandidate.plainLyrics || null,
            notFound: false,
            attribution: 'Lyrics from LRCLIB'
          };
          lyricsCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
          return res.json(payload);
        }
      }
    }
  } catch {
    // Fallback to YouTube Music lyrics
  }

  // 3. YouTube Music lyrics fallback via YouTube.js
  if (songId) {
    try {
      const yt = await getInnertube();
      const lyricsInfo = await yt.music.getLyrics(songId);
      if (lyricsInfo && (lyricsInfo as any).description?.toString()) {
        const text = (lyricsInfo as any).description.toString();
        const payload: LyricsData = {
          songId,
          provider: 'youtube',
          syncedLyrics: null,
          plainLyrics: text,
          notFound: false,
          attribution: 'Lyrics from YouTube Music'
        };
        lyricsCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
        return res.json(payload);
      }
    } catch {
      // Not found
    }
  }

  // Negative lookup cache (1 hour)
  const notFoundPayload: LyricsData = {
    songId,
    provider: 'none',
    syncedLyrics: null,
    plainLyrics: null,
    notFound: true,
    attribution: ''
  };
  lyricsCache.set(cacheKey, { data: notFoundPayload, expiresAt: Date.now() + 60 * 60 * 1000 });
  res.json(notFoundPayload);
});

// Netease Lyrics Proxy Endpoint (CORS proxy + closest duration matching + existing lyricsCache integration)
app.get('/api/lyrics-netease', async (req: Request, res: Response) => {
  const songId = ((req.query.id as string) || '').trim();
  const artist = ((req.query.artist as string) || '').trim();
  const title = ((req.query.title as string) || '').trim();
  const targetDuration = parseFloat((req.query.duration as string) || '0') || 0;

  const searchTerm = [artist, title].filter(Boolean).join(' ').trim();
  if (!searchTerm) {
    return res.status(200).json({ songId, lrc: null, notFound: true });
  }

  const neteaseHeaders = {
    Referer: 'https://music.163.com/',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    Accept: 'application/json, text/plain, */*'
  };

  const fetchNeteaseJson = async (url: string, timeoutMs: number): Promise<any | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const upstream = await fetch(url, {
        method: 'GET',
        headers: neteaseHeaders,
        signal: controller.signal
      });
      if (!upstream.ok) return null;

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (
        (!contentType.includes('application/json') && !contentType.includes('text/plain')) ||
        contentType.includes('text/html')
      ) {
        return null;
      }

      return await upstream.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const startTime = Date.now();
  const TOTAL_BUDGET_MS = 4800;

  try {
    const encodedQuery = encodeURIComponent(searchTerm).replace(/%20/g, '+');
    const searchUrl = `https://music.163.com/api/search/get?s=${encodedQuery}&type=1&limit=5`;
    const searchData = await fetchNeteaseJson(searchUrl, 2600);

    const songs: any[] = searchData?.result?.songs;
    if (!Array.isArray(songs) || songs.length === 0) {
      return res.status(200).json({ songId, lrc: null, notFound: true });
    }

    let bestSong = songs.find((s) => s && s.id) || songs[0];
    if (targetDuration > 0) {
      let minDiff = Infinity;
      for (const cand of songs) {
        if (!cand?.id) continue;
        const rawDur = Number(cand.duration ?? cand.dt ?? 0);
        const candSec = rawDur > 1000 ? rawDur / 1000 : rawDur;
        const diff = candSec > 0 ? Math.abs(candSec - targetDuration) : Infinity;
        if (diff < minDiff) {
          minDiff = diff;
          bestSong = cand;
        }
      }
    }

    if (!bestSong?.id) {
      return res.status(200).json({ songId, lrc: null, notFound: true });
    }

    const remainingMs = Math.max(1000, TOTAL_BUDGET_MS - (Date.now() - startTime));
    const lyricUrl = `https://music.163.com/api/song/lyric?id=${encodeURIComponent(String(bestSong.id))}&lv=1`;
    const lyricData = await fetchNeteaseJson(lyricUrl, remainingMs);

    const rawLyric = typeof lyricData?.lrc?.lyric === 'string' ? lyricData.lrc.lyric.trim() : '';
    if (!rawLyric || lyricData?.nolyric === true || lyricData?.uncollected === true) {
      return res.status(200).json({ songId, lrc: null, notFound: true });
    }

    // Save in existing server lyricsCache so subsequent /api/lyrics requests for this song hit cache
    const cacheKey = songId || `${title}-${artist}`;
    if (cacheKey) {
      const synced = parseLRC(rawLyric);
      const cachedPayload: LyricsData = {
        songId,
        provider: 'netease',
        syncedLyrics: synced.length > 0 ? synced : null,
        plainLyrics:
          synced.length > 0
            ? synced.map((l) => l.text).filter(Boolean).join('\n') || null
            : rawLyric,
        notFound: false,
        attribution: 'Source: Netease'
      };
      lyricsCache.set(cacheKey, {
        data: cachedPayload,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
      });
    }

    return res.status(200).json({
      songId,
      neteaseId: bestSong.id,
      lrc: rawLyric,
      notFound: false
    });
  } catch {
    return res.status(200).json({ songId, lrc: null, notFound: true });
  }
});

// YouTube Playlist Import Endpoint
app.get('/api/playlist', async (req: Request, res: Response) => {
  const urlOrId = (req.query.url as string || req.query.id as string || '').trim();
  if (!urlOrId) {
    return res.status(400).json({ error: 'Playlist URL or ID is required' });
  }

  // Extract playlist ID
  let playlistId = urlOrId;
  const listMatch = urlOrId.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (listMatch) {
    playlistId = listMatch[1];
  }

  const cached = playlistCache.get(playlistId);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.data);
  }

  try {
    const yt = await getInnertube();
    const playlist = await yt.getPlaylist(playlistId);
    const title = (playlist.info as any)?.title || 'Imported Playlist';
    const thumbnail = (playlist.info as any)?.thumbnails?.[0]?.url || '';
    
    const tracks: Song[] = [];
    const videos: any[] = (playlist as any).videos || [];

    for (const v of videos) {
      const vId = v?.id || v?.video_id;
      if (!vId) continue;
      tracks.push({
        id: vId,
        source: 'youtube',
        title: v.title?.toString() || 'Unknown Title',
        artist: v.author?.name || 'Unknown Artist',
        channel: v.author?.name || 'YouTube',
        album: null,
        thumbnail: v.thumbnails?.[0]?.url || `https://i.ytimg.com/vi/${vId}/hqdefault.jpg`,
        duration: v.duration?.seconds || 180,
        url: `https://www.youtube.com/watch?v=${vId}`,
        isPlayable: true
      });
    }

    const playlistInfo: PlaylistInfo = {
      id: playlistId,
      title,
      thumbnail,
      trackCount: tracks.length,
      tracks
    };

    playlistCache.set(playlistId, {
      data: playlistInfo,
      expiresAt: Date.now() + 6 * 60 * 60 * 1000
    });

    return res.json(playlistInfo);
  } catch (err: any) {
    console.warn('[Moodsonix] Innertube playlist lookup failed, trying Piped fallback...', err);
    // Piped fallback
    try {
      const resPiped = await fetch(`${preferredPipedInstance}/playlists/${playlistId}`);
      if (resPiped.ok) {
        const pipedData = await resPiped.json();
        const tracks: Song[] = (pipedData.relatedStreams || []).map((s: any) => ({
          id: s.url ? s.url.replace('/watch?v=', '') : '',
          source: 'youtube' as const,
          title: s.title || 'Unknown Title',
          artist: s.uploaderName || 'Unknown Artist',
          channel: s.uploaderName || 'YouTube',
          album: null,
          thumbnail: s.thumbnail || '',
          duration: s.duration || 180,
          url: `https://www.youtube.com/watch?v=${s.url ? s.url.replace('/watch?v=', '') : ''}`,
          isPlayable: true
        }));

        const playlistInfo: PlaylistInfo = {
          id: playlistId,
          title: pipedData.name || 'Imported Playlist',
          thumbnail: pipedData.thumbnailUrl || '',
          trackCount: tracks.length,
          tracks
        };

        playlistCache.set(playlistId, {
          data: playlistInfo,
          expiresAt: Date.now() + 6 * 60 * 60 * 1000
        });

        return res.json(playlistInfo);
      }
    } catch {
      // Failed
    }

    res.status(404).json({ error: 'Playlist not found or is private/unavailable' });
  }
});

// Single song info lookup
app.get('/api/song/:id', async (req: Request, res: Response) => {
  const videoId = Array.isArray(req.params.id) ? req.params.id[0] : (req.params.id as string);
  if (!videoId) return res.status(400).json({ error: 'Video ID required' });

  try {
    const yt = await getInnertube();
    const info = await yt.getInfo(videoId);
    const basic = info.basic_info;

    const song: Song = {
      id: videoId,
      source: 'youtube',
      title: basic.title || 'Unknown Song',
      artist: basic.author || 'Unknown Artist',
      channel: basic.author || 'YouTube',
      album: null,
      thumbnail: basic.thumbnail?.[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: basic.duration || 180,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      isPlayable: true
    };
    res.json(song);
  } catch (err: any) {
    // Fallback song object if getInfo fails
    res.json({
      id: videoId,
      source: 'youtube',
      title: 'YouTube Track',
      artist: 'YouTube Music',
      channel: 'YouTube',
      album: null,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: 180,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      isPlayable: true
    });
  }
});

interface ResolvedAudioStream {
  videoId: string;
  audioUrl: string;
  mimeType: string;
  bitrate: number;
  contentLength: number | null;
  duration: number;
  title: string;
  artist: string;
  thumbnail: string;
  expiresAt: number;
  provider: 'youtubei' | 'piped';
}

function parseStreamExpiryMs(streamUrl: string): number {
  try {
    const parsed = new URL(streamUrl);
    const expireParam = parsed.searchParams.get('expire');
    if (expireParam) {
      const expireSec = Number(expireParam);
      if (Number.isFinite(expireSec) && expireSec > 0) {
        return expireSec * 1000;
      }
    }
  } catch {}
  return Date.now() + 4 * 60 * 60 * 1000;
}

async function resolveAudioStream(videoId: string): Promise<ResolvedAudioStream | null> {
  // 1. Try YouTube.js with deciphering across compatible clients
  try {
    const yt = await withTimeout(getStreamInnertube(), 6000);
    const clientsToTry: Array<'ANDROID' | 'IOS' | 'WEB' | 'TV_EMBEDDED'> = ['ANDROID', 'IOS', 'WEB', 'TV_EMBEDDED'];

    for (const client of clientsToTry) {
      try {
        const info = await withTimeout(yt.getBasicInfo(videoId, client), 5000);
        const format = info.chooseFormat({ type: 'audio', quality: 'best' });
        const url = format?.decipher(yt.session.player) || format?.url || '';
        if (url && /^https?:\/\//i.test(url)) {
          const basic = info.basic_info;
          return {
            videoId,
            audioUrl: url,
            mimeType: format.mime_type || 'audio/mp4',
            bitrate: format.bitrate || format.average_bitrate || 128000,
            contentLength: format.content_length ?? null,
            duration: basic?.duration || Math.round((format.approx_duration_ms || 0) / 1000),
            title: basic?.title || 'Unknown Song',
            artist: basic?.author || 'Unknown Artist',
            thumbnail: basic?.thumbnail?.[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            expiresAt: parseStreamExpiryMs(url),
            provider: 'youtubei'
          };
        }
      } catch {
        // Try next InnerTube client
      }
    }
  } catch {
    // Fall through to Piped
  }

  // 2. Fallback to Piped /streams/:videoId audioStreams
  for (const instance of [preferredPipedInstance, ...PIPED_INSTANCES.filter((i) => i !== preferredPipedInstance)]) {
    const data = await fetchJsonSafe(`${instance}/streams/${encodeURIComponent(videoId)}`, 5000);
    const audioStreams: any[] = Array.isArray(data?.audioStreams) ? data.audioStreams : [];
    if (audioStreams.length === 0) continue;

    const validStreams = audioStreams
      .filter((s) => typeof s?.url === 'string' && /^https?:\/\//i.test(s.url) && !s.videoOnly)
      .sort((a, b) => {
        const aM4a = String(a.mimeType || '').includes('mp4') ? 1 : 0;
        const bM4a = String(b.mimeType || '').includes('mp4') ? 1 : 0;
        if (aM4a !== bM4a) return bM4a - aM4a;
        return Number(b.bitrate || 0) - Number(a.bitrate || 0);
      });

    const chosen = validStreams[0];
    if (chosen?.url) {
      preferredPipedInstance = instance;
      return {
        videoId,
        audioUrl: chosen.url,
        mimeType: chosen.mimeType || 'audio/mp4',
        bitrate: Number(chosen.bitrate || 128000),
        contentLength: chosen.contentLength ? Number(chosen.contentLength) : null,
        duration: Number(data.duration || 0),
        title: data.title || 'Unknown Song',
        artist: data.uploader || 'Unknown Artist',
        thumbnail: data.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        expiresAt: parseStreamExpiryMs(chosen.url),
        provider: 'piped'
      };
    }
  }

  return null;
}

// Resolve playable audio stream URL lazily for native / audio playback
app.get(['/api/stream', '/api/stream/:id'], async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const rawId = req.params.id ?? (Array.isArray(req.query.id) ? req.query.id[0] : req.query.id);
  const videoId = String(rawId || '').trim();

  if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
    return res.status(400).json({ error: 'Valid YouTube videoId is required' });
  }

  try {
    const resolved = await resolveAudioStream(videoId);
    if (!resolved) {
      return res.status(502).json({
        error: 'Unable to resolve audio stream URL for videoId',
        videoId
      });
    }
    return res.status(200).json(resolved);
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Stream resolution failed',
      videoId
    });
  }
});

// Artist Profile Picture Helpers & Route
function normalizeArtistAvatarUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let url = rawUrl.trim();
  if (!url) return null;
  if (url.startsWith('//')) {
    url = `https:${url}`;
  }
  if (!/^https?:\/\//i.test(url)) return null;
  if (url.includes('yt3.ggpht.com') || url.includes('yt3.googleusercontent.com')) {
    url = url.replace(/=s\d+(-c-k-)?/i, '=s512$1');
  }
  return url;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Request timed out')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function fetchJsonSafe(url: string, ms: number): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Moodsonix/2.0',
        Accept: 'application/json'
      }
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (!text || (!text.trim().startsWith('{') && !text.trim().startsWith('['))) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupArtistImageViaInnertube(artistName: string): Promise<ArtistImageResult> {
  const yt = await withTimeout(getInnertube(), 4500);
  const target = artistName.toLowerCase().trim();

  try {
    const channelSearch = await withTimeout(yt.search(artistName, { type: 'channel' }), 4500);
    const candidates: any[] = (channelSearch as any)?.channels || (channelSearch as any)?.results || [];

    let bestScore = -1;
    let bestResult: ArtistImageResult = { imageUrl: null, channelId: null, channelName: null };

    for (const ch of candidates.slice(0, 8)) {
      const thumbs: any[] = ch?.author?.thumbnails || ch?.thumbnails || [];
      const rawThumb = thumbs[0]?.url || thumbs[thumbs.length - 1]?.url;
      const imageUrl = normalizeArtistAvatarUrl(rawThumb);
      if (!imageUrl) continue;

      const name = String(ch?.author?.name || '').trim();
      const lowerName = name.toLowerCase();
      const badges: any[] = ch?.author?.badges || [];

      let score = 1;
      const isArtistBadge = badges.some(
        (b) =>
          b?.style === 'BADGE_STYLE_TYPE_VERIFIED_ARTIST' ||
          String(b?.tooltip || '').toLowerCase().includes('official artist')
      );
      const isVerifiedBadge = badges.some(
        (b) => b?.style === 'BADGE_STYLE_TYPE_VERIFIED' || b?.icon_type === 'CHECK_CIRCLE_THICK'
      );

      if (isArtistBadge) score += 100;
      else if (isVerifiedBadge) score += 40;

      if (lowerName === target) score += 50;
      else if (lowerName.includes(target) || target.includes(lowerName)) score += 20;

      if (!lowerName.endsWith('- topic')) score += 15;

      if (score > bestScore) {
        bestScore = score;
        bestResult = {
          imageUrl,
          channelId: ch?.id || ch?.author?.id || null,
          channelName: name || null
        };
      }
    }

    if (bestResult.imageUrl) {
      return bestResult;
    }
  } catch {
    // Fallback to YouTube Music artist search
  }

  try {
    const musicSearch = await withTimeout(yt.music.search(artistName, { type: 'artist' }), 4000);
    const shelves: any[] = (musicSearch as any)?.contents || [];
    for (const shelf of shelves) {
      const items: any[] = shelf?.contents || [shelf];
      for (const item of items) {
        const thumbs: any[] = item?.thumbnails || item?.thumbnail?.contents || [];
        const rawThumb = thumbs[thumbs.length - 1]?.url || thumbs[0]?.url;
        const imageUrl = normalizeArtistAvatarUrl(rawThumb);
        if (imageUrl) {
          return {
            imageUrl,
            channelId: item?.id || null,
            channelName: item?.name || item?.title?.toString?.() || artistName
          };
        }
      }
    }
  } catch {
    // Continue
  }

  return { imageUrl: null, channelId: null, channelName: null };
}

async function lookupArtistImageViaYouTubeDataApi(artistName: string): Promise<ArtistImageResult> {
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) return { imageUrl: null, channelId: null, channelName: null };

  try {
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=3&q=${encodeURIComponent(
      artistName
    )}&key=${encodeURIComponent(apiKey)}`;
    const searchData = await fetchJsonSafe(searchUrl, 3500);
    const items: any[] = searchData?.items || [];
    if (items.length === 0) return { imageUrl: null, channelId: null, channelName: null };

    const channelId = items[0]?.id?.channelId || items[0]?.snippet?.channelId;
    const channelName = items[0]?.snippet?.channelTitle || artistName;

    if (channelId) {
      const chUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${encodeURIComponent(
        channelId
      )}&key=${encodeURIComponent(apiKey)}`;
      const chData = await fetchJsonSafe(chUrl, 3500);
      const thumbs = chData?.items?.[0]?.snippet?.thumbnails;
      const rawUrl = thumbs?.high?.url || thumbs?.medium?.url || thumbs?.default?.url;
      const imageUrl = normalizeArtistAvatarUrl(rawUrl);
      if (imageUrl) {
        return { imageUrl, channelId, channelName };
      }
    }

    const fallbackThumb = normalizeArtistAvatarUrl(
      items[0]?.snippet?.thumbnails?.high?.url || items[0]?.snippet?.thumbnails?.default?.url
    );
    if (fallbackThumb) {
      return { imageUrl: fallbackThumb, channelId: channelId || null, channelName };
    }
  } catch {
    // Continue
  }

  return { imageUrl: null, channelId: null, channelName: null };
}

async function lookupArtistImageViaPiped(artistName: string): Promise<ArtistImageResult> {
  const target = artistName.toLowerCase().trim();
  for (const instance of [preferredPipedInstance, ...PIPED_INSTANCES.filter((i) => i !== preferredPipedInstance)]) {
    const data = await fetchJsonSafe(
      `${instance}/search?q=${encodeURIComponent(artistName)}&filter=channels`,
      3000
    );
    const items: any[] = data?.items || [];
    if (!Array.isArray(items) || items.length === 0) continue;

    const preferred =
      items.find((it) => it?.verified && String(it?.name || '').toLowerCase().includes(target)) ||
      items.find((it) => it?.verified) ||
      items[0];

    const imageUrl = normalizeArtistAvatarUrl(preferred?.thumbnail);
    if (imageUrl) {
      preferredPipedInstance = instance;
      return {
        imageUrl,
        channelId: preferred?.url ? String(preferred.url).replace('/channel/', '') : null,
        channelName: preferred?.name || artistName
      };
    }
  }
  return { imageUrl: null, channelId: null, channelName: null };
}

app.get('/api/artist-image', async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    const artistName = String(req.query.name || req.query.artist || '').trim();
    if (!artistName) {
      return res.status(400).json({
        error: 'Artist name is required',
        imageUrl: null,
        found: false
      });
    }

    const cacheKey = artistName.toLowerCase();
    const cached = artistImageCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      if (cached.data.imageUrl) {
        res.setHeader(
          'Cache-Control',
          'public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800'
        );
      } else {
        res.setHeader('Cache-Control', 'public, s-maxage=300, max-age=300');
      }
      return res.status(200).json({
        artist: artistName,
        ...cached.data,
        found: Boolean(cached.data.imageUrl)
      });
    }

    let result: ArtistImageResult = { imageUrl: null, channelId: null, channelName: null };

    try {
      result = await lookupArtistImageViaInnertube(artistName);
    } catch {
      // Fallback below
    }

    if (!result.imageUrl) {
      result = await lookupArtistImageViaYouTubeDataApi(artistName);
    }

    if (!result.imageUrl) {
      result = await lookupArtistImageViaPiped(artistName);
    }

    if (result.imageUrl) {
      artistImageCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000
      });
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800'
      );
      return res.status(200).json({
        artist: artistName,
        ...result,
        found: true
      });
    }

    artistImageCache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + 5 * 60 * 1000
    });
    res.setHeader('Cache-Control', 'public, s-maxage=300, max-age=300');
    return res.status(200).json({
      artist: artistName,
      ...result,
      found: false
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Failed to resolve artist image',
      imageUrl: null,
      found: false
    });
  }
});

function escapeHtmlForShare(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeShareDisplayName(rawName: unknown): string {
  if (typeof rawName !== 'string') return '';
  return rawName
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 30);
}

function buildShareHtmlPage(params: {
  title: string;
  description: string;
  imageUrl: string;
  shareUrl: string;
  redirectUrl: string;
}): string {
  const safeTitle = escapeHtmlForShare(params.title);
  const safeDescription = escapeHtmlForShare(params.description);
  const safeImageUrl = escapeHtmlForShare(params.imageUrl);
  const safeShareUrl = escapeHtmlForShare(params.shareUrl);
  const safeRedirectUrl = escapeHtmlForShare(params.redirectUrl);
  const jsRedirectTarget = JSON.stringify(params.redirectUrl).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle} · Moodsonix</title>
    <meta name="description" content="${safeDescription}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${safeImageUrl}" />
    <meta property="og:url" content="${safeShareUrl}" />
    <meta property="og:site_name" content="Moodsonix" />
    <meta property="og:type" content="music.song" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${safeImageUrl}" />
    <meta name="theme-color" content="#0A0A0F" />
    <script>
      window.location.replace(${jsRedirectTarget});
    </script>
    <noscript>
      <meta http-equiv="refresh" content="0;url=${safeRedirectUrl}" />
    </noscript>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0A0F;color:#F5F5F7;font-family:system-ui,-apple-system,sans-serif;">
    <div style="text-align:center;padding:24px;">
      <p style="margin:0 0 12px;font-size:15px;color:#A0A0AA;">Opening <strong style="color:#F5F5F7;">${safeTitle}</strong> on Moodsonix...</p>
      <a href="${safeRedirectUrl}" style="color:#C8F542;font-size:14px;text-decoration:underline;">Continue to Moodsonix</a>
    </div>
  </body>
</html>`;
}

app.get(['/api/share', '/s/:id'], async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const rawId = req.params.id ?? (Array.isArray(req.query.id) ? req.query.id[0] : req.query.id);
  const shareId = String(rawId || '').trim();

  const origin = PUBLIC_APP_URL;

  if (!shareId || !/^[A-Za-z0-9_-]{1,32}$/.test(shareId)) {
    return res.status(404).send(
      buildShareHtmlPage({
        title: 'Moodsonix',
        description: 'Shared on Moodsonix',
        imageUrl: `${origin}/pwa-512x512.png`,
        shareUrl: origin,
        redirectUrl: `${origin}/`
      })
    );
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  const supabaseKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  let shareRow: { id: string; video_id: string; display_name: string | null } | null = null;
  if (supabaseUrl && supabaseKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const sbRes = await fetch(
        `${supabaseUrl}/rest/v1/shares?id=eq.${encodeURIComponent(shareId)}&select=id,video_id,display_name&limit=1`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Accept: 'application/json'
          },
          signal: controller.signal
        }
      );
      clearTimeout(timer);
      if (sbRes.ok) {
        const rows = await sbRes.json();
        if (Array.isArray(rows) && rows[0]?.video_id) {
          shareRow = rows[0];
        }
      }
    } catch {
      // Fall through to 404
    }
  }

  if (!shareRow?.video_id) {
    return res.status(404).send(
      buildShareHtmlPage({
        title: 'Moodsonix',
        description: 'Shared on Moodsonix',
        imageUrl: `${origin}/pwa-512x512.png`,
        shareUrl: `${origin}/s/${encodeURIComponent(shareId)}`,
        redirectUrl: `${origin}/`
      })
    );
  }

  const videoId = String(shareRow.video_id).trim();
  const displayName = sanitizeShareDisplayName(shareRow.display_name);

  let title = '';
  let artist = '';
  try {
    const yt = await withTimeout(getInnertube(), 3500);
    const info = await withTimeout(yt.getInfo(videoId), 3500);
    const basic = info?.basic_info;
    if (basic?.title) title = String(basic.title).trim();
    if (basic?.author) {
      const cleaned = String(basic.author).replace(/\s*-\s*Topic$/i, '').trim();
      if (cleaned) artist = cleaned;
    }
  } catch {
    // Fallback to YouTube oEmbed
  }

  if (!title || !artist) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (!title && oembed?.title) title = String(oembed.title).trim();
        if (!artist && oembed?.author_name) {
          const cleaned = String(oembed.author_name).replace(/\s*-\s*Topic$/i, '').trim();
          if (cleaned) artist = cleaned;
        }
      }
    } catch {
      // Fallback below
    }
  }

  const maxresUrl = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`;
  const hqUrl = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
  let imageUrl = hqUrl;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const headRes = await fetch(maxresUrl, { method: 'HEAD', signal: controller.signal });
    clearTimeout(timer);
    if (headRes.ok) imageUrl = maxresUrl;
  } catch {
    // Use hqdefault
  }

  const finalTitle = title || 'Moodsonix Track';
  const finalArtist = artist || 'YouTube Music';
  const sharedSuffix = displayName ? `Shared by ${displayName}` : 'Shared on Moodsonix';

  return res.status(200).send(
    buildShareHtmlPage({
      title: finalTitle,
      description: `${finalArtist} · ${sharedSuffix}`,
      imageUrl,
      shareUrl: `${origin}/s/${encodeURIComponent(shareId)}`,
      redirectUrl: `${origin}/?song=${encodeURIComponent(videoId)}`
    })
  );
});

// Ensure unknown /api/* requests always return JSON instead of SPA index.html
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found' });
});

// Mount Vite or serve static production build
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';
  const isDev = !isProd;

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve('dist', 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`[Moodsonix] Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('[Moodsonix] Server startup error:', err);
  process.exit(1);
});
