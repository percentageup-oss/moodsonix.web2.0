import { Innertube, UniversalCache, Log, Parser } from 'youtubei.js';
import { PUBLIC_APP_URL } from '../src/lib/appConfig.js';

try {
  Parser.setParserErrorHandler((context) => {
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

let innertubeInstance = null;
let innertubePromise = null;

async function getInnertube() {
  if (innertubeInstance) return innertubeInstance;
  if (innertubePromise) return innertubePromise;

  innertubePromise = (async () => {
    try {
      const yt = await Innertube.create({
        cache: new UniversalCache(false),
        generate_session_locally: true,
        retrieve_player: false
      });
      innertubeInstance = yt;
      return yt;
    } catch (err) {
      innertubePromise = null;
      throw err;
    }
  })();

  return innertubePromise;
}

function withTimeout(promise, ms) {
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanArtistName(rawArtist) {
  const cleaned = String(rawArtist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .trim();
  return cleaned || 'YouTube Music';
}

function sanitizeDisplayName(rawName) {
  if (typeof rawName !== 'string') return '';
  return rawName
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 30);
}

async function fetchShareRow(shareId) {
  const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const supabaseKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (!supabaseUrl || !supabaseKey) {
    return { row: null, configError: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const endpoint = `${supabaseUrl}/rest/v1/shares?id=eq.${encodeURIComponent(
      shareId
    )}&select=id,video_id,display_name&limit=1`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      return { row: null, configError: false };
    }

    const rows = await response.json();
    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.video_id) {
      return { row: rows[0], configError: false };
    }
    return { row: null, configError: false };
  } catch {
    return { row: null, configError: false };
  } finally {
    clearTimeout(timer);
  }
}

async function resolveThumbnail(videoId) {
  const maxresUrl = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`;
  const hqUrl = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const headRes = await fetch(maxresUrl, {
      method: 'HEAD',
      signal: controller.signal
    });
    if (headRes.ok) {
      return maxresUrl;
    }
  } catch {
    // Fall back to hqdefault
  } finally {
    clearTimeout(timer);
  }

  return hqUrl;
}

async function fetchSongMetadata(videoId) {
  let title = '';
  let artist = '';

  // 1. Primary metadata source used by the app (Innertube)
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
    // Fall back to YouTube oEmbed
  }

  // 2. Fallback to YouTube oEmbed
  if (!title || !artist) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(
          `https://www.youtube.com/watch?v=${videoId}`
        )}&format=json`,
        { signal: controller.signal }
      );
      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (!title && oembed?.title) title = String(oembed.title).trim();
        if (!artist && oembed?.author_name) artist = cleanArtistName(oembed.author_name);
      }
    } catch {
      // Fall back to defaults below
    } finally {
      clearTimeout(timer);
    }
  }

  const thumbnail = await resolveThumbnail(videoId);

  return {
    title: title || 'Moodsonix Track',
    artist: artist || 'YouTube Music',
    thumbnail
  };
}

function buildHtmlPage({ title, description, imageUrl, shareUrl, redirectUrl }) {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeImageUrl = escapeHtml(imageUrl);
  const safeShareUrl = escapeHtml(shareUrl);
  const safeRedirectUrl = escapeHtml(redirectUrl);
  const jsRedirectTarget = JSON.stringify(redirectUrl).replace(/</g, '\\u003c');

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

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  const rawId = Array.isArray(req.query?.id) ? req.query.id[0] : req.query?.id;
  const shareId = String(rawId || '').trim();
  const origin = PUBLIC_APP_URL;

  if (!shareId || !/^[A-Za-z0-9_-]{1,32}$/.test(shareId)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send(
      buildHtmlPage({
        title: 'Moodsonix',
        description: 'Shared on Moodsonix',
        imageUrl: `${origin}/pwa-512x512.png`,
        shareUrl: origin,
        redirectUrl: `${origin}/`
      })
    );
  }

  const { row } = await fetchShareRow(shareId);
  if (!row || !row.video_id) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send(
      buildHtmlPage({
        title: 'Moodsonix',
        description: 'Shared on Moodsonix',
        imageUrl: `${origin}/pwa-512x512.png`,
        shareUrl: `${origin}/s/${encodeURIComponent(shareId)}`,
        redirectUrl: `${origin}/`
      })
    );
  }

  const videoId = String(row.video_id).trim();
  const displayName = sanitizeDisplayName(row.display_name);
  const { title, artist, thumbnail } = await fetchSongMetadata(videoId);

  const sharedSuffix = displayName ? `Shared by ${displayName}` : 'Shared on Moodsonix';
  const description = `${artist} · ${sharedSuffix}`;
  const shareUrl = `${origin}/s/${encodeURIComponent(shareId)}`;
  const redirectUrl = `${origin}/?song=${encodeURIComponent(videoId)}`;

  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(
    buildHtmlPage({
      title,
      description,
      imageUrl: thumbnail,
      shareUrl,
      redirectUrl
    })
  );
}
