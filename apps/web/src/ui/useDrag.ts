import { useState, type PointerEvent } from 'react';
import type { Tile } from '../team-rules.ts';

export interface Drag {
  readonly dragging: string | null;
  /** Where it was picked up, on screen. */
  readonly from: { readonly x: number; readonly y: number };
  readonly over: Tile | null;
  /** Call on pointerdown. */
  readonly start: (e: PointerEvent, unitId: string) => void;
}

/** The tile under a point, from the `data-tile="row,col"` on its element. */
function tileAt(x: number, y: number): Tile | null {
  const found = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tile]')?.dataset.tile;
  if (found === undefined) return null;
  const [row = 0, col = 0] = found.split(',').map(Number);
  return { row, col };
}

/** The browser sends a click after a drag. It is not a tap, so nothing should hear it. */
function swallowClick(): void {
  const swallow = (e: MouseEvent) => {
    // Enter on a button is a click without a pointer, and never comes from a drag.
    if (e.detail === 0) return;
    e.stopPropagation();
    e.preventDefault();
  };
  addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => {
    removeEventListener('click', swallow, { capture: true });
  });
}

/** Drags a unit with mouse, pen or finger. `onDrop` gets null when it was let go outside the board. */
export function useDrag(onDrop: (unitId: string, tile: Tile | null) => void): Drag {
  const [dragging, setDragging] = useState<string | null>(null);
  const [from, setFrom] = useState({ x: 0, y: 0 });
  const [over, setOver] = useState<Tile | null>(null);

  function start(down: PointerEvent, unitId: string) {
    if (down.button !== 0) return;
    let moving = false;
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      if (!moving && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) return;
      if (!moving) {
        moving = true;
        setDragging(unitId);
        setFrom({ x: e.clientX, y: e.clientY });
      }
      const next = tileAt(e.clientX, e.clientY);
      setOver((old) => (old?.row === next?.row && old?.col === next?.col ? old : next));
    };
    const finish = (dropped: globalThis.PointerEvent | null) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('keydown', key, true);
      if (!moving) return;
      swallowClick();
      setDragging(null);
      setOver(null);
      if (dropped) onDrop(unitId, tileAt(dropped.clientX, dropped.clientY));
    };
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId === down.pointerId) finish(e);
    };
    const cancel = (e: globalThis.PointerEvent) => {
      if (e.pointerId === down.pointerId) finish(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !moving) return;
      e.stopPropagation();
      finish(null);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('keydown', key, true);
  }

  return { dragging, from, over, start };
}
