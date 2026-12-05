import React, { useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  MouseSensorOptions,
  TouchSensor,
  TouchSensorOptions,
  closestCenter,
  defaultDropAnimationSideEffects,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ArrowUp, ArrowDown, X } from 'lucide-react';
import { Song } from '../../types/music';
import { formatTime, cn } from '../../lib/utils';
import { ArtistLinks } from './ArtistLinks';

function shouldIgnoreDragStart(element: HTMLElement | null): boolean {
  let cur: HTMLElement | null = element;
  while (cur) {
    if (cur.dataset?.dndHandle === 'true') return false;
    if (cur.dataset?.noDnd === 'true') return true;
    if (
      cur.tagName === 'BUTTON' ||
      cur.tagName === 'A' ||
      cur.tagName === 'INPUT' ||
      cur.tagName === 'SELECT' ||
      cur.tagName === 'TEXTAREA'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

class QueueMouseSensor extends MouseSensor {
  static activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: (
        { nativeEvent: event }: React.MouseEvent,
        options: MouseSensorOptions
      ) => {
        if (event.button !== 0) return false;
        if (shouldIgnoreDragStart(event.target as HTMLElement | null)) return false;
        return MouseSensor.activators[0].handler(
          { nativeEvent: event } as React.MouseEvent,
          options
        );
      }
    }
  ];
}

class HandleTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: (
        { nativeEvent: event }: React.TouchEvent,
        options: TouchSensorOptions
      ) => {
        const target = event.target as HTMLElement | null;
        if (!target?.closest('[data-dnd-handle="true"]')) return false;
        return TouchSensor.activators[0].handler(
          { nativeEvent: event } as React.TouchEvent,
          options
        );
      }
    }
  ];
}

class RowTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: (
        { nativeEvent: event }: React.TouchEvent,
        options: TouchSensorOptions
      ) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-dnd-handle="true"]')) return false;
        if (shouldIgnoreDragStart(target)) return false;
        return TouchSensor.activators[0].handler(
          { nativeEvent: event } as React.TouchEvent,
          options
        );
      }
    }
  ];
}

export interface SortableQueueListProps {
  queue: Song[];
  onPlayFromQueue: (song: Song, index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
  onDragStateChange?: (isDragging: boolean) => void;
}

interface SortableQueueRowProps {
  id: string;
  song: Song;
  index: number;
  totalCount: number;
  isAnyDragging: boolean;
  wasDraggingRef: React.MutableRefObject<boolean>;
  onPlayFromQueue: (song: Song, index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
}

const SortableQueueRow: React.FC<SortableQueueRowProps> = ({
  id,
  song,
  index,
  totalCount,
  isAnyDragging,
  wasDraggingRef,
  onPlayFromQueue,
  onReorder,
  onRemove
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-sortable-queue-item="true"
      data-no-drag="true"
      onMouseDown={(e) => {
        listeners?.onMouseDown?.(e);
      }}
      onTouchStart={(e) => {
        listeners?.onTouchStart?.(e);
      }}
      onClick={() => {
        if (wasDraggingRef.current) return;
        onPlayFromQueue(song, index);
      }}
      className={cn(
        'group flex items-center justify-between p-2.5 rounded-xl border box-border select-none',
        isDragging
          ? 'border-dashed border-[var(--accent)]/60 bg-[var(--accent)]/[0.06] cursor-grabbing'
          : cn(
              'bg-[var(--surface)] border-[var(--border-color)] cursor-grab active:cursor-grabbing',
              !isAnyDragging && 'hover:bg-[var(--surface-secondary)] transition-colors'
            )
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between w-full min-w-0',
          isDragging && 'opacity-20 pointer-events-none'
        )}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {/* 6-dot drag handle (keyboard focusable + immediate touch/mouse drag) */}
          <button
            ref={setActivatorNodeRef}
            type="button"
            data-dnd-handle="true"
            data-no-drag="true"
            {...attributes}
            onKeyDown={(e) => {
              listeners?.onKeyDown?.(e);
            }}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Reorder ${song.title}, track ${index + 1} of ${totalCount}. Press Space to pick up, arrow keys to move, Space to drop.`}
            title="Drag to reorder (or press Space then arrow keys)"
            style={{ touchAction: 'none' }}
            className="p-1.5 -ml-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-colors shrink-0 cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-4 h-4" />
          </button>

          <span className="w-5 text-center font-mono text-xs text-[var(--text-muted)] shrink-0 tabular-nums">
            {index + 1}
          </span>

          <img
            src={song.thumbnail}
            alt={song.title}
            draggable={false}
            className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[var(--surface-secondary)]"
          />

          <div className="min-w-0 flex-1">
            <p className="font-medium text-xs truncate text-[var(--text-primary)] group-hover:text-[var(--accent)]">
              {song.title}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              <ArtistLinks artist={song.artist} className="truncate block" />
            </p>
          </div>
        </div>

        {/* Queue Controls: Move up/down, remove */}
        <div
          className="flex items-center gap-0.5 sm:gap-1 shrink-0 ml-2"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-[11px] font-mono text-[var(--text-muted)] mr-1.5 sm:mr-2 hidden sm:inline tabular-nums">
            {formatTime(song.duration)}
          </span>

          {index > 0 && (
            <button
              type="button"
              onClick={() => onReorder(index, index - 1)}
              title="Move up"
              aria-label={`Move ${song.title} up`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          )}

          {index < totalCount - 1 && (
            <button
              type="button"
              onClick={() => onReorder(index, index + 1)}
              title="Move down"
              aria-label={`Move ${song.title} down`}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onRemove(index)}
            title="Remove from queue"
            aria-label={`Remove ${song.title} from queue`}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface QueueRowOverlayProps {
  song: Song;
  index: number;
  totalCount: number;
}

const QueueRowOverlay: React.FC<QueueRowOverlayProps> = ({ song, index, totalCount }) => {
  return (
    <div className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--accent)] ring-1 ring-[var(--accent)]/40 shadow-[0_14px_34px_rgba(0,0,0,0.65),0_0_18px_var(--accent-glow)] scale-[1.02] cursor-grabbing select-none box-border">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <span className="p-1.5 -ml-1 rounded-lg text-[var(--accent)] shrink-0">
          <GripVertical className="w-4 h-4" />
        </span>

        <span className="w-5 text-center font-mono text-xs text-[var(--accent)] font-semibold shrink-0 tabular-nums">
          {index + 1}
        </span>

        <img
          src={song.thumbnail}
          alt={song.title}
          draggable={false}
          className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[var(--surface-secondary)]"
        />

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-xs truncate text-[var(--accent)]">
            {song.title}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">
            {song.artist}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 ml-2 opacity-60">
        <span className="text-[11px] font-mono text-[var(--text-muted)] mr-1.5 sm:mr-2 hidden sm:inline tabular-nums">
          {formatTime(song.duration)}
        </span>
        {index > 0 && (
          <span className="p-1.5 rounded-lg text-[var(--text-muted)]">
            <ArrowUp className="w-3.5 h-3.5" />
          </span>
        )}
        {index < totalCount - 1 && (
          <span className="p-1.5 rounded-lg text-[var(--text-muted)]">
            <ArrowDown className="w-3.5 h-3.5" />
          </span>
        )}
        <span className="p-1.5 rounded-lg text-[var(--text-muted)]">
          <X className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
};

const dropAnimationConfig = {
  duration: 180,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: '0.35'
      }
    }
  })
};

export const SortableQueueList: React.FC<SortableQueueListProps> = ({
  queue,
  onPlayFromQueue,
  onReorder,
  onRemove,
  onDragStateChange
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const wasDraggingRef = useRef<boolean>(false);

  const itemIds = useMemo(
    () => queue.map((song, idx) => song.queueUid || `${song.id}-${idx}`),
    [queue]
  );

  const sensors = useSensors(
    useSensor(QueueMouseSensor, {
      activationConstraint: { distance: 6 }
    }),
    useSensor(HandleTouchSensor, {
      activationConstraint: { distance: 4 }
    }),
    useSensor(RowTouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const activeIndex = activeId ? itemIds.indexOf(activeId) : -1;
  const activeSong = activeIndex >= 0 ? queue[activeIndex] : null;

  const handleDragStart = (event: DragStartEvent) => {
    wasDraggingRef.current = true;
    setActiveId(String(event.active.id));
    onDragStateChange?.(true);
  };

  const finishDrag = () => {
    setActiveId(null);
    onDragStateChange?.(false);
    setTimeout(() => {
      wasDraggingRef.current = false;
    }, 120);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = itemIds.indexOf(String(active.id));
      const newIndex = itemIds.indexOf(String(over.id));
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        onReorder(oldIndex, newIndex);
      }
    }
    finishDrag();
  };

  const handleDragCancel = () => {
    finishDrag();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      autoScroll={{
        threshold: { x: 0, y: 0.18 },
        acceleration: 12,
        interval: 5
      }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <div className="space-y-1 overflow-x-hidden select-none">
          {queue.map((song, idx) => {
            const id = itemIds[idx];
            return (
              <SortableQueueRow
                key={id}
                id={id}
                song={song}
                index={idx}
                totalCount={queue.length}
                isAnyDragging={activeId !== null}
                wasDraggingRef={wasDraggingRef}
                onPlayFromQueue={onPlayFromQueue}
                onReorder={onReorder}
                onRemove={onRemove}
              />
            );
          })}
        </div>
      </SortableContext>

      <DragOverlay zIndex={70} dropAnimation={dropAnimationConfig}>
        {activeSong && activeIndex >= 0 ? (
          <QueueRowOverlay
            song={activeSong}
            index={activeIndex}
            totalCount={queue.length}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
