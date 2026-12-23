import type { SavedWindow, Spot } from '../save.ts';

/** The window list, bottom to top. Every change makes a new list. */
export type Windows = readonly SavedWindow[];
export interface Size {
  readonly w: number;
  readonly h: number;
}

const MIN: Size = { w: 320, h: 200 };
/** How much of a title bar always stays on screen, so a window can be pulled back. */
const GRIP = 80;
const TITLE = 40;

/** One window per app, and one per character or file: "/characters/tyr?costume=x" is "characters/tyr". */
export const keyOf = (to: string): string => (to.split('?')[0] ?? '').split('/').filter(Boolean).slice(0, 2).join('/');

/** The save takes no longer addresses, so a link that long loses its filters instead of blocking every save. */
export const LONGEST = 600;
const cut = (to: string): string => (to.length <= LONGEST ? to : (to.split('?')[0] ?? '/').slice(0, LONGEST));

/** The window on top, unless everything is hidden. */
export const topWindow = (windows: Windows): SavedWindow | undefined => windows.findLast((w) => !w.hidden);

const change = (windows: Windows, key: string, next: Partial<SavedWindow>): Windows =>
  windows.map((w) => (w.key === key ? { ...w, ...next } : w));

/** Brings a window up, out of hiding. */
export function focus(windows: Windows, key: string): Windows {
  const found = windows.find((w) => w.key === key);
  if (!found || (topWindow(windows) === found && windows.at(-1) === found)) return windows;
  return [...windows.filter((w) => w !== found), { ...found, hidden: false }];
}

/** Opens an address: in its own window if that is already there, else in a new one a step beside the last. */
export function open(windows: Windows, address: string, size: Size, desk: Size, last?: Spot): Windows {
  const to = cut(address);
  const key = keyOf(to);
  const there = windows.find((w) => w.key === key);
  if (there) {
    // A bare address only brings the window up; it keeps its filters.
    return focus(to.includes('?') ? change(windows, key, { to }) : windows, key);
  }
  if (last) return [...windows, { key, to, ...last, ...fit(last, desk), hidden: false }].slice(-40);
  const w = Math.min(size.w, desk.w - 24);
  const h = Math.min(size.h, desk.h - 24);
  const step = (windows.filter((x) => !x.hidden).length % 6) * 32;
  const x = Math.min(Math.max(12, (desk.w - w) / 2 + step), Math.max(12, desk.w - w - 12));
  const y = Math.min(Math.max(12, (desk.h - h) / 3 - 24 + step), Math.max(12, desk.h - h - 12));
  const next: SavedWindow = { key, to, x: Math.round(x), y: Math.round(y), w, h, place: 'free', hidden: false };
  return [...windows, next].slice(-40);
}

export const close = (windows: Windows, key: string): Windows => windows.filter((w) => w.key !== key);
export const hide = (windows: Windows, key: string): Windows => change(windows, key, { hidden: true });
/** Puts another page of the same kind in this window, such as the next character. */
export function turnTo(windows: Windows, key: string, to: string): Windows {
  const next = keyOf(to);
  if (windows.some((w) => w.key === next)) return focus(close(windows, key), next);
  return change(windows, key, { key: next, to: cut(to) });
}
/** Brings up the window that waited the longest. */
export const cycle = (windows: Windows): Windows => {
  const last = windows.find((w) => !w.hidden);
  return last ? focus(windows, last.key) : windows;
};
/** The app a window belongs to. */
export const appOf = (key: string): string => key.split('/')[0] ?? key;
export const hideAll = (windows: Windows): Windows => windows.map((w) => ({ ...w, hidden: true }));
export const navigate = (windows: Windows, key: string, to: string): Windows => change(windows, key, { to: cut(to) });
export const put = (windows: Windows, key: string, place: SavedWindow['place']): Windows =>
  focus(change(windows, key, { place }), key);

export interface Box extends Size {
  readonly x: number;
  readonly y: number;
}

/** Keeps a window big enough to use and its title bar within reach. */
export function fit(box: Box, desk: Size): Box {
  const w = Math.max(MIN.w, box.w);
  const h = Math.max(MIN.h, box.h);
  return {
    w,
    h,
    x: Math.round(Math.min(Math.max(box.x, GRIP - w), desk.w - GRIP)),
    y: Math.round(Math.min(Math.max(box.y, 0), Math.max(0, desk.h - TITLE))),
  };
}
export const moveTo = (windows: Windows, key: string, box: Box, desk: Size): Windows =>
  change(windows, key, { ...fit(box, desk), place: 'free' });

/** Where a window is drawn on a desk of this size. */
export function boxOf(window: SavedWindow, desk: Size): Box {
  const half = Math.round(desk.w / 2);
  if (window.place === 'full') return { x: 0, y: 0, ...desk };
  if (window.place === 'left') return { x: 0, y: 0, w: half, h: desk.h };
  if (window.place === 'right') return { x: half, y: 0, w: desk.w - half, h: desk.h };
  return fit({ ...window, w: Math.min(window.w, desk.w), h: Math.min(window.h, desk.h) }, desk);
}

/** Where a window lands when it is let go with the pointer here: an edge snaps it. */
export function snapAt(x: number, y: number, desk: Size): 'full' | 'left' | 'right' | null {
  if (y <= 4) return 'full';
  if (x <= 4) return 'left';
  if (x >= desk.w - 5) return 'right';
  return null;
}

/** The box while one of the eight edges is pulled. `edge` holds n, s, e or w, or two of them. */
export function resize(box: Box, edge: string, dx: number, dy: number): Box {
  let { x, y, w, h } = box;
  if (edge.includes('e')) w = Math.max(MIN.w, box.w + dx);
  if (edge.includes('s')) h = Math.max(MIN.h, box.h + dy);
  if (edge.includes('w')) {
    w = Math.max(MIN.w, box.w - dx);
    x = box.x + box.w - w;
  }
  if (edge.includes('n')) {
    h = Math.max(MIN.h, Math.min(box.h + box.y, box.h - dy));
    y = box.y + box.h - h;
  }
  return { x, y, w, h };
}
