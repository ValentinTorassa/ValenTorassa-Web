import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import './shelf.css';

type ShelfProps = {
  /** Accessible name of the scrolling list. */
  label: string;
  previousLabel: string;
  nextLabel: string;
  /** What sits left of the arrows: a heading, filters. */
  head?: ReactNode;
  className?: string;
  /** Changing it (a new filter) brings the shelf back to its first card. */
  resetKey?: string;
  /** The `<li>` items. */
  children: ReactNode;
};

type View = { start: boolean; end: boolean; left: number; width: number };

const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/**
 * A row of cards that scrolls sideways: it snaps card by card, the arrows move a screenful,
 * a mouse can drag it, the keyboard scrolls it once it has focus, and a thin bar shows where you
 * are. It bleeds to the edges of its section (shelf.css), so the next card peeks in. Without
 * scripts it is still a scrollable row.
 */
export function Shelf({ label, previousLabel, nextLabel, head, className, resetKey, children }: ShelfProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const measureRef = useRef<() => void>(() => undefined);
  const [view, setView] = useState<View>({ start: true, end: false, left: 0, width: 0 });

  useEffect(() => {
    const track = trackRef.current;
    const list = listRef.current;
    if (!track || !list) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const total = track.scrollWidth;
      const max = total - track.clientWidth;
      const next: View = {
        start: track.scrollLeft <= 2,
        end: track.scrollLeft >= max - 2,
        left: total ? track.scrollLeft / total : 0,
        width: total ? Math.min(track.clientWidth / total, 1) : 1,
      };
      setView((prev) => (
        prev.start === next.start && prev.end === next.end && Math.abs(prev.left - next.left) < 0.002 && Math.abs(prev.width - next.width) < 0.002
          ? prev
          : next
      ));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measureRef.current = schedule;
    measure();
    track.addEventListener('scroll', schedule, { passive: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(track);
    resize.observe(list);
    return () => {
      track.removeEventListener('scroll', schedule);
      resize.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || resetKey === undefined) return;
    track.scrollTo({ left: 0 });
    measureRef.current();
  }, [resetKey]);

  /** A screenful forward or back: forward, the first card cut off at the right leads; back, a screenful earlier. */
  const step = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const items = [...track.querySelectorAll<HTMLElement>(':scope > ul > li:not([hidden])')];
    const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    const span = track.clientWidth - 2 * pad;
    let target = 0;
    if (direction === 1) {
      const viewRight = track.scrollLeft + pad + span;
      const cut = items.find((item) => item.offsetLeft + item.offsetWidth > viewRight + 2);
      target = cut ? cut.offsetLeft - pad : track.scrollWidth;
    } else {
      const goal = track.scrollLeft - span;
      const first = items.find((item) => item.offsetLeft - pad >= goal - 2);
      target = first ? first.offsetLeft - pad : 0;
    }
    track.scrollTo({ left: Math.max(0, target), behavior: smooth() });
  }, []);

  // ── drag with the mouse (touch scrolls natively) ──
  const drag = useRef<{ x: number; left: number; moved: boolean; pointer: number } | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || event.pointerType !== 'mouse' || event.button !== 0) return;
    drag.current = { x: event.clientX, left: track.scrollLeft, moved: false, pointer: event.pointerId };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const state = drag.current;
    if (!track || !state) return;
    const dx = event.clientX - state.x;
    if (!state.moved) {
      if (Math.abs(dx) < 6) return;
      state.moved = true;
      track.setPointerCapture(state.pointer);
      track.classList.add('is-dragging');
      window.getSelection()?.removeAllRanges();
    }
    track.scrollLeft = state.left - dx;
  };
  const endDrag = () => {
    const track = trackRef.current;
    const state = drag.current;
    drag.current = null;
    if (!track || !state?.moved) return;
    // the click that ends a drag must not open the card under the pointer
    const swallow = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    track.addEventListener('click', swallow, { capture: true, once: true });
    window.setTimeout(() => track.removeEventListener('click', swallow, { capture: true }), 0);
    // settle on the nearest card, then let snapping take over again
    const items = [...track.querySelectorAll<HTMLElement>(':scope > ul > li:not([hidden])')];
    const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    const nearest = items.reduce<HTMLElement | undefined>((best, item) => (
      !best || Math.abs(item.offsetLeft - pad - track.scrollLeft) < Math.abs(best.offsetLeft - pad - track.scrollLeft) ? item : best
    ), undefined);
    const release = () => track.classList.remove('is-dragging');
    if (nearest) {
      track.scrollTo({ left: nearest.offsetLeft - pad, behavior: smooth() });
      window.setTimeout(release, 420);
    } else release();
  };

  return (
    <div className={['shelf', className].filter(Boolean).join(' ')}>
      <div className="shelf-bar">
        <div className="shelf-head">{head}</div>
        <div className="shelf-arrows">
          <button className="shelf-arrow" type="button" onClick={() => step(-1)} disabled={view.start} aria-label={previousLabel} title={previousLabel}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <button className="shelf-arrow" type="button" onClick={() => step(1)} disabled={view.end} aria-label={nextLabel} title={nextLabel}>
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={trackRef}
        className="shelf-track"
        role="region"
        aria-label={label}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(event) => event.preventDefault()}
      >
        <ul ref={listRef} className="shelf-list">
          {children}
        </ul>
      </div>
      <div className="shelf-progress" aria-hidden="true">
        <i style={{ '--l': view.left, '--w': view.width || 0.25 } as CSSProperties} />
      </div>
    </div>
  );
}
