import { z } from 'zod';
import file from '../../../data/brown-dust-2/attributes.json' with { type: 'json' };

/** In the game's own order; the number is the one in its element picture's file name. */
export const ELEMENTS = {
  fire: { name: 'Fire', picture: '2', emblem: '2001' },
  water: { name: 'Water', picture: '1', emblem: '2000' },
  wind: { name: 'Wind', picture: '3', emblem: '2002' },
  light: { name: 'Light', picture: '4', emblem: '2003' },
  dark: { name: 'Dark', picture: '5', emblem: '2004' },
} as const;
export type Element = keyof typeof ELEMENTS;

export const DAMAGE = { physical: 'Physical', magic: 'Magic' } as const;
export type Damage = keyof typeof DAMAGE;

export const ROLES = { damage: 'Damage', support: 'Support', hp: 'HP damage' } as const;
export type Role = keyof typeof ROLES;

/** Costume levels +0 to +5, then +5 with every potential opened. */
export const LEVELS = ['+0', '+1', '+2', '+3', '+4', '+5', 'Potential'] as const;

const perLevel = z.array(z.number().int().min(0).max(99)).length(LEVELS.length);
const schema = z.object({
  characters: z.record(
    z.string(),
    z.object({
      element: z.enum(['fire', 'water', 'wind', 'light', 'dark']),
      damage: z.enum(['physical', 'magic']),
      role: z.enum(['damage', 'support', 'hp']).optional(),
      /** The number in the file name of the picture of their exclusive gear. */
      gear: z.string().regex(/^\d+$/).optional(),
    }),
  ),
  /** Cooldown is missing where nobody lists it. */
  costumes: z.record(z.string().regex(/^\d{6}$/), z.object({ sp: perLevel, cooldown: perLevel.optional() })),
});

const data = schema.parse(file);

export type CharacterAttributes = z.infer<typeof schema>['characters'][string];
export type CostumeNumbers = z.infer<typeof schema>['costumes'][string];

export const attributesOf = (character: string): CharacterAttributes | null => data.characters[character] ?? null;
export const numbersOf = (gameId: string | undefined): CostumeNumbers | null =>
  gameId === undefined ? null : (data.costumes[gameId] ?? null);
export const charactersWithAttributes = Object.keys(data.characters);
