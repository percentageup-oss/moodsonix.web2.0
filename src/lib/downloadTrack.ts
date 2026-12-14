import { Song } from '../types/music';
import { safeJsonResponse } from '../services/musicApi';

interface StreamResolveResponse {
  audioUrl?: string;
  mimeType?: string;
  title?: string;
  error?: string;
}

function sanitizeFilename(raw: string): string {
  return (
    raw
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90) || 'moodsonix-track'
  );
}

function inferExtension(mimeType?: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  return 'm4a';
}

function triggerAnchorDownload(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadTrackAudio(song: Song): Promise<{ ok: boolean; message: string }> {
  try {
    let streamUrl = song.audioUrl || '';
    let mimeType = 'audio/mp4';

    if (!streamUrl) {
      const res = await fetch(`/api/stream/${encodeURIComponent(song.id)}`);
      const { data, isJson } = await safeJsonResponse<StreamResolveResponse>(res);
      if (!res.ok || !isJson || !data?.audioUrl) {
        return {
          ok: false,
          message: data?.error || 'Audio download stream unavailable for this track.'
        };
      }
      streamUrl = data.audioUrl;
      mimeType = data.mimeType || mimeType;
    }

    const filename = `${sanitizeFilename(`${song.artist} - ${song.title}`)}.${inferExtension(mimeType)}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const blobRes = await fetch(streamUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (blobRes.ok) {
        const blob = await blobRes.blob();
        const objectUrl = URL.createObjectURL(blob);
        triggerAnchorDownload(objectUrl, filename);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
        return { ok: true, message: `Downloading "${song.title}"` };
      }
    } catch {
      // Cross-origin direct stream fallback via anchor download
    }

    triggerAnchorDownload(streamUrl, filename);
    return { ok: true, message: `Started download for "${song.title}"` };
  } catch {
    return { ok: false, message: 'Could not download audio right now.' };
  }
}
