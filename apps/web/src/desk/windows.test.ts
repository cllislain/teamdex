import { describe, expect, it } from 'vitest';
import {
  boxOf,
  close,
  cycle,
  fit,
  focus,
  hide,
  hideAll,
  keyOf,
  moveTo,
  navigate,
  open,
  put,
  resize,
  snapAt,
  topWindow,
  turnTo,
} from './windows.ts';

const desk = { w: 1400, h: 800 };
const size = { w: 900, h: 600 };
const two = open(open([], '/gear', size, desk), '/characters/tyr?costume=x', size, desk);

describe('windows', () => {
  it('opens one window per app, character or file', () => {
    expect(keyOf('/characters/tyr?costume=x')).toBe('characters/tyr');
    expect(keyOf('/gear?q=a')).toBe('gear');
    expect(open(two, '/gear', size, desk)).toHaveLength(2);
    expect(two.map((w) => w.key)).toEqual(['gear', 'characters/tyr']);
  });

  it('turns to another page in the same window, or to the window that has it', () => {
    const next = turnTo(two, 'characters/tyr', '/characters/rou');
    expect(next.map((w) => w.key)).toEqual(['gear', 'characters/rou']);
    expect(next[1]).toMatchObject({ x: two[1]?.x, w: two[1]?.w });
    const both = open(two, '/characters/rou', size, desk);
    expect(turnTo(both, 'characters/tyr', '/characters/rou').map((w) => w.key)).toEqual(['gear', 'characters/rou']);
  });

  it('goes round through the windows', () => {
    expect(topWindow(cycle(two))?.key).toBe('gear');
    expect(topWindow(cycle(cycle(two)))?.key).toBe('characters/tyr');
    expect(cycle(hideAll(two))).toEqual(hideAll(two));
  });

  it('never keeps an address too long to be saved', () => {
    const long = `/gear?q=${'x'.repeat(2000)}`;
    expect(topWindow(open([], long, size, desk))?.to).toBe('/gear');
    expect(navigate(two, 'gear', long)[0]?.to).toBe('/gear');
  });

  it('brings an open window up and keeps its filters, unless the address brings its own', () => {
    const filtered = open(two, '/gear?q=ring', size, desk);
    expect(topWindow(filtered)).toMatchObject({ key: 'gear', to: '/gear?q=ring' });
    expect(topWindow(open(filtered, '/gear', size, desk))?.to).toBe('/gear?q=ring');
  });

  it('hides, brings back and closes', () => {
    const hidden = hide(two, 'characters/tyr');
    expect(topWindow(hidden)?.key).toBe('gear');
    expect(topWindow(focus(hidden, 'characters/tyr'))?.key).toBe('characters/tyr');
    expect(topWindow(hideAll(two))).toBeUndefined();
    expect(close(two, 'gear').map((w) => w.key)).toEqual(['characters/tyr']);
  });

  it('does nothing when the window is already on top', () => {
    expect(focus(two, 'characters/tyr')).toBe(two);
  });

  it('fits new windows on a small desk', () => {
    const [w] = open([], '/gear', size, { w: 600, h: 500 });
    expect(w).toMatchObject({ w: 576, h: 476 });
  });

  it('keeps the title bar within reach', () => {
    expect(fit({ x: -5000, y: -50, w: 900, h: 600 }, desk)).toMatchObject({ x: -820, y: 0 });
    expect(fit({ x: 5000, y: 5000, w: 900, h: 600 }, desk)).toMatchObject({ x: 1320, y: 760 });
  });

  it('snaps to halves and full, and moving frees it again', () => {
    expect(snapAt(2, 300, desk)).toBe('left');
    expect(snapAt(1399, 300, desk)).toBe('right');
    expect(snapAt(700, 0, desk)).toBe('full');
    expect(snapAt(700, 300, desk)).toBeNull();
    const right = put(two, 'gear', 'right');
    const [, last] = right;
    expect(last && boxOf(last, desk)).toEqual({ x: 700, y: 0, w: 700, h: 800 });
    expect(moveTo(right, 'gear', { x: 10, y: 20, ...size }, desk).at(-1)).toMatchObject({
      x: 10,
      y: 20,
      place: 'free',
    });
  });

  it('resizes from any edge without moving the opposite one', () => {
    const box = { x: 100, y: 100, w: 600, h: 400 };
    expect(resize(box, 'se', 50, 60)).toEqual({ x: 100, y: 100, w: 650, h: 460 });
    expect(resize(box, 'nw', 50, 60)).toEqual({ x: 150, y: 160, w: 550, h: 340 });
    expect(resize(box, 'w', 5000, 0)).toEqual({ x: 380, y: 100, w: 320, h: 400 });
    expect(resize(box, 'n', 0, -5000)).toEqual({ x: 100, y: 0, w: 600, h: 500 });
  });
});
