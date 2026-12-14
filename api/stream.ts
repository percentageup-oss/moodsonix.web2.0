import { Innertube, UniversalCache, Log, Parser } from 'youtubei.js';

try {
  Parser.setParserErrorHandler((context: any) => {
    if (
      context?.error_type === 'class_not_found' ||
      context?.classname === 'ListView' ||
      context?.classname === 'ListItemView'
    ) {
      return;
    }
  });
  Log.setLevel(Log.Level.ERROR);
} catch {}

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.privacydev.net',
  'https://piped-api.lunar.icu'
];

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

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : req.query?.id;
  const videoId = String(rawId || '').trim();
  if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
    return res.status(400).json({ error: 'Valid YouTube videoId is required' });
  }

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
          return res.status(200).json({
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
          });
        }
      } catch {
        // Continue
      }
    }
  } catch {
    // Fallback to Piped
  }

  for (const instance of PIPED_INSTANCES) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const upstream = await fetch(`${instance}/streams/${encodeURIComponent(videoId)}`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Moodsonix/2.0', Accept: 'application/json' }
      });
      if (!upstream.ok) continue;
      const data = await upstream.json();
      const audioStreams: any[] = Array.isArray(data?.audioStreams) ? data.audioStreams : [];
      const chosen = audioStreams
        .filter((s) => typeof s?.url === 'string' && /^https?:\/\//i.test(s.url) && !s.videoOnly)
        .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0))[0];

      if (chosen?.url) {
        return res.status(200).json({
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
        });
      }
    } catch {
      // Continue
    } finally {
      clearTimeout(timer);
    }
  }

  return res.status(502).json({
    error: 'Unable to resolve audio stream URL for videoId',
    videoId
  });
}
