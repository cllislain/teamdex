/**
 * teamdex comes in two editions. On the owner's PC a small server keeps the save file and hands out the game's pictures. On the
 * web there is no server: the save stays in the visitor's own browser, and every picture is one of our own drawings.
 */
export const isWeb = import.meta.env.MODE === 'web';

/** Where the site begins: nothing on the PC, "/teamdex" on GitHub Pages. */
const root = import.meta.env.BASE_URL.replace(/\/$/, '');

/** An address of the app as the browser needs it. */
export const outside = (to: string): string => root + to;
/** The app's address in the browser's own. */
export const inside = (path: string): string => {
  const own = path.startsWith(`${root}/`) || path === root ? path.slice(root.length) : path;
  return own === '' ? '/' : own;
};

/** One of the signs and places every edition has. */
export const picture = (set: 'place' | 'element' | 'emblem' | 'buff', id: string): string =>
  outside(`/pictures/${set}/${id}.${isWeb ? 'svg' : 'png'}`);
