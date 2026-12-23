import { plain } from './units.ts';

/** The biggest answer worth reading. Every costume there is takes about 20 KB. */
export const MAX_ANSWER = 1_000_000;

/** An AI often talks around the JSON or puts it in a code block, so this takes the part from the first bracket to the last. */
export function readJson(from: string): unknown {
  if (from.length > MAX_ANSWER) return undefined;
  const start = from.search(/[[{]/);
  const end = Math.max(from.lastIndexOf('}'), from.lastIndexOf(']'));
  if (start < 0 || end < start) return undefined;
  try {
    return JSON.parse(from.slice(start, end + 1)) as unknown;
  } catch {
    return undefined;
  }
}

/** How alike two names are, from 0 to 1, by the pairs of letters they share. */
function likeness(a: string, b: string): number {
  const pairs = (s: string) => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
  const [left, right] = [pairs(a), pairs(b)];
  if (left.length === 0 || right.length === 0) return a === b ? 1 : 0;
  let shared = 0;
  const rest = [...right];
  for (const pair of left) {
    const at = rest.indexOf(pair);
    if (at < 0) continue;
    rest.splice(at, 1);
    shared++;
  }
  return (2 * shared) / (left.length + right.length);
}
/** The thing whose name is most like this one, if any is like it enough. */
export function closest<T>(name: string, things: readonly T[], by: (thing: T) => string, least: number): T | undefined {
  let best: T | undefined;
  let score = least;
  for (const u of things) {
    const next = likeness(name, plain(by(u)));
    if (next >= score && (best === undefined || next > score)) [best, score] = [u, next];
  }
  return best;
}
