import React from 'react';
import { Song } from '../../types/music';
import { usePlayer } from '../../context/PlayerContext';
import { useQueue } from '../../context/QueueContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { formatTime, cn } from '../../lib/utils';
import { Play, Pause, Heart, ListPlus, Loader2, FolderPlus } from 'lucide-react';
import { ArtistLinks } from './ArtistLinks';

interface SongCardProps {
  song: Song;
  onShare?: (song: Song) => void;
}

export const SongCard: React.FC<SongCardProps> = ({ song }) => {
  const { currentSong, isPlaying, isLoading, playSong, togglePlay } = usePlayer();
  const { addToQueue, toggleLike, isLiked } = useQueue();
  const { setAddToPlaylistTarget } = usePlaylists();

  const isCurrent = currentSong?.id === song.id;
  const isSongPlaying = isCurrent && isPlaying;
  const liked = isLiked(song.id);

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrent) {
      togglePlay();
    } else {
      playSong(song);
    }
  };

  return (
    <div
      onClick={handlePlayClick}
      className={cn(
        'group relative flex flex-col p-3 rounded-3xl cursor-pointer transition-all duration-200 border bg-[var(--surface)] hover:bg-[var(--surface-secondary)]',
        isCurrent
          ? 'border-[var(--accent)] shadow-[0_8px_24px_-8px_var(--accent-glow)]'
          : 'border-[var(--border-color)] hover:border-white/15'
      )}
    >
      {/* Artwork with floating play button */}
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[var(--surface-secondary)] mb-3 border border-[var(--border-color)]">
        <img
          src={song.thumbnail}
          alt={song.title}
          draggable={false}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 select-none"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />

        {/* Play Button Overlay */}
        <button
          onClick={handlePlayClick}
          className={cn(
            'absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 transform glow-accent-sm',
            isCurrent
              ? 'bg-[var(--accent)] text-[var(--on-accent)] scale-100 opacity-100'
              : 'bg-[var(--accent)] text-[var(--on-accent)] opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 hover:scale-105'
          )}
          title={isCurrent && isLoading ? 'Loading...' : isSongPlaying ? 'Pause' : 'Play'}
        >
          {isCurrent && isLoading ? (
            <Loader2 className="w-5 h-5 text-[var(--on-accent)] animate-spin" />
          ) : isSongPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Duration badge */}
        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[10px] font-mono text-white/90 border border-white/10">
          {formatTime(song.duration)}
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p
          className={cn(
            'font-semibold text-sm truncate',
            isCurrent ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
          )}
        >
          {song.title}
        </p>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-1">
          <ArtistLinks artist={song.artist} className="truncate block" />
        </p>
      </div>

      {/* Quick Actions Footer */}
      <div
        className="flex items-center justify-between mt-2.5 pt-2 border-t border-[var(--border-color)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => toggleLike(song)}
          title={liked ? 'Unlike' : 'Like'}
          className={cn(
            'p-1.5 rounded-full transition-colors hover:bg-[var(--surface-elevated)]',
            liked ? 'text-red-500' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          )}
        >
          <Heart className={cn('w-3.5 h-3.5', liked && 'fill-current')} />
        </button>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setAddToPlaylistTarget(song)}
            title="Add to playlist"
            className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => addToQueue(song)}
            title="Add to queue"
            className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <ListPlus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
