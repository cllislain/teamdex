import { useEffect, useRef } from 'react';
import type { Unit } from '../units.ts';
import { Portrait } from './Picture.tsx';
import type { Drag } from './useDrag.ts';

const at = (x: number, y: number) => `translate(${x}px, ${y}px) translate(-50%, -50%)`;

/** The picture under the pointer while dragging. It moves itself, so the page does not redraw on every step. */
export function Ghost({ unit, from }: { unit: Unit; from: Drag['from'] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (box.current) box.current.style.transform = at(e.clientX, e.clientY);
    };
    addEventListener('pointermove', move);
    return () => {
      removeEventListener('pointermove', move);
    };
  }, []);
  return (
    <div ref={box} className="ghost" style={{ transform: at(from.x, from.y) }} aria-hidden="true">
      <Portrait unit={unit} />
    </div>
  );
}
