import React, { useState, useEffect, useMemo } from 'react';
import { Song } from '../../types/music';
import { useAuth } from '../../context/AuthContext';
import { useUser } from '../../context/UserContext';
import { useToast } from '../../context/ToastContext';
import { supabase } from '../../lib/supabase';
import { readUserString, writeUserString, removeUserKey } from '../../lib/userStorage';
import { PUBLIC_APP_URL } from '../../lib/appConfig';
import { searchMusic } from '../../services/musicApi';
import { X, Copy, Check, Share2, Link as LinkIcon, Loader2, User as UserIcon, Lock } from 'lucide-react';

interface ShareSongModalProps {
  song: Song | null;
  isOpen: boolean;
  onClose: () => void;
}

const SHARE_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SHARE_NAME_STORAGE_KEY = 'share_display_name';

function generateShareId(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHARE_ID_ALPHABET[bytes[i] % SHARE_ID_ALPHABET.length];
  }
  return out;
}

function sanitizeShareNameInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .slice(0, 30);
}

function cleanArtistName(rawArtist: string): string {
  return (rawArtist || '').replace(/\s*-\s*Topic$/i, '').trim() || 'YouTube Music';
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const ShareSongModal: React.FC<ShareSongModalProps> = ({ song, isOpen, onClose }) => {
  const { authUser, isGuest, setShowAuthModal } = useAuth();
  const { user } = useUser();
  const { showToast } = useToast();

  const [sharedByInput, setSharedByInput] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewThumb, setPreviewThumb] = useState('');

  const isLoggedIn = Boolean(authUser && !isGuest);

  // Initialize "Shared by" field for logged-in users and reset link state on open
  useEffect(() => {
    if (!isOpen || !song) return;

    setShareUrl(null);
    setCopied(false);
    setCreating(false);

    if (song.id && !song.id.startsWith('itunes_')) {
      setPreviewThumb(`https://i.ytimg.com/vi/${song.id}/maxresdefault.jpg`);
    } else {
      setPreviewThumb(song.thumbnail);
    }

    if (isLoggedIn && authUser) {
      const savedName = readUserString(authUser.id, SHARE_NAME_STORAGE_KEY);
      if (savedName !== null) {
        setSharedByInput(sanitizeShareNameInput(savedName).trim());
      } else {
        setSharedByInput(sanitizeShareNameInput(user.displayName).trim());
      }
    } else {
      setSharedByInput('');
    }
  }, [isOpen, song?.id, isLoggedIn, authUser?.id, user.displayName]);

  const cleanArtist = useMemo(() => cleanArtistName(song?.artist || ''), [song?.artist]);
  const trimmedDisplayName = useMemo(
    () => sanitizeShareNameInput(sharedByInput).trim().slice(0, 30),
    [sharedByInput]
  );

  if (!isOpen || !song) return null;

  const previewSharedByText =
    isLoggedIn && trimmedDisplayName
      ? `Shared by ${trimmedDisplayName}`
      : 'Shared on Moodsonix';

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = sanitizeShareNameInput(e.target.value);
    setSharedByInput(cleaned);
    setShareUrl(null);
    setCopied(false);

    if (isLoggedIn && authUser) {
      const trimmed = cleaned.trim();
      if (trimmed) {
        writeUserString(authUser.id, SHARE_NAME_STORAGE_KEY, trimmed);
      } else {
        removeUserKey(authUser.id, SHARE_NAME_STORAGE_KEY);
      }
    }
  };

  const resolveVideoId = async (): Promise<string> => {
    if (!song.id.startsWith('itunes_')) {
      return song.id;
    }
    try {
      const { results } = await searchMusic(`${song.title} ${cleanArtist}`);
      const ytMatch = results.find((r) => r.id && !r.id.startsWith('itunes_'));
      if (ytMatch) return ytMatch.id;
    } catch {
      // Fallback to original id
    }
    return song.id;
  };

  const createOrGetShareUrl = async (): Promise<string> => {
    if (shareUrl) return shareUrl;

    const videoId = await resolveVideoId();
    const origin = PUBLIC_APP_URL;

    // Persist last used name for logged-in users
    if (isLoggedIn && authUser) {
      if (trimmedDisplayName) {
        writeUserString(authUser.id, SHARE_NAME_STORAGE_KEY, trimmedDisplayName);
      } else {
        removeUserKey(authUser.id, SHARE_NAME_STORAGE_KEY);
      }
    }

    // Attempt up to 2 times in the rare event of an 8-char primary key collision
    for (let attempt = 0; attempt < 2; attempt++) {
      const shareId = generateShareId(8);
      const payload: {
        id: string;
        video_id: string;
        display_name: string | null;
        user_id: string | null;
      } =
        isLoggedIn && authUser
          ? {
              id: shareId,
              video_id: videoId,
              display_name: trimmedDisplayName || null,
              user_id: authUser.id
            }
          : {
              id: shareId,
              video_id: videoId,
              display_name: null,
              user_id: null
            };

      const { error } = await supabase.from('shares').insert(payload);
      if (!error) {
        const createdUrl = `${origin}/s/${shareId}`;
        setShareUrl(createdUrl);
        return createdUrl;
      }

      // Retry only on unique violation (23505)
      if (error.code !== '23505') {
        throw error;
      }
    }

    throw new Error('Could not generate unique share link');
  };

  const handleCopyLink = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const url = await createOrGetShareUrl();
      const copiedOk = await copyTextToClipboard(url);
      if (copiedOk) {
        setCopied(true);
        showToast('Share link copied to clipboard', 'success');
        setTimeout(() => setCopied(false), 2000);
      } else {
        showToast('Link ready — copy it from the field above', 'info');
      }
    } catch (err) {
      console.warn('[Moodsonix Share] Failed to create short share link, using direct fallback:', err);
      const fallbackUrl = `${PUBLIC_APP_URL}/?song=${encodeURIComponent(song.id)}`;
      setShareUrl(fallbackUrl);
      const copiedOk = await copyTextToClipboard(fallbackUrl);
      if (copiedOk) {
        setCopied(true);
        showToast('Copied direct song link', 'info');
        setTimeout(() => setCopied(false), 2000);
      } else {
        showToast('Could not copy link', 'error');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleNativeShare = async () => {
    if (creating) return;
    if (!navigator.share) {
      await handleCopyLink();
      return;
    }

    setCreating(true);
    try {
      const url = await createOrGetShareUrl();
      await navigator.share({
        title: `${song.title} - ${cleanArtist} on Moodsonix`,
        text: `${cleanArtist} · ${previewSharedByText}`,
        url
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        const fallbackUrl = `${PUBLIC_APP_URL}/?song=${encodeURIComponent(song.id)}`;
        try {
          await navigator.share({
            title: `${song.title} - ${cleanArtist} on Moodsonix`,
            text: `Listen to "${song.title}" by ${cleanArtist} on Moodsonix:`,
            url: fallbackUrl
          });
        } catch {}
      }
    } finally {
      setCreating(false);
    }
  };

  const handleThumbError = () => {
    const hqUrl =
      song.id && !song.id.startsWith('itunes_')
        ? `https://i.ytimg.com/vi/${song.id}/hqdefault.jpg`
        : song.thumbnail;
    if (previewThumb !== hqUrl) {
      setPreviewThumb(hqUrl);
    } else if (previewThumb !== song.thumbnail) {
      setPreviewThumb(song.thumbnail);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[var(--surface-elevated)] border border-[var(--border-color)] shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-sm font-mono uppercase tracking-wider font-semibold text-[var(--text-primary)]">
              // SHARE SONG
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Link Preview Card */}
        <div className="mb-4">
          <span className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Link Preview
          </span>
          <div className="rounded-2xl overflow-hidden bg-[var(--surface)] border border-[var(--border-color)] shadow-inner">
            <div className="relative aspect-video w-full bg-black/40 overflow-hidden">
              <img
                src={previewThumb || song.thumbnail}
                alt={song.title}
                onError={handleThumbError}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 to-transparent" />
              <span className="absolute bottom-2 left-3 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-black/70 text-[var(--accent)] border border-white/10">
                Moodsonix
              </span>
            </div>
            <div className="p-3.5 space-y-1">
              <p className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                {PUBLIC_APP_URL.replace(/^https?:\/\//i, '')}
              </p>
              <h4 className="font-serif text-base font-semibold text-[var(--text-primary)] truncate">
                {song.title}
              </h4>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {cleanArtist} &middot; {previewSharedByText}
              </p>
            </div>
          </div>
        </div>

        {/* Logged-in "Shared by" input OR Guest prompt */}
        {isLoggedIn ? (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="share-display-name"
                className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5"
              >
                <UserIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Shared by</span>
              </label>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {sharedByInput.length}/30
              </span>
            </div>
            <input
              id="share-display-name"
              type="text"
              maxLength={30}
              value={sharedByInput}
              onChange={handleNameChange}
              placeholder="Your name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        ) : (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-color)] flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowAuthModal(true);
                }}
                className="text-[var(--accent)] hover:underline font-medium cursor-pointer"
              >
                Log in
              </button>{' '}
              to add your name
            </span>
          </div>
        )}

        {/* Generated Link Display + Copy Link Button */}
        <div className="space-y-2.5">
          {shareUrl && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-color)]">
              <LinkIcon className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 bg-transparent text-xs font-mono text-[var(--text-secondary)] truncate focus:outline-none"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            disabled={creating}
            className="w-full py-2.5 px-4 rounded-full bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold hover:bg-[var(--accent-hover)] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-md glow-accent-sm"
          >
            {creating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Link...</span>
              </>
            ) : copied ? (
              <>
                <Check className="w-4 h-4" />
                <span>Copied Link</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={creating}
              className="w-full py-2.5 rounded-full bg-[var(--surface)] hover:bg-[var(--surface-secondary)] text-[var(--text-primary)] border border-[var(--border-color)] text-xs font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[var(--accent)]" />
              <span>Share via apps...</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
