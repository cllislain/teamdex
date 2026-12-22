import { slugify } from '@teamdex/core';
import { z } from 'zod';
import file from '../../../data/brown-dust-2/kits.json' with { type: 'json' };

export const ELEMENTS = {
  fire: { name: 'Fire', color: '#ff5a36' },
  water: { name: 'Water', color: '#3aa0ff' },
  wind: { name: 'Wind', color: '#35d07f' },
  light: { name: 'Light', color: '#ffe27a' },
  dark: { name: 'Darkness', color: '#a273ff' },
} as const;
export type Element = keyof typeof ELEMENTS;

const kitSchema = z.object({
  character: z.string().min(1),
  costume: z.string().min(1),
  /** The costume level these numbers belong to (+0 to +5). */
  level: z.number().int().min(0).max(5),
  sp: z.number().int().min(0).max(20),
  does: z.array(z.string().min(1)).min(1),
  /** Buff category ids from the game pack. */
  buffs: z.array(z.string().min(1)),
});

const kitsFileSchema = z.object({
  elements: z.record(z.enum(['fire', 'water', 'wind', 'light', 'dark']), z.array(z.string().min(1))),
  kits: z.array(kitSchema),
});

export type Kit = Pick<z.infer<typeof kitSchema>, 'level' | 'sp' | 'does' | 'buffs'>;

const { elements, kits } = kitsFileSchema.parse(file);

const elementByCharacter = new Map(
  Object.entries(elements).flatMap(([element, names]) => names.map((name) => [name, element as Element] as const)),
);

/** What a costume's skill does, by unit id. Only costumes somebody has checked are in here. */
export const kitsByUnit: ReadonlyMap<string, Kit> = new Map(
  kits.map(({ character, costume, level, sp, does, buffs }) => [
    slugify(`${character} ${costume}`),
    { level, sp, does, buffs },
  ]),
);

/** A character's element, or null while nobody has checked it. */
export const elementOf = (character: string): Element | null => elementByCharacter.get(character) ?? null;
