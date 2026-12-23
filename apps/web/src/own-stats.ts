import { z } from 'zod';
import { closest, readJson } from './answers.ts';
import type { Save } from './save.ts';
import { plain, type Character } from './units.ts';

export const STATS_FORMAT = 'teamdex-stats';
export type Stats = Save['stats'][string];

/** One character's numbers as the AI read them. Whatever it could not read is missing. */
export interface FoundStats {
  readonly character: Character;
  readonly stats: Partial<Stats>;
  readonly said: string;
  /** False when the name had to be guessed. */
  readonly sure: boolean;
}
export interface StatsReading {
  readonly found: readonly FoundStats[];
  readonly unknown: readonly string[];
}

export const STAT_NAMES = {
  attack: 'ATK or M.ATK',
  critRate: 'Crit rate',
  critDamage: 'Crit damage',
  property: 'Property damage',
  hp: 'HP',
} as const satisfies Record<keyof Stats, string>;
/** What the save takes. Anything outside was misread. */
const MOST: Readonly<Record<keyof Stats, number>> = {
  attack: 1e6,
  critRate: 1000,
  critDamage: 5000,
  property: 1000,
  hp: 1e6,
};

/** What to tell an AI, together with screenshots of the characters' numbers. */
export function statsInstructions(characters: readonly Character[]): string {
  return `I am sending you screenshots of my characters' stats in the game Brown Dust 2. Write down the numbers of every character as JSON.

Rules
1. Use the final numbers, with gear and everything counted in. If the game shows a base number and a bonus, such as "1,200 (+850)", write the sum.
2. "atk" is physical attack and "matk" is magic attack. Write both if you see both.
3. Percentages are plain numbers: 49.5% is 49.5. No commas in thousands: 1,450 is 1450.
4. If you cannot see or read a number, write null. Do not guess and do not calculate it from other numbers.
5. Take the names from the list below, letter for letter.
6. Go through every screenshot, and answer with the JSON only. If I send more screenshots later, answer with the full list again.

Format
{
  "format": "${STATS_FORMAT}",
  "version": 1,
  "characters": [
    { "character": "Valze", "hp": 5000, "atk": 300, "matk": 1450, "critRate": 49, "critDamage": 303, "propertyDamage": 50 }
  ],
  "unsure": ["Screenshot 3: the name is cut off"]
}

Names
${characters.map((c) => c.name).join('; ')}
`;
}

const value = z.union([z.number(), z.string().max(40)]).nullish();
const entrySchema = z.object({
  character: z.string().max(120).optional(),
  name: z.string().max(120).optional(),
  hp: value,
  atk: value,
  matk: value,
  critRate: value,
  critDamage: value,
  propertyDamage: value,
});
const fileSchema = z.object({
  characters: z.array(z.unknown()).max(500),
  unsure: z.array(z.unknown()).max(500).optional(),
});

/** 1450, "1,450" or "49.5%". Everything else is not a number somebody read. */
function numberOf(from: number | string | null | undefined, most: number): number | undefined {
  if (from === null || from === undefined) return undefined;
  const text = String(from).trim();
  if (!/^\d{1,3}(?:,\d{3})+(?:\.\d+)?%?$|^\d+(?:\.\d+)?%?$/.test(text)) return undefined;
  const n = Number(text.replaceAll(/[,%]/g, ''));
  return Number.isFinite(n) && n >= 0 && n <= most ? n : undefined;
}

/** Reads what an AI made of the screenshots. null when there are no characters in it. */
export function readStats(from: string, characters: readonly Character[]): StatsReading | null {
  const raw = readJson(from);
  const file = fileSchema.safeParse(Array.isArray(raw) ? { characters: raw } : raw);
  if (!file.success) return null;
  const found = new Map<string, FoundStats>();
  const unknown: string[] = [];
  for (const item of file.data.characters) {
    const entry = entrySchema.safeParse(item);
    if (!entry.success) continue;
    const e = entry.data;
    const said = (e.character ?? e.name ?? '').trim();
    if (said === '') continue;
    const exact = characters.find((c) => plain(c.name) === plain(said));
    const character = exact ?? closest(plain(said), characters, (c) => c.name, 0.6);
    if (!character) {
      unknown.push(said);
      continue;
    }
    // The damage apps only need the attack this character uses.
    const attack = character.attributes?.damage === 'magic' ? e.matk : e.atk;
    const read = { attack, critRate: e.critRate, critDamage: e.critDamage, property: e.propertyDamage, hp: e.hp };
    const stats = Object.fromEntries(
      (Object.keys(MOST) as (keyof Stats)[]).flatMap((key) => {
        const n = numberOf(read[key], MOST[key]);
        return n === undefined ? [] : [[key, n] as const];
      }),
    ) as Partial<Stats>;
    if (Object.keys(stats).length === 0) {
      unknown.push(`${said}: no number could be read`);
      continue;
    }
    // Two screenshots of one character can show different halves.
    const before = found.get(character.slug);
    found.set(character.slug, {
      character,
      said,
      sure: exact !== undefined,
      stats: { ...before?.stats, ...stats },
    });
  }
  const unsure = (file.data.unsure ?? []).map((u) => (typeof u === 'string' ? u : JSON.stringify(u)).slice(0, 300));
  return { found: [...found.values()], unknown: [...new Set([...unknown, ...unsure])] };
}
