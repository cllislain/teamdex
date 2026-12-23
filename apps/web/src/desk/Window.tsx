import { useEffect, useLayoutEffect, useMemo, useRef, type Dispatch, type PointerEvent, type ReactNode } from 'react';
import { PlaceContext, type Place } from '../router.tsx';
import type { SavedWindow } from '../save.ts';
import type { Action } from '../state.ts';
import { Icon, type Sign } from './icons.tsx';
import { play } from './sound.ts';
import {
  boxOf,
  close,
  focus,
  hide,
  moveTo,
  navigate,
  put,
  keyOf,
  resize,
  snapAt,
  turnTo,
  type Box,
  type Size,
} from './windows.ts';

interface Props {
  readonly window: SavedWindow;
  readonly title: string;
  readonly sign: Sign;
  readonly isTop: boolean;
  readonly desk: Size;
  readonly phone: boolean;
  readonly dispatch: Dispatch<Action>;
  readonly open: (to: string) => void;
  /** Where the window would snap to if it were let go now. */
  readonly onSnap: (place: 'full' | 'left' | 'right' | null) => void;
  readonly children: ReactNode;
  /** The booklet that belongs to this window now, and its address. */
  readonly booklet: ReactNode;
  readonly book: string | null;
}

/** How far a booklet sticks out. */
const BOOK = 424;

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const;

/** Follows a pointer from press to release. */
function follow(
  down: PointerEvent,
  move: (dx: number, dy: number, e: globalThis.PointerEvent) => void,
  end: (e: globalThis.PointerEvent) => void,
) {
  const onMove = (e: globalThis.PointerEvent) => {
    if (e.pointerId === down.pointerId) move(e.clientX - down.clientX, e.clientY - down.clientY, e);
  };
  const onEnd = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onEnd);
    removeEventListener('pointercancel', onEnd);
    end(e);
  };
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onEnd);
  addEventListener('pointercancel', onEnd);
}

export function Window({
  window,
  title,
  sign,
  isTop,
  desk,
  phone,
  dispatch,
  open,
  onSnap,
  children,
  booklet,
  book,
}: Props) {
  const frame = useRef<HTMLElement>(null);
  const { key, to } = window;
  const place = phone ? 'full' : window.place;
  const own = boxOf({ ...window, place }, desk);
  // The window steps aside for its booklet. Without the room for that, the booklet lies on top of it.
  const step = Math.max(0, own.x + own.w + BOOK - desk.w);
  const isBeside = place !== 'full' && own.x >= step;
  // On top of a wide window, the page underneath gets narrower, so nothing is hidden.
  const makesRoom = book !== null && !isBeside && own.w >= 960;
  const shift = book !== null && isBeside ? step : 0;
  const box = { ...own, x: own.x - shift };

  const lastShift = useRef(0);
  useLayoutEffect(() => {
    const by = shift - lastShift.current;
    lastShift.current = shift;
    if (by === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    frame.current?.animate(
      { transform: [`translateX(${by}px)`, 'none'] },
      { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }, [shift]);

  useEffect(() => {
    const now = document.activeElement;
    // The keyboard follows to the window on top, but never out of a field someone is typing in there.
    if (isTop && frame.current && !frame.current.contains(now)) frame.current.focus({ preventScroll: true });
  }, [isTop]);

  /** Shows a box right away, without a new render for every step. */
  const show = (b: Box) => {
    const sides = { left: b.x, top: b.y, width: b.w, height: b.h };
    for (const [side, n] of Object.entries(sides)) frame.current?.style.setProperty(side, `${n}px`);
  };
  const commit = (b: Box) => {
    dispatch({ type: 'windows', change: (w) => moveTo(w, key, b, desk) });
  };

  function drag(e: PointerEvent) {
    if (e.button !== 0 || phone || (e.target as Element).closest('button')) return;
    // A snapped window comes loose under the pointer, at its own size.
    const share = (e.clientX - box.x) / box.w;
    const loose: Box = { x: e.clientX - window.w * share, y: box.y, w: window.w, h: window.h };
    const from = place === 'free' ? box : loose;
    let now: Box | null = null;
    follow(
      e,
      (dx, dy, move) => {
        if (!now && Math.hypot(dx, dy) < 5) return;
        now = { ...from, x: from.x + dx, y: Math.max(0, from.y + dy) };
        show(now);
        frame.current?.classList.add('moving');
        onSnap(snapAt(move.clientX, move.clientY, desk));
      },
      (end) => {
        frame.current?.classList.remove('moving');
        onSnap(null);
        if (!now) return;
        const snap = snapAt(end.clientX, end.clientY, desk);
        if (snap && end.type === 'pointerup') {
          show(box);
          dispatch({ type: 'windows', change: (w) => put(w, key, snap) });
        } else commit(now);
      },
    );
  }

  function pull(e: PointerEvent, edge: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    let now = box;
    follow(
      e,
      (dx, dy) => {
        now = resize(box, edge, dx, dy);
        show(now);
      },
      () => {
        commit(now);
      },
    );
  }

  const inside = useMemo<Place>(
    () => ({
      to,
      open,
      navigate: (next) => {
        dispatch({
          type: 'windows',
          change: (w) => (keyOf(next) === key ? navigate(w, key, next) : turnTo(w, key, next)),
        });
      },
      book,
    }),
    [to, open, key, dispatch, book],
  );
  const act = (sound: 'close' | 'tick', change: (w: Parameters<typeof hide>[0]) => ReturnType<typeof hide>) => () => {
    play(sound);
    dispatch({ type: 'windows', change });
  };
  const grow = act('tick', (w) => put(w, key, place === 'full' ? 'free' : 'full'));

  return (
    <section
      ref={frame}
      className={`window ${place}${isTop ? ' top' : ''}${makesRoom ? ' makes-room' : ''}`}
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      hidden={window.hidden}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      data-window={key}
      onPointerDownCapture={() => {
        dispatch({ type: 'windows', change: (w) => focus(w, key) });
      }}
      onKeyDown={(e) => {
        if (!e.altKey || e.ctrlKey || phone) return;
        const change = {
          ArrowLeft: () => (w: Parameters<typeof put>[0]) => put(w, key, 'left'),
          ArrowRight: () => (w: Parameters<typeof put>[0]) => put(w, key, 'right'),
          ArrowUp: () => (w: Parameters<typeof put>[0]) => put(w, key, 'full'),
          ArrowDown: () => (w: Parameters<typeof put>[0]) => (place === 'free' ? hide(w, key) : put(w, key, 'free')),
        }[e.key];
        if (!change) return;
        e.preventDefault();
        dispatch({ type: 'windows', change: change() });
      }}
    >
      <header className="titlebar" onPointerDown={drag} onDoubleClick={phone ? undefined : grow}>
        <span className="window-tools">
          <button
            type="button"
            className="closer"
            aria-label={`Close ${title}`}
            title="Close"
            onClick={act('close', (x) => close(x, key))}
          >
            <Icon sign="close" />
          </button>
          <button
            type="button"
            className="hider"
            aria-label={`Minimise ${title}`}
            title="Minimise"
            onClick={act('tick', (x) => hide(x, key))}
          >
            <Icon sign="hide" />
          </button>
          {!phone && (
            <button
              type="button"
              className="filler"
              aria-label={`${place === 'full' ? 'Restore' : 'Maximise'} ${title}`}
              title={place === 'full' ? 'Restore' : 'Maximise'}
              onClick={grow}
            >
              <Icon sign={place === 'full' ? 'free' : 'full'} />
            </button>
          )}
        </span>
        <h2>
          <Icon sign={sign} />
          <span>{title}</span>
        </h2>
      </header>
      <div className="window-body">
        <PlaceContext value={inside}>{children}</PlaceContext>
      </div>
      {booklet && <div className={isBeside ? 'booklet-slot beside' : 'booklet-slot over'}>{booklet}</div>}
      {place === 'free' &&
        !phone &&
        EDGES.map((edge) => (
          <span
            key={edge}
            className={`edge ${edge}`}
            onPointerDown={(e) => {
              pull(e, edge);
            }}
          />
        ))}
    </section>
  );
}
