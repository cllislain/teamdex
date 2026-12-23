import { z } from 'zod';
import { plain, type Unit } from './units.ts';

export const OWNED_FORMAT = 'teamdex-owned';
export type Owned = Readonly<Record<string, number>>;

/** One costume the AI wrote down, and which one teamdex thinks it is. */
export interface Found {
  readonly unit: Unit;
  /** null when the AI could not read it. */
  readonly level: number | null;
  /** What the file says. */
  readonly said: string;
  /** False when the name had to be guessed, so the owner should look. */
  readonly sure: boolean;
}
export interface Reading {
  readonly found: readonly Found[];
  /** Names nobody could be found for, and what the AI itself was unsure about. */
  readonly unknown: readonly string[];
}

/** What to tell an AI, together with the screenshots. Every name is in it, so the answer uses the same ones. */
export function instructions(units: readonly Unit[]): string {
  const names = new Map<string, string[]>();
  for (const u of units) names.set(u.character, [...(names.get(u.character) ?? []), u.costume]);
  return `I am sending you screenshots of my costumes in the game Brown Dust 2. Write down every costume I own as JSON.

Rules
1. A costume is a character plus an outfit, such as Valze in "Dominant Santa". One character can have several.
2. Only list costumes I own. Leave out anything greyed out, locked, or marked "Not owned".
3. "level" is the number after the plus sign on the costume, from 0 to 5. A costume without a plus sign or with +0 is 0. If you cannot read it, write null. Hearts are Rapport levels, stars are rarity, and "Lv." is the character's level: none of those is the level I want.
4. Take the names from the list below, letter for letter. If a screenshot shows only a picture, compare it with the picture sheets if I sent them.
5. Do not guess. Put anything you are not sure about under "unsure", with what you saw.
6. The same costume in two screenshots counts once.
7. Go through every screenshot, and answer with the JSON only. If I send more screenshots later, answer with the full list again.

Format
{
  "format": "${OWNED_FORMAT}",
  "version": 1,
  "costumes": [
    { "character": "Valze", "costume": "Dominant Santa", "level": 0 }
  ],
  "unsure": ["Screenshot 3, second row: blonde character in a white dress, +2"]
}

Names (character: costumes)
${[...names].map(([character, costumes]) => `${character}: ${costumes.join('; ')}`).join('\n')}
`;
}

/** The biggest answer worth reading. Every costume there is takes about 20 KB. */
export const MAX_ANSWER = 1_000_000;
const text = z.string().max(120);
const entrySchema = z.object({
  character: text.optional(),
  costume: text.optional(),
  name: text.optional(),
  level: z.union([z.number(), text]).nullish(),
});
const fileSchema = z.object({
  costumes: z.array(z.unknown()).max(1000),
  unsure: z.array(z.unknown()).max(500).optional(),
});

/** An AI often talks around the JSON or puts it in a code block, so this takes the part from the first bracket to the last. */
function json(from: string): unknown {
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
function closest(name: string, units: readonly Unit[], by: (u: Unit) => string, least: number): Unit | undefined {
  let best: Unit | undefined;
  let score = least;
  for (const u of units) {
    const next = likeness(name, plain(by(u)));
    if (next >= score && (best === undefined || next > score)) [best, score] = [u, next];
  }
  return best;
}

function find(character: string, costume: string, units: readonly Unit[]): Omit<Found, 'level' | 'said'> | null {
  const [who, what] = [plain(character), plain(costume)];
  const theirs = units.filter((u) => plain(u.character) === who);
  const exact = theirs.find((u) => plain(u.costume) === what);
  if (exact) return { unit: exact, sure: true };
  const named = units.filter((u) => plain(u.costume) === what);
  // Without a character, a costume name only one character has is enough.
  if (named.length === 1 && named[0]) return { unit: named[0], sure: who === '' };
  const guess =
    closest(what, theirs, (u) => u.costume, 0.45) ??
    closest(`${who} ${what}`.trim(), units, (u) => `${u.character} ${u.costume}`, 0.7);
  return guess ? { unit: guess, sure: false } : null;
}

function levelOf(value: number | string | null | undefined): number | null {
  const level = typeof value === 'string' ? Number(/^\+?([0-5])$/.exec(value.trim())?.[1] ?? NaN) : (value ?? NaN);
  return Number.isInteger(level) && level >= 0 && level <= 5 ? level : null;
}

/** Reads what an AI made of the screenshots. null when there is no list in it. */
export function readOwned(from: string, units: readonly Unit[]): Reading | null {
  const raw = json(from);
  const file = fileSchema.safeParse(Array.isArray(raw) ? { costumes: raw } : raw);
  if (!file.success) return null;
  const found = new Map<string, Found>();
  const unknown: string[] = [];
  for (const item of file.data.costumes) {
    const entry = entrySchema.safeParse(item);
    if (!entry.success) continue;
    const { character = '', costume = entry.data.name ?? '', level } = entry.data;
    const said = `${character} ${costume}`.trim();
    if (said === '') continue;
    const match = find(character, costume, units);
    if (!match) {
      unknown.push(said);
      continue;
    }
    const next: Found = { ...match, level: levelOf(level), said };
    const before = found.get(match.unit.id);
    // Written twice: the surer one counts, then the higher level.
    const isBetter = !before || (next.sure !== before.sure ? next.sure : (next.level ?? -1) > (before.level ?? -1));
    if (isBetter) found.set(match.unit.id, next);
  }
  const unsure = (file.data.unsure ?? []).map((u) => (typeof u === 'string' ? u : JSON.stringify(u)).slice(0, 300));
  return { found: [...found.values()], unknown: [...new Set([...unknown, ...unsure])] };
}

/** Puts several answers together, for whoever sent the screenshots in batches. */
export function together(readings: readonly Reading[]): Reading {
  const found = new Map<string, Found>();
  for (const f of readings.flatMap((r) => r.found)) {
    const before = found.get(f.unit.id);
    if (!before || (!before.sure && f.sure) || (f.level ?? -1) > (before.level ?? -1)) found.set(f.unit.id, f);
  }
  return { found: [...found.values()], unknown: [...new Set(readings.flatMap((r) => r.unknown))] };
}
