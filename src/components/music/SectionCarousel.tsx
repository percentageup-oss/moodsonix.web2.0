import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SectionCarouselProps {
  title: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  itemCount?: number;
  ariaLabel?: string;
}

export const SectionCarousel: React.FC<SectionCarouselProps> = ({
  title,
  action,
  children,
  itemCount,
  ariaLabel
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false
  });
  const suppressClickRef = useRef(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    updateScrollEdges();
    const rafId = requestAnimationFrame(updateScrollEdges);
    const el = scrollRef.current;
    if (!el) return () => cancelAnimationFrame(rafId);

    const handleScroll = () => updateScrollEdges();
    el.addEventListener('scroll', handleScroll, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScrollEdges());
      ro.observe(el);
    }
    window.addEventListener('resize', updateScrollEdges, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', handleScroll);
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [updateScrollEdges, itemCount]);

  // Convert vertical mouse-wheel scrolling over the carousel into horizontal scrolling
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.deltaY === 0) {
        return;
      }
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 2) return;

      const scrollingRight = e.deltaY > 0;
      const atStart = el.scrollLeft <= 1;
      const atEnd = el.scrollLeft >= maxScroll - 1;

      if ((scrollingRight && !atEnd) || (!scrollingRight && !atStart)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Mouse click-and-drag horizontal scrolling on desktop
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const ds = dragStateRef.current;
      const el = scrollRef.current;
      if (!ds.active || !el) return;

      const deltaX = e.pageX - ds.startX;
      if (!ds.didDrag && Math.abs(deltaX) > 5) {
        ds.didDrag = true;
        suppressClickRef.current = true;
        setIsDragging(true);
      }

      if (ds.didDrag) {
        e.preventDefault();
        el.scrollLeft = ds.startScrollLeft - deltaX;
      }
    };

    const handleMouseUp = () => {
      const ds = dragStateRef.current;
      if (!ds.active) return;

      const hadDragged = ds.didDrag;
      ds.active = false;
      ds.didDrag = false;
      setIsDragging(false);

      if (hadDragged) {
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', handleMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;

    dragStateRef.current = {
      active: true,
      startX: e.pageX,
      startScrollLeft: el.scrollLeft,
      didDrag: false
    };
    suppressClickRef.current = false;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(212, Math.floor(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <section className="group/carousel space-y-3" aria-label={ariaLabel}>
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">{title}</div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Desktop hover-revealed Left/Right arrow buttons */}
          <div className="hidden md:flex items-center gap-1 opacity-0 group-hover/carousel:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll left"
              title="Scroll left"
              className="w-7 h-7 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              disabled={!canScrollRight}
              aria-label="Scroll right"
              title="Scroll right"
              className="w-7 h-7 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/60 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {action}
        </div>
      </div>

      {/* Horizontal Carousel Track + Soft Right-Edge Fade */}
      <div className="relative">
        <div
          ref={scrollRef}
          onMouseDown={handleMouseDown}
          onClickCapture={handleClickCapture}
          style={{
            scrollSnapType: isDragging ? 'none' : 'x proximity',
            scrollBehavior: isDragging ? 'auto' : 'smooth',
            WebkitOverflowScrolling: 'touch'
          }}
          className={cn(
            'flex items-stretch gap-3 overflow-x-auto overscroll-x-contain no-scrollbar pb-1',
            isDragging ? 'cursor-grabbing [&_*]:!cursor-grabbing select-none' : 'cursor-grab'
          )}
        >
          {children}
        </div>

        {/* Soft fade on right edge when more items exist off-screen */}
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-16 bg-gradient-to-l from-[var(--bg)] via-[var(--bg)]/70 to-transparent transition-opacity duration-200',
            canScrollRight ? 'opacity-100' : 'opacity-0'
          )}
        />
      </div>
    </section>
  );
};
