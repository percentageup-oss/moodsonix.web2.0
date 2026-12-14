import React from 'react';
import { Song } from '../../../types/music';
import { SortableQueueList } from '../SortableQueueList';
import { ListMusic, X } from 'lucide-react';

interface PlayerQueueDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  queue: Song[];
  onPlayFromQueue: (song: Song, index: number) => void;
  onReorderQueue: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onDragStateChange: (isDragging: boolean) => void;
}

export const PlayerQueueDrawer: React.FC<PlayerQueueDrawerProps> = ({
  isOpen,
  onClose,
  queue,
  onPlayFromQueue,
  onReorderQueue,
  onRemoveFromQueue,
  onDragStateChange
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        data-no-drag="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-[72dvh] rounded-t-3xl sm:rounded-3xl bg-[var(--surface-elevated)] border border-[var(--border-color)] shadow-2xl p-5 flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] font-semibold">
              // UP NEXT ({queue.length} TRACKS)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue"
            className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain pr-1">
          {queue.length === 0 ? (
            <div className="py-16 text-center text-[var(--text-muted)]">
              <ListMusic className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">Your queue is empty</p>
              <p className="text-xs mt-1">Search songs or explore moods to add tracks</p>
            </div>
          ) : (
            <SortableQueueList
              queue={queue}
              onPlayFromQueue={(song, idx) => {
                onPlayFromQueue(song, idx);
                onClose();
              }}
              onReorder={onReorderQueue}
              onRemove={onRemoveFromQueue}
              onDragStateChange={onDragStateChange}
            />
          )}
        </div>
      </div>
    </div>
  );
};
